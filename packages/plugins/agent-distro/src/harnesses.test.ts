/**
 * The policy behind `Harnesses`, over a made-up index, store and clock: every
 * decision `./harnesses.ts` makes, without a network, a Nix or a disk.
 */

import { describe, expect, test } from "bun:test"
import type { HarnessAsk, HarnessStep } from "@olai/plugin-api/services"
import { Deferred, Effect, Exit, Fiber, Scope } from "effect"

import { type Answer, type HarnessRecord, type Latest, makePolicy, type Policy, type Steps } from "./harnesses.ts"

const ok = <A>(value: A): Answer<A> => ({ ok: true, value })
const no = (why: string): Answer<never> => ({ ok: false, why })

/** A machine: what the index says, what is in the store, which roots exist,
 *  and every step that was taken. */
const machine = (start: { readonly records?: ReadonlyArray<HarnessRecord>; readonly now?: number } = {}) => {
  const world = {
    index: new Map<string, Answer<Latest>>(),
    /** What `--version` answers per program. */
    versions: new Map<string, Answer<string>>(),
    roots: new Map<string, string>((start.records ?? []).map((one) => [`held/${one.name}`, one.path])),
    saved: new Map<string, HarnessRecord>((start.records ?? []).map((one) => [one.name, one])),
    pulls: [] as string[],
    /** A pull waits here when set, so a test can hold a download open. */
    gate: null as Promise<void> | null,
    pullAnswer: ok(undefined) as Answer<void>,
    now: start.now ?? 1_000_000,
  }
  const steps: Steps = {
    latest: async (name) => world.index.get(name) ?? no(`agent-distro has not published ${name}`),
    pull: async ({ latest, root, onProgress }) => {
      world.pulls.push(latest.storePath)
      onProgress(`copying ${latest.storePath}`)
      if (world.gate !== null) await world.gate
      if (world.pullAnswer.ok) world.roots.set(root, latest.storePath)
      return world.pullAnswer
    },
    version: async (program) => world.versions.get(program) ?? no(`${program} is not there`),
    root: async (root, path) => {
      world.roots.set(root, path)
      return ok(undefined)
    },
    unroot: async (root) => {
      world.roots.delete(root)
    },
    records: {
      load: async () => [...world.saved.values()],
      save: async (record) => {
        world.saved.set(record.name, record)
      },
    },
    roots: {
      held: (name) => `held/${name}`,
      candidate: (name) => `candidate/${name}`,
      lease: (path) => `lease/${path}`,
    },
    now: () => world.now,
  }
  return { world, steps }
}

const PERIOD = 21_600
const OFFSET = 7_200

/** An ask whose engine answers (or not), recording what it was told. */
const asking = (name: string, answers: (program: string) => Answer<void> = () => ok(undefined)) => {
  const steps: HarnessStep[] = []
  const asked: string[] = []
  const ask: HarnessAsk = {
    name,
    answers: (program) => {
      asked.push(program)
      const answer = answers(program)
      return answer.ok ? Effect.void : Effect.fail(answer.why)
    },
    progress: (step) => steps.push(step),
  }
  return { ask, steps, asked }
}

/** Run `body` with a policy over `steps`, its background work in a scope
 *  closed at the end. */
const withPolicy = <A>(
  steps: Steps,
  body: (policy: Policy, scope: Scope.Scope) => Effect.Effect<A, unknown, Scope.Scope>,
  build = "build-1",
): Promise<A> =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const scope = yield* Effect.scope
    const policy = yield* makePolicy(steps, { schedule: { period: PERIOD, offset: OFFSET }, build }, scope)
    return yield* body(policy, scope)
  })))

const record = (name: string, path: string, extra: Partial<HarnessRecord> = {}): HarnessRecord => ({
  name,
  path,
  version: `${name} 1.0`,
  fetchedAt: 1,
  checkedBy: "build-1",
  lookedAt: 1_000_000,
  ...extra,
})

describe("first use", () => {
  test("nothing held: one download, checked, then held behind its root", async () => {
    const { world, steps } = machine()
    world.index.set("opencode", ok({ storePath: "/nix/store/a-opencode" }))
    world.versions.set("/nix/store/a-opencode/bin/opencode", ok("opencode 2.4.2"))
    const { ask, steps: said, asked } = asking("opencode")
    const held = await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        expect(policy.held("opencode")).toBeNull()
        return yield* policy.ensure(ask)
      }))
    expect(held).toEqual({
      name: "opencode",
      path: "/nix/store/a-opencode",
      program: "/nix/store/a-opencode/bin/opencode",
      version: "opencode 2.4.2",
    })
    expect(asked).toEqual(["/nix/store/a-opencode/bin/opencode"])
    expect(said.map((one) => one.kind)).toContain("downloading")
    expect(said.at(-1)).toEqual({ kind: "checking" })
    expect(world.roots.get("held/opencode")).toBe("/nix/store/a-opencode")
    expect(world.roots.has("candidate/opencode")).toBe(false)
    expect(world.saved.get("opencode")?.path).toBe("/nix/store/a-opencode")
  })

  test("two callers asking at once share one download", async () => {
    const { world, steps } = machine()
    world.index.set("pi", ok({ storePath: "/nix/store/b-pi" }))
    world.versions.set("/nix/store/b-pi/bin/pi", ok("1.7.0"))
    const held = Promise.withResolvers<void>()
    world.gate = held.promise
    const both = await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        const first = yield* Effect.forkChild(policy.ensure(asking("pi").ask))
        const second = yield* Effect.forkChild(policy.ensure(asking("pi").ask))
        yield* Effect.sleep("10 millis")
        held.resolve()
        return [yield* Fiber.join(first), yield* Fiber.join(second)]
      }))
    expect(world.pulls).toEqual(["/nix/store/b-pi"])
    expect(both[0]?.path).toBe("/nix/store/b-pi")
    expect(both[1]?.path).toBe("/nix/store/b-pi")
  })

  test("a failure is not remembered: the next caller tries again", async () => {
    const { world, steps } = machine()
    world.index.set("omp", ok({ storePath: "/nix/store/c-omp" }))
    world.versions.set("/nix/store/c-omp/bin/omp", ok("omp 19"))
    world.pullAnswer = no("error: unable to download")
    const [first, second] = await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        const first = yield* Effect.exit(policy.ensure(asking("omp").ask))
        world.pullAnswer = ok(undefined)
        const second = yield* policy.ensure(asking("omp").ask)
        return [first, second] as const
      }))
    expect(Exit.isFailure(first)).toBe(true)
    expect(JSON.stringify(first)).toContain("unable to download")
    expect(second.path).toBe("/nix/store/c-omp")
    expect(world.pulls.length).toBe(2)
  })

  test("not published for this machine: the index's own sentence, and nothing held", async () => {
    const { steps } = machine()
    const exit = await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        const exit = yield* Effect.exit(policy.ensure(asking("agy").ask))
        expect(policy.held("agy")).toBeNull()
        return exit
      }))
    expect(JSON.stringify(exit)).toContain("agent-distro has not published agy")
  })

  test("a copy that does not answer is never held", async () => {
    const { world, steps } = machine()
    world.index.set("codex", ok({ storePath: "/nix/store/d-codex" }))
    world.versions.set("/nix/store/d-codex/bin/codex", ok("codex 0.172.0"))
    const exit = await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        const exit = yield* Effect.exit(policy.ensure(asking("codex", () => no("initialize timed out")).ask))
        expect(policy.held("codex")).toBeNull()
        return exit
      }))
    expect(JSON.stringify(exit)).toContain("did not answer: initialize timed out")
    expect(world.roots.has("held/codex")).toBe(false)
    expect(world.roots.has("candidate/codex")).toBe(false)
  })
})

describe("updates", () => {
  // At 1_000_000 the latest boundary is 979_200 (offset 7_200 + 45 periods
  // of 21_600): a look stamped before it is due, one stamped after is not.
  const DUE_FROM = 979_200

  test("a look is due only after upstream's latest boundary", async () => {
    const { world, steps } = machine({ records: [record("pi", "/nix/store/old-pi", { lookedAt: DUE_FROM + 1 })] })
    world.index.set("pi", ok({ storePath: "/nix/store/new-pi" }))
    await withPolicy(steps, (policy) => policy.ensure(asking("pi").ask))
    expect(world.pulls).toEqual([])
  })

  test("a newer copy lands for the NEXT start, after that start's check", async () => {
    const { world, steps } = machine({ records: [record("pi", "/nix/store/old-pi", { lookedAt: DUE_FROM - 1 })] })
    world.index.set("pi", ok({ storePath: "/nix/store/new-pi" }))
    world.versions.set("/nix/store/new-pi/bin/pi", ok("pi 1.8.0"))
    const [first, second] = await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        const first = yield* policy.ensure(asking("pi").ask)
        // The look runs in the background; wait for it to file its candidate.
        yield* Effect.sleep("20 millis")
        const second = yield* policy.ensure(asking("pi").ask)
        return [first, second] as const
      }))
    expect(first.path).toBe("/nix/store/old-pi")
    expect(second.path).toBe("/nix/store/new-pi")
    expect(second.version).toBe("pi 1.8.0")
    expect(world.roots.get("held/pi")).toBe("/nix/store/new-pi")
    expect(world.saved.get("pi")?.lookedAt).toBe(world.now)
  })

  test("the same store path in the index is no update, whatever its revision", async () => {
    const { world, steps } = machine({ records: [record("pi", "/nix/store/old-pi", { lookedAt: DUE_FROM - 1 })] })
    world.index.set("pi", ok({ storePath: "/nix/store/old-pi" }))
    await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        yield* policy.ensure(asking("pi").ask)
        yield* Effect.sleep("20 millis")
        expect(policy.status().find((one) => one.name === "pi")?.look?.outcome).toEqual({ kind: "same" })
      }))
    expect(world.pulls).toEqual([])
    expect(world.saved.get("pi")?.lookedAt).toBe(world.now)
  })

  test("a newer copy that does not answer leaves the old one serving", async () => {
    const { world, steps } = machine({ records: [record("pi", "/nix/store/old-pi", { lookedAt: DUE_FROM - 1 })] })
    world.index.set("pi", ok({ storePath: "/nix/store/new-pi" }))
    world.versions.set("/nix/store/new-pi/bin/pi", ok("pi 1.8.0"))
    const second = await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        yield* policy.ensure(asking("pi").ask)
        yield* Effect.sleep("20 millis")
        const second = yield* policy.ensure(
          asking("pi", (program) => program.includes("new-pi") ? no("refused initialize") : ok(undefined)).ask,
        )
        expect(policy.status().find((one) => one.name === "pi")?.look?.outcome.kind).toBe("refused")
        return second
      }))
    expect(second.path).toBe("/nix/store/old-pi")
    expect(world.roots.get("held/pi")).toBe("/nix/store/old-pi")
    expect(world.roots.has("candidate/pi")).toBe(false)
  })

  test("a failed look keeps serving and does not count as a look", async () => {
    const { world, steps } = machine({ records: [record("pi", "/nix/store/old-pi", { lookedAt: DUE_FROM - 1 })] })
    world.index.set("pi", no("the closure index at … could not be read: getaddrinfo ENOTFOUND"))
    const held = await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        const held = yield* policy.ensure(asking("pi").ask)
        yield* Effect.sleep("20 millis")
        expect(policy.status()[0]?.look?.outcome.kind).toBe("failed")
        return held
      }))
    expect(held.path).toBe("/nix/store/old-pi")
    expect(world.saved.get("pi")?.lookedAt).toBe(DUE_FROM - 1)
  })
})

describe("a new olai", () => {
  test("a copy another build checked is checked again before it serves, with no download", async () => {
    const { world, steps } = machine({ records: [record("opencode", "/nix/store/a-opencode", { checkedBy: "build-0" })] })
    world.versions.set("/nix/store/a-opencode/bin/opencode", ok("opencode 2.4.2"))
    const { ask, asked, steps: said } = asking("opencode")
    await withPolicy(steps, (policy) => policy.ensure(ask))
    expect(asked).toEqual(["/nix/store/a-opencode/bin/opencode"])
    expect(said).toEqual([{ kind: "checking" }])
    expect(world.pulls).toEqual([])
    expect(world.saved.get("opencode")?.checkedBy).toBe("build-1")
  })

  test("a copy this build checked is not checked again", async () => {
    const { steps } = machine({ records: [record("opencode", "/nix/store/a-opencode")] })
    const { ask, asked } = asking("opencode")
    await withPolicy(steps, (policy) => policy.ensure(ask))
    expect(asked).toEqual([])
  })
})

describe("leases", () => {
  test("a running conversation's copy keeps a root after a newer one is held", async () => {
    const { world, steps } = machine({ records: [record("pi", "/nix/store/old-pi", { lookedAt: 0 })] })
    world.index.set("pi", ok({ storePath: "/nix/store/new-pi" }))
    world.versions.set("/nix/store/new-pi/bin/pi", ok("pi 1.8.0"))
    await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        const session = yield* Scope.make()
        const old = yield* policy.ensure(asking("pi").ask)
        yield* policy.lease(old).pipe(Scope.provide(session))
        yield* Effect.sleep("20 millis")
        const next = yield* policy.ensure(asking("pi").ask)
        expect(next.path).toBe("/nix/store/new-pi")
        expect(world.roots.get("held/pi")).toBe("/nix/store/new-pi")
        expect(world.roots.get("lease//nix/store/old-pi")).toBe("/nix/store/old-pi")
        yield* Scope.close(session, Exit.void)
        expect(world.roots.has("lease//nix/store/old-pi")).toBe(false)
      }))
  })

  test("two sessions on one copy share one root, kept until the last closes", async () => {
    const { world, steps } = machine({ records: [record("pi", "/nix/store/old-pi")] })
    await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        const held = yield* policy.ensure(asking("pi").ask)
        const one = yield* Scope.make()
        const two = yield* Scope.make()
        yield* policy.lease(held).pipe(Scope.provide(one))
        yield* policy.lease(held).pipe(Scope.provide(two))
        yield* Scope.close(one, Exit.void)
        expect(world.roots.has("lease//nix/store/old-pi")).toBe(true)
        yield* Scope.close(two, Exit.void)
        expect(world.roots.has("lease//nix/store/old-pi")).toBe(false)
      }))
  })
})

describe("stopping", () => {
  test("closing the plugin's scope interrupts a download in flight, and the caller is told", async () => {
    const { world, steps } = machine()
    world.index.set("pi", ok({ storePath: "/nix/store/b-pi" }))
    world.gate = Promise.withResolvers<void>().promise
    const outcome = await Effect.runPromise(Effect.gen(function*() {
      const scope = yield* Scope.make()
      const policy = yield* makePolicy(steps, { schedule: null, build: "build-1" }, scope)
      const waiting = yield* Deferred.make<void>()
      const caller = yield* Effect.forkChild(policy.ensure({
        ...asking("pi").ask,
        progress: () => Deferred.doneUnsafe(waiting, Exit.void),
      }))
      yield* Deferred.await(waiting)
      yield* Scope.close(scope, Exit.void)
      return yield* Fiber.await(caller)
    }))
    expect(Exit.isFailure(outcome)).toBe(true)
    expect(JSON.stringify(outcome)).toContain("stopped before it finished")
  })
})
