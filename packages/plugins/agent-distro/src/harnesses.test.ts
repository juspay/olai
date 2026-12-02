/**
 * The policy behind `Harnesses`, over a made-up index, store and clock: every
 * decision `./harnesses.ts` makes, without a network, a Nix or a disk.
 */

import { describe, expect, test } from "bun:test"
import { gate } from "@olai/effect-cordis"
import type { HarnessAsk, HarnessStep, HeldHarness } from "@olai/plugin-api/services"
import { Deferred, Effect, Exit, Fiber, Scope } from "effect"

import {
  type Answer,
  type HarnessRecord,
  type LatestAnswer,
  makePolicy,
  offered,
  type Policy,
  type Steps,
  SWITCHED_OFF,
} from "./harnesses.ts"

const ok = <A>(value: A): Answer<A> => ({ ok: true, value })
const no = (why: string): Answer<never> => ({ ok: false, why })

interface Notes {
  readonly version: string
  readonly fetchedAt: number
  readonly checkedBy: string
}

/** A machine: what the index says, what is in the store, which roots exist,
 *  and every step that was taken. One machine can be shared by several
 *  processes ({@link stepsFor}), as two olai on one machine share a disk. */
const machine = (start: { readonly records?: ReadonlyArray<HarnessRecord>; readonly now?: number } = {}) => {
  const world = {
    index: new Map<string, LatestAnswer>(),
    /** What `--version` answers per program. */
    versions: new Map<string, Answer<string>>(),
    roots: new Map<string, string>((start.records ?? []).map((one) => [`held/${one.name}`, one.path])),
    /** Notes by `<name> <path>`. */
    notes: new Map<string, Notes>(
      (start.records ?? []).map((one) => [`${one.name} ${one.path}`, {
        version: one.version,
        fetchedAt: one.fetchedAt,
        checkedBy: one.checkedBy,
      }]),
    ),
    looked: new Map<string, number>(
      (start.records ?? []).flatMap((one) => one.lookedAt === null ? [] : [[one.name, one.lookedAt] as const]),
    ),
    pulls: [] as string[],
    /** A pull waits here when set, so a test can hold a download open. */
    gate: null as Promise<void> | null,
    pullAnswer: ok(undefined) as Answer<void>,
    /** How long removing a root takes. A REAL delay on purpose: the case it
     *  serves is a removal still running while another lease is taken, which
     *  only an actual wait inside the removal reproduces. */
    unrootDelay: 0,
    now: start.now ?? 1_000_000,
  }
  let leases = 0
  const read = (name: string): HarnessRecord | null => {
    const path = world.roots.get(`held/${name}`)
    if (path === undefined) return null
    const noted = world.notes.get(`${name} ${path}`)
    return {
      name,
      path,
      version: noted?.version ?? "",
      fetchedAt: noted?.fetchedAt ?? 0,
      checkedBy: noted?.checkedBy ?? "",
      lookedAt: world.looked.get(name) ?? null,
    }
  }
  const stepsFor = (pid: string): Steps => ({
    latest: async (name) => world.index.get(name) ?? { ok: false, why: `agent-distro publishes no ${name}`, unpublished: true },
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
      if (world.unrootDelay > 0) await new Promise((wake) => setTimeout(wake, world.unrootDelay))
      world.roots.delete(root)
    },
    held: {
      load: async () =>
        [...world.roots.keys()].filter((root) => root.startsWith("held/")).flatMap((root) => {
          const one = read(root.slice("held/".length))
          return one === null ? [] : [one]
        }),
      read: async (name) => read(name),
      hold: async (record) => {
        world.notes.set(`${record.name} ${record.path}`, record)
        world.roots.set(`held/${record.name}`, record.path)
        return ok(undefined)
      },
      note: async (record) => {
        world.notes.set(`${record.name} ${record.path}`, record)
      },
      looked: async (name, at) => {
        world.looked.set(name, at)
      },
    },
    roots: {
      candidate: (name) => `candidate/${pid}/${name}`,
      lease: (path) => `lease/${pid}/${path}/${++leases}`,
    },
    now: () => world.now,
    checkIn: "/state/check",
  })
  /** The roots keeping `path`, of every kind. */
  const keeping = (path: string): ReadonlyArray<string> =>
    [...world.roots.entries()].filter(([, kept]) => kept === path).map(([root]) => root)
  const leasesOn = (path: string): ReadonlyArray<string> => keeping(path).filter((root) => root.startsWith("lease/"))
  return { world, steps: stepsFor("1"), stepsFor, read, keeping, leasesOn }
}

const PERIOD = 21_600
const OFFSET = 7_200
// At 1_000_000 the latest boundary is 979_200 (offset 7_200 + 45 periods
// of 21_600): a look stamped before it is due, one stamped after is not.
const DUE_FROM = 979_200

/** An ask whose engine answers (or not), recording what it was told and the
 *  directory each check was started in. */
const asking = (name: string, answers: (program: string) => Answer<void> = () => ok(undefined)) => {
  const steps: HarnessStep[] = []
  const asked: string[] = []
  const where: string[] = []
  const ask: HarnessAsk = {
    name,
    variable: `OLAI_${name.toUpperCase()}`,
    answers: (program, directory) => {
      asked.push(program)
      where.push(directory)
      const answer = answers(program)
      return answer.ok ? Effect.void : Effect.fail(answer.why)
    },
    progress: (step) => steps.push(step),
  }
  return { ask, steps, asked, where }
}

const config = (build = "build-1") => ({ schedule: { period: PERIOD, offset: OFFSET }, build })

/** A policy whose `changed` a test can wait on: {@link Watched.looked} ends
 *  when `name`'s background look has ended, the signal the policy itself
 *  gives, rather than after a guessed wait. */
interface Watched {
  readonly policy: Policy
  readonly looked: (name: string) => Effect.Effect<void>
}

const watched = (steps: Steps, build: string, scope: Scope.Scope): Effect.Effect<Watched> =>
  Effect.gen(function*() {
    const waiting = new Set<() => void>()
    const policy = yield* makePolicy(steps, config(build), scope, () => {
      for (const wake of [...waiting]) wake()
    })
    const looked = (name: string) =>
      Effect.callback<void>((resume) => {
        const wake = () => {
          const one = policy.status().find((line) => line.name === name)
          if (one?.look === null || one?.look === undefined || one.busy) return
          waiting.delete(wake)
          resume(Effect.void)
        }
        waiting.add(wake)
        wake()
      })
    return { policy, looked }
  })

/** Run `body` with a policy over `steps`, its background work in a scope
 *  closed at the end. */
const withPolicy = <A>(
  steps: Steps,
  body: (policy: Policy, looked: Watched["looked"]) => Effect.Effect<A, unknown, Scope.Scope>,
  build = "build-1",
): Promise<A> =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const { policy, looked } = yield* watched(steps, build, yield* Effect.scope)
    return yield* body(policy, looked)
  })))

/** An ask that also says when its caller has joined the download. */
const joining = (name: string, answers?: (program: string) => Answer<void>) =>
  Effect.gen(function*() {
    const joined = yield* Deferred.make<void>()
    const { ask } = asking(name, answers)
    return {
      ask: { ...ask, progress: (step: HarnessStep) => step.kind === "downloading" && Deferred.doneUnsafe(joined, Exit.void) },
      joined: Deferred.await(joined),
    }
  })

/** One `ensure`, its lease released at once: a start that has ended. */
const once = (policy: Policy, ask: HarnessAsk): Effect.Effect<HeldHarness, unknown> =>
  Effect.scoped(policy.ensure(ask))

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
    const { world, steps, read } = machine()
    world.index.set("opencode", ok({ storePath: "/nix/store/a-opencode" }))
    world.versions.set("/nix/store/a-opencode/bin/opencode", ok("opencode 2.4.2"))
    const { ask, steps: said, asked, where } = asking("opencode")
    const held = await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        expect(policy.held("opencode")).toBeNull()
        return yield* once(policy, ask)
      }))
    expect(held).toEqual({
      name: "opencode",
      path: "/nix/store/a-opencode",
      program: "/nix/store/a-opencode/bin/opencode",
      version: "opencode 2.4.2",
    })
    expect(asked).toEqual(["/nix/store/a-opencode/bin/opencode"])
    // ...STARTED IN THE DIRECTORY OF OLAI'S OWN both checks run in, which the
    // fetcher names, never wherever the asker serves.
    expect(where).toEqual(["/state/check"])
    expect(said.map((one) => one.kind)).toContain("downloading")
    expect(said.at(-1)).toEqual({ kind: "checking" })
    expect(world.roots.get("held/opencode")).toBe("/nix/store/a-opencode")
    expect(world.roots.has("candidate/1/opencode")).toBe(false)
    expect(read("opencode")?.version).toBe("opencode 2.4.2")
  })

  test("two callers asking at once share one download", async () => {
    const { world, steps } = machine()
    world.index.set("pi", ok({ storePath: "/nix/store/b-pi" }))
    world.versions.set("/nix/store/b-pi/bin/pi", ok("1.7.0"))
    const held = Promise.withResolvers<void>()
    world.gate = held.promise
    const both = await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        const one = yield* joining("pi")
        const two = yield* joining("pi")
        const first = yield* Effect.forkChild(once(policy, one.ask))
        const second = yield* Effect.forkChild(once(policy, two.ask))
        yield* one.joined
        yield* two.joined
        held.resolve()
        return [yield* Fiber.join(first), yield* Fiber.join(second)]
      }))
    expect(world.pulls).toEqual(["/nix/store/b-pi"])
    expect(both[0]?.path).toBe("/nix/store/b-pi")
    expect(both[1]?.path).toBe("/nix/store/b-pi")
  })

  test("two first starts of a copy that does not answer: both read why", async () => {
    const { world, steps } = machine()
    world.index.set("opencode", ok({ storePath: "/nix/store/a-opencode" }))
    world.versions.set("/nix/store/a-opencode/bin/opencode", ok("opencode 1.0"))
    const held = Promise.withResolvers<void>()
    world.gate = held.promise
    const refuses = () => no("it refused `initialize`")
    const [first, second] = await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        const one = yield* joining("opencode", refuses)
        const two = yield* joining("opencode", refuses)
        const first = yield* Effect.forkChild(Effect.exit(once(policy, one.ask)))
        const second = yield* Effect.forkChild(Effect.exit(once(policy, two.ask)))
        yield* one.joined
        yield* two.joined
        held.resolve()
        return [yield* Fiber.join(first), yield* Fiber.join(second)] as const
      }))
    const why = "opencode opencode 1.0 did not answer: it refused `initialize`"
    expect(JSON.stringify(first)).toContain(why)
    expect(JSON.stringify(second)).toContain(why)
    expect(world.pulls).toEqual(["/nix/store/a-opencode"])
  })

  test("a failure is not remembered: the next caller tries again", async () => {
    const { world, steps } = machine()
    world.index.set("omp", ok({ storePath: "/nix/store/c-omp" }))
    world.versions.set("/nix/store/c-omp/bin/omp", ok("omp 19"))
    world.pullAnswer = no("error: unable to download")
    const [first, second] = await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        const first = yield* Effect.exit(once(policy, asking("omp").ask))
        world.pullAnswer = ok(undefined)
        const second = yield* once(policy, asking("omp").ask)
        return [first, second] as const
      }))
    expect(Exit.isFailure(first)).toBe(true)
    expect(JSON.stringify(first)).toContain("unable to download")
    expect(second.path).toBe("/nix/store/c-omp")
    expect(world.pulls.length).toBe(2)
  })

  test("not published for this machine: the index's sentence, the variable to set, and nothing held", async () => {
    const { steps } = machine()
    const exit = await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        const exit = yield* Effect.exit(once(policy, asking("agy").ask))
        expect(policy.held("agy")).toBeNull()
        return exit
      }))
    expect(JSON.stringify(exit)).toContain("agent-distro publishes no agy")
    expect(JSON.stringify(exit)).toContain("To run agy on this machine, set OLAI_AGY to a copy of your own.")
  })

  test("a copy that does not answer is never held", async () => {
    const { world, steps } = machine()
    world.index.set("codex", ok({ storePath: "/nix/store/d-codex" }))
    world.versions.set("/nix/store/d-codex/bin/codex", ok("codex 0.172.0"))
    const exit = await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        const exit = yield* Effect.exit(once(policy, asking("codex", () => no("initialize timed out")).ask))
        expect(policy.held("codex")).toBeNull()
        return exit
      }))
    expect(JSON.stringify(exit)).toContain("did not answer: initialize timed out")
    expect(world.roots.has("held/codex")).toBe(false)
    expect(world.roots.has("candidate/1/codex")).toBe(false)
  })
})

describe("updates", () => {
  test("a look is due only after upstream's latest boundary", async () => {
    const { world, steps } = machine({ records: [record("pi", "/nix/store/old-pi", { lookedAt: DUE_FROM + 1 })] })
    world.index.set("pi", ok({ storePath: "/nix/store/new-pi" }))
    await withPolicy(steps, (policy) => once(policy, asking("pi").ask))
    expect(world.pulls).toEqual([])
  })

  test("a newer copy lands for the NEXT start, after that start's check", async () => {
    const { world, steps, read } = machine({ records: [record("pi", "/nix/store/old-pi", { lookedAt: DUE_FROM - 1 })] })
    world.index.set("pi", ok({ storePath: "/nix/store/new-pi" }))
    world.versions.set("/nix/store/new-pi/bin/pi", ok("pi 1.8.0"))
    const [first, second] = await withPolicy(steps, (policy, looked) =>
      Effect.gen(function*() {
        const first = yield* once(policy, asking("pi").ask)
        // The look runs in the background; wait for it to file its candidate.
        yield* looked("pi")
        const second = yield* once(policy, asking("pi").ask)
        return [first, second] as const
      }))
    expect(first.path).toBe("/nix/store/old-pi")
    expect(second.path).toBe("/nix/store/new-pi")
    expect(second.version).toBe("pi 1.8.0")
    expect(world.roots.get("held/pi")).toBe("/nix/store/new-pi")
    expect(read("pi")?.lookedAt).toBe(world.now)
  })

  test("the same store path in the index is no update, whatever its revision", async () => {
    const { world, steps, read } = machine({ records: [record("pi", "/nix/store/old-pi", { lookedAt: DUE_FROM - 1 })] })
    world.index.set("pi", ok({ storePath: "/nix/store/old-pi" }))
    await withPolicy(steps, (policy, looked) =>
      Effect.gen(function*() {
        yield* once(policy, asking("pi").ask)
        yield* looked("pi")
        expect(policy.status().find((one) => one.name === "pi")?.look?.outcome).toEqual({ kind: "same" })
      }))
    expect(world.pulls).toEqual([])
    expect(read("pi")?.lookedAt).toBe(world.now)
  })

  test("a newer copy that does not answer leaves the old one serving", async () => {
    const { world, steps } = machine({ records: [record("pi", "/nix/store/old-pi", { lookedAt: DUE_FROM - 1 })] })
    world.index.set("pi", ok({ storePath: "/nix/store/new-pi" }))
    world.versions.set("/nix/store/new-pi/bin/pi", ok("pi 1.8.0"))
    const second = await withPolicy(steps, (policy, looked) =>
      Effect.gen(function*() {
        yield* once(policy, asking("pi").ask)
        yield* looked("pi")
        const second = yield* once(
          policy,
          asking("pi", (program) => program.includes("new-pi") ? no("refused initialize") : ok(undefined)).ask,
        )
        expect(policy.status().find((one) => one.name === "pi")?.look?.outcome.kind).toBe("refused")
        return second
      }))
    expect(second.path).toBe("/nix/store/old-pi")
    expect(world.roots.get("held/pi")).toBe("/nix/store/old-pi")
    expect(world.roots.has("candidate/1/pi")).toBe(false)
  })

  test("a failed look keeps serving and does not count as a look", async () => {
    const { world, steps, read } = machine({ records: [record("pi", "/nix/store/old-pi", { lookedAt: DUE_FROM - 1 })] })
    world.index.set("pi", no("the closure index at … could not be read: getaddrinfo ENOTFOUND"))
    const held = await withPolicy(steps, (policy, looked) =>
      Effect.gen(function*() {
        const held = yield* once(policy, asking("pi").ask)
        yield* looked("pi")
        expect(policy.status()[0]?.look?.outcome.kind).toBe("failed")
        return held
      }))
    expect(held.path).toBe("/nix/store/old-pi")
    expect(read("pi")?.lookedAt).toBe(DUE_FROM - 1)
  })
})

describe("look now", () => {
  test("a name this machine holds nothing of is refused, and nothing is downloaded", async () => {
    const { world, steps } = machine({ records: [record("opencode", "/nix/store/a-opencode")] })
    world.index.set("default", ok({ storePath: "/nix/store/9-agent-distro" }))
    const [refused, names] = await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        const refused = yield* Effect.flip(policy.lookNow("default"))
        return [refused, policy.status().map((one) => one.name)] as const
      }))
    expect(refused).toBe("olai has not downloaded default on this machine, so there is no newer copy of it to look for")
    expect(world.pulls).toEqual([])
    expect(names).toEqual(["opencode"])
  })

  test("a held name looks at once, whatever the schedule says", async () => {
    const { world, steps } = machine({ records: [record("pi", "/nix/store/old-pi", { lookedAt: DUE_FROM + 1 })] })
    world.index.set("pi", ok({ storePath: "/nix/store/new-pi" }))
    world.versions.set("/nix/store/new-pi/bin/pi", ok("pi 1.8.0"))
    const outcome = await withPolicy(steps, (policy, looked) =>
      Effect.gen(function*() {
        yield* policy.lookNow("pi")
        yield* looked("pi")
        return policy.status()[0]?.look?.outcome
      }))
    expect(outcome).toEqual({ kind: "newer", path: "/nix/store/new-pi", version: "pi 1.8.0" })
  })
})

describe("a new olai", () => {
  test("a copy another build checked is checked again before it serves, with no download", async () => {
    const { world, steps, read } = machine({ records: [record("opencode", "/nix/store/a-opencode", { checkedBy: "build-0" })] })
    world.versions.set("/nix/store/a-opencode/bin/opencode", ok("opencode 2.4.2"))
    const { ask, asked, steps: said, where } = asking("opencode")
    await withPolicy(steps, (policy) => once(policy, ask))
    expect(asked).toEqual(["/nix/store/a-opencode/bin/opencode"])
    expect(where).toEqual(["/state/check"])
    expect(said).toEqual([{ kind: "checking" }])
    expect(world.pulls).toEqual([])
    expect(read("opencode")?.checkedBy).toBe("build-1")
  })

  test("a copy this build checked is not checked again", async () => {
    const { steps } = machine({ records: [record("opencode", "/nix/store/a-opencode")] })
    const { ask, asked } = asking("opencode")
    await withPolicy(steps, (policy) => once(policy, ask))
    expect(asked).toEqual([])
  })

  test("a held copy that fails this build's check sends the same start to the newest copy", async () => {
    const { world, steps } = machine({ records: [record("opencode", "/nix/store/1-opencode", { checkedBy: "build-0" })] })
    world.versions.set("/nix/store/1-opencode/bin/opencode", ok("opencode 1.0"))
    world.versions.set("/nix/store/2-opencode/bin/opencode", ok("opencode 2.0"))
    world.index.set("opencode", ok({ storePath: "/nix/store/2-opencode" }))
    const { ask, steps: said } = asking("opencode", (program) =>
      program.includes("1-opencode") ? no("it refused `initialize`") : ok(undefined))
    const [held, status] = await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        const held = yield* once(policy, ask)
        return [held, policy.status()[0]] as const
      }))
    expect(held.path).toBe("/nix/store/2-opencode")
    expect(world.roots.get("held/opencode")).toBe("/nix/store/2-opencode")
    expect(said.map((one) => one.kind)).toEqual(["checking", "downloading", "downloading", "checking"])
    expect(status?.look?.outcome).toEqual({
      kind: "replaced",
      why: "The opencode olai holds (opencode 1.0) did not answer this olai: it refused `initialize`.",
      version: "opencode 2.0",
    })
  })

  test("...and when the newest fails too, the person reads both", async () => {
    const { world, steps } = machine({ records: [record("opencode", "/nix/store/1-opencode", { checkedBy: "build-0" })] })
    world.versions.set("/nix/store/1-opencode/bin/opencode", ok("opencode 1.0"))
    world.versions.set("/nix/store/2-opencode/bin/opencode", ok("opencode 2.0"))
    world.index.set("opencode", ok({ storePath: "/nix/store/2-opencode" }))
    const { ask } = asking("opencode", () => no("it refused `initialize`"))
    const [exit, status] = await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        const exit = yield* Effect.exit(once(policy, ask))
        return [exit, policy.status()[0]] as const
      }))
    const both =
      "The opencode olai holds (opencode 1.0) did not answer this olai: it refused `initialize`. Its newest copy, opencode 2.0, did not answer either: it refused `initialize`"
    expect(JSON.stringify(exit)).toContain(both)
    expect(status?.look?.outcome).toEqual({ kind: "broken", why: both })
    expect(world.roots.get("held/opencode")).toBe("/nix/store/1-opencode")
    expect(world.roots.has("candidate/1/opencode")).toBe(false)
  })
})

describe("two olai on one machine", () => {
  test("a stale process's look leaves the record naming the copy the held root keeps", async () => {
    const { world, stepsFor, read, keeping } = machine({
      records: [record("opencode", "/nix/store/1-opencode", { lookedAt: DUE_FROM - 1 })],
    })
    world.versions.set("/nix/store/2-opencode/bin/opencode", ok("opencode 2.0"))
    world.index.set("opencode", ok({ storePath: "/nix/store/2-opencode" }))
    await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
      const scope = yield* Effect.scope
      const { policy: a, looked: aLooked } = yield* watched(stepsFor("a"), "build-1", scope)
      const { policy: b, looked: bLooked } = yield* watched(stepsFor("b"), "build-1", scope)
      // A serves copy 1 and looks; the next start of A holds copy 2.
      yield* once(a, asking("opencode").ask)
      yield* aLooked("opencode")
      expect((yield* once(a, asking("opencode").ask)).path).toBe("/nix/store/2-opencode")
      // B, which read copy 1 at its start, looks now.
      yield* b.lookNow("opencode")
      yield* bLooked("opencode")
      expect(read("opencode")?.path).toBe("/nix/store/2-opencode")
      expect(keeping("/nix/store/2-opencode")).toContain("held/opencode")
      // ...and B serves what the root keeps, leased while it runs.
      const served = yield* Effect.scoped(Effect.gen(function*() {
        const held = yield* b.ensure(asking("opencode").ask)
        expect(keeping(held.path).some((root) => root.startsWith("lease/b/"))).toBe(true)
        return held
      }))
      expect(served.path).toBe("/nix/store/2-opencode")
    })))
  })
})

describe("leases", () => {
  test("a newer copy landing between hand-out and start leaves the first copy kept", async () => {
    const { world, steps, leasesOn } = machine({ records: [record("pi", "/nix/store/old-pi", { lookedAt: 0 })] })
    world.index.set("pi", ok({ storePath: "/nix/store/new-pi" }))
    world.versions.set("/nix/store/new-pi/bin/pi", ok("pi 1.8.0"))
    await withPolicy(steps, (policy, looked) =>
      Effect.gen(function*() {
        const session = yield* Scope.make()
        const old = yield* policy.ensure(asking("pi").ask).pipe(Scope.provide(session))
        expect(leasesOn(old.path).length).toBe(1)
        yield* looked("pi")
        const next = yield* once(policy, asking("pi").ask)
        expect(next.path).toBe("/nix/store/new-pi")
        expect(world.roots.get("held/pi")).toBe("/nix/store/new-pi")
        expect(leasesOn("/nix/store/old-pi").length).toBe(1)
        yield* Scope.close(session, Exit.void)
        expect(leasesOn("/nix/store/old-pi")).toEqual([])
      }))
  })

  test("one session ending as another starts on the same copy leaves the second kept", async () => {
    const { world, steps, leasesOn } = machine({ records: [record("pi", "/nix/store/old-pi")] })
    world.unrootDelay = 30
    await withPolicy(steps, (policy) =>
      Effect.gen(function*() {
        const one = yield* Scope.make()
        const two = yield* Scope.make()
        yield* policy.ensure(asking("pi").ask).pipe(Scope.provide(one))
        const ending = yield* Effect.forkChild(Scope.close(one, Exit.void))
        yield* policy.ensure(asking("pi").ask).pipe(Scope.provide(two))
        yield* Fiber.join(ending)
        expect(leasesOn("/nix/store/old-pi").length).toBe(1)
        yield* Scope.close(two, Exit.void)
        expect(leasesOn("/nix/store/old-pi")).toEqual([])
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
      const caller = yield* Effect.forkChild(once(policy, {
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

  test("the plugin stopping during an asker's check: the caller is told, and nothing is held for it", async () => {
    const { world, steps } = machine()
    world.index.set("opencode", ok({ storePath: "/nix/store/a-opencode" }))
    world.versions.set("/nix/store/a-opencode/bin/opencode", ok("opencode 2.4.2"))
    const outcome = await Effect.runPromise(Effect.gen(function*() {
      const plugin = yield* Scope.make()
      const policy = yield* makePolicy(steps, { schedule: null, build: "build-1" }, plugin)
      const harnesses = offered(policy, yield* gate("agent-distro", "harnesses").pipe(Scope.provide(plugin)))
      const checking = yield* Deferred.make<void>()
      const ask: HarnessAsk = {
        ...asking("opencode").ask,
        // The check starts, and does not end until it is cut.
        answers: () => Effect.andThen(Deferred.succeed(checking, undefined), Effect.never),
      }
      const caller = yield* Effect.forkChild(Effect.scoped(harnesses.ensure(ask)))
      yield* Deferred.await(checking)
      yield* Scope.close(plugin, Exit.void)
      const told = yield* Fiber.await(caller)
      // A call arriving after the stop is refused the same way.
      const late = yield* Effect.exit(Effect.scoped(harnesses.ensure(asking("opencode").ask)))
      return { told, late }
    }))
    expect(JSON.stringify(outcome.told)).toContain(SWITCHED_OFF)
    expect(JSON.stringify(outcome.late)).toContain(SWITCHED_OFF)
    expect(world.roots.has("held/opencode")).toBe(false)
    expect(world.notes.size).toBe(0)
    expect([...world.roots.keys()].filter((root) => root.startsWith("lease/"))).toEqual([])
  })
})
