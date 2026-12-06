import { selectFixtureRows } from "@olai/bundle/testlib"
import { runtimePaths } from "./runtime-paths.ts"
import { expect, test } from "bun:test"
import { configsOf, mountBundle, offered, provide, reportBundle, setRow, settled } from "@olai/bundle/bundle"
import { definePlugin, Directory, Ops as OpsDoor, openPlugins, Vault, mountPlugin, rowReport } from "@olai/plugin-api/services"
import { NO_DIRECTORY, NO_LEDGER, liveOps, type Ledger, type Ops, type Store } from "@olai/ops"
import { Deferred, Effect, Fiber, Option, Result, Stream } from "effect"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { FileKinds, VaultSettings, VaultViews } from "@olai/plugin-api/services"
import { VaultBoot } from "olai-plugin-vault/boot"
import { OutlineRow } from "olai-plugin-vault/testlib"

const flip = (host: Parameters<typeof setRow>[0], id: string, on: boolean) =>
  Effect.andThen(setRow(host, id, on), settled(host, ["vault", "observer"]))

const opening = (root: string, options: { readonly format?: string; readonly ledger?: Ledger; readonly settings?: boolean } = {}) => Effect.gen(function*() {
  const plugins = yield* openPlugins({ vars: {}, now: () => "" })
  yield* provide(plugins.host, VaultBoot, () => ({ root, runtime: runtimePaths }))
  yield* mountBundle(plugins.host, [
    ...selectFixtureRows(["vault", "outline-olai", ...(options.settings === true ? ["settings"] : [])]),
    ...(options.format === undefined ? [] : [{ id: "vault", config: { format: options.format } }]),
  ], "test-minimal")
  /**
   * A LEDGER ARRIVES THE WAY GIT'S DOES — registered through `VaultViews` by a
   * row that named it — rather than provided over the host's head. The vault
   * used to LOOK ITS LEDGER UP (`HostServices.current(Ledger)`), so standing a
   * door behind the key was enough to be found; the arrow points the other way
   * now, and a fixture that only offered the door would be testing a serve with
   * no ledger at all.
   */
  if (options.ledger) {
    yield* mountPlugin(plugins.host, definePlugin({
      name: "ledger-row", needs: [VaultViews],
      apply: Effect.flatMap(VaultViews, (views) => views.ledger(options.ledger as never)),
    }))
  }
  const store = () => (offered(plugins.host, Directory)?.store as Store | undefined)
  const ops = liveOps(() => offered(plugins.host, OpsDoor)?.gate as Ops | undefined)
  yield* settled(plugins.host, ["vault"])
  return { plugins, store, ops }
})

const rootWithNote = () => {
  const root = mkdtempSync(join(tmpdir(), "olai-vault-row-"))
  writeFileSync(join(root, "a.olai"), '{"id":"a","ord":"a0","title":"first"}\n')
  return root
}

/** A directory whose settings file names the row used to mint new outlines. */
const rootWithFormat = (format: string) => {
  const root = rootWithNote()
  mkdirSync(join(root, "_olai"), { recursive: true })
  writeFileSync(join(root, "_olai/Settings.olai"), `{"id":"vault-policy","ord":"a0","title":"vault","custom":{"format":"${format}"}}\n`)
  return root
}

test("headless vault reports its missing HTTP component while file access leaves and returns", () => Effect.runPromise(Effect.scoped(Effect.gen(function*() {
  const root = rootWithNote()
  const { plugins, store, ops } = yield* opening(root)
  const firstGate = offered(plugins.host, OpsDoor)?.gate as Ops
  const first = store()
  expect(first).toBeDefined()
  expect(configsOf(plugins.host).get("vault")).toEqual({ format: "outline-olai" })
  const report = yield* reportBundle(plugins.host, ["vault", "ws", "mcp", "web-app"])
  expect(report.get("vault")).toEqual({ state: "waiting", missing: ["transport-surface"] })
  for (const name of ["ws", "mcp", "web-app"]) expect(report.get(name)?.state).toBe("off")
  let revisions = 0
  let releases = 0
  yield* mountPlugin(plugins.host, definePlugin({
    name: "observer", needs: [Vault], apply: Effect.gen(function*() {
      yield* (yield* Vault).revision(() => Effect.sync(() => { revisions++ }))
      yield* Effect.addFinalizer(() => Effect.sync(() => { releases++ }))
    }),
  }))
  expect(revisions).toBeGreaterThan(0)
  for (let i = 0; i < 2; i++) {
    yield* flip(plugins.host, "vault", false)
    expect(store()).toBeUndefined()
    expect(offered(plugins.host, OpsDoor)).toBeUndefined()
    expect(yield* Effect.result(firstGate.run({ op: "title", id: "a", title: "retired" }, "web"))).toEqual(Result.fail(NO_DIRECTORY))
    expect(offered(plugins.host, Vault)).toBeUndefined()
    expect((yield* rowReport(plugins.host, ["observer"])).get("observer")?.state).toBe("waiting")
    expect((yield* Effect.result(ops.run({ op: "title", id: "a", title: "no" }, "web")))._tag).toBe("Failure")
    expect((yield* Effect.result(ops.read))).toEqual(Result.fail(NO_DIRECTORY))
    const before = revisions
    writeFileSync(join(root, "a.olai"), `{"id":"a","ord":"a0","title":"activation ${i}"}\n`)
    // A second provider can now take the released lock, and releases it again.
    yield* Effect.scoped(opening(root))
    expect(revisions).toBe(before)
    yield* flip(plugins.host, "vault", true)
    expect(store()).not.toBe(first)
    expect(offered(plugins.host, OpsDoor)?.gate).not.toBe(firstGate)
    expect((yield* rowReport(plugins.host, ["observer"])).get("observer")?.state).toBe("running")
    expect(revisions).toBeGreaterThan(before)
    expect(JSON.stringify(yield* ops.read)).toContain(`activation ${i}`)
  }
  expect(releases).toBe(2)
}))))

test("lock conflict is a failed row and can recover after the owner releases it", () => Effect.runPromise(Effect.scoped(Effect.gen(function*() {
  const root = rootWithNote()
  const owner = yield* opening(root)
  const contender = yield* opening(root)
  const row = (yield* reportBundle(contender.plugins.host, ["vault"])).get("vault")
  expect(row?.state).toBe("failed")
  expect(row?.state === "failed" ? row.fault : undefined).toContain("another olai is serving this directory")
  expect(contender.store()).toBeUndefined()
  yield* flip(owner.plugins.host, "vault", false)
  yield* flip(contender.plugins.host, "vault", false)
  yield* flip(contender.plugins.host, "vault", true)
  expect(contender.store()).toBeDefined()
}))))

test("a non-directory root fails only its vault row", () => Effect.runPromise(Effect.scoped(Effect.gen(function*() {
  const root = rootWithNote()
  const { plugins, store } = yield* opening(join(root, "a.olai"))
  const row = (yield* reportBundle(plugins.host, ["vault"])).get("vault")
  expect(row?.state).toBe("failed")
  expect(row?.state === "failed" ? row.fault : undefined).toContain("is not a directory")
  expect(store()).toBeUndefined()
}))))

test("a format edit reaches the vault and leaves its store standing", () => Effect.runPromise(Effect.scoped(Effect.gen(function*() {
  const root = rootWithFormat("markdown")
  const opened = yield* opening(root, { settings: true })
  const first = opened.store()
  const format = offered(opened.plugins.host, OutlineRow)
  expect(format).toBeDefined()
  // The file's value at boot, not the schema's default: the reader's first
  // publication reaches the watch as a change of its own. The stream replays
  // the name in force, so this is the event itself and not a poll.
  expect(yield* Stream.runHead(Stream.filter(format!.changes, value => value === "markdown"))).toEqual(Option.some("markdown"))
  expect(format!.current()).toBe("markdown")
  yield* opened.ops.run({ op: "prop", id: "vault-policy", key: "format", value: "outline-olai" }, "web")
  expect(yield* Stream.runHead(Stream.filter(format!.changes, value => value === "outline-olai"))).toEqual(Option.some("outline-olai"))
  expect(format!.current()).toBe("outline-olai")
  // The row a settings edit takes no longer restarts the vault: its store and
  // its gate are the values every other row stands on.
  expect(opened.store()).toBe(first)
}))))

test("an absent configured format leaves the vault readable and refuses only the mint", () => Effect.runPromise(Effect.scoped(Effect.gen(function*() {
  const root = rootWithNote()
  const opened = yield* opening(root, { format: "missing-format" })
  expect(opened.store()).toBeDefined()
  expect(offered(opened.plugins.host, OpsDoor)).toBeDefined()
  const refusal = yield* Effect.flip(opened.ops.run({ op: "create", file: "New.olai" }, "web"))
  expect(refusal._tag).toBe("UsageFailure")
  expect(refusal.message).toContain("the missing-format row is off")
}))))

test("vault teardown drains an accepted write before releasing the directory lock", () => Effect.runPromise(Effect.scoped(Effect.gen(function*() {
  const root = rootWithNote()
  const writing = yield* Deferred.make<void>()
  const finish = yield* Deferred.make<void>()
  const ledger: Ledger = {
    ...NO_LEDGER,
    whyWaiting: () => Effect.gen(function*() {
      yield* Deferred.succeed(writing, undefined)
      yield* Deferred.await(finish)
      return "recording is off"
    }),
  }
  const { plugins, ops } = yield* opening(root, { ledger })
  const write = yield* Effect.forkScoped(ops.run({ op: "title", id: "a", title: "accepted" }, "web"))
  yield* Deferred.await(writing)
  const stopped = yield* Deferred.make<void>()
  const stop = yield* Effect.forkScoped(Effect.andThen(flip(plugins.host, "vault", false), Deferred.succeed(stopped, undefined)))
  yield* plugins.changes.pipe(
    Stream.filter(() => offered(plugins.host, OpsDoor) === undefined),
    Stream.take(1), Stream.runDrain,
  )
  expect(yield* Deferred.isDone(stopped)).toBe(false)
  expect(yield* Effect.result(ops.run({ op: "title", id: "a", title: "too late" }, "web"))).toEqual(Result.fail(NO_DIRECTORY))
  // The lock is still held while the accepted operation completes.
  const contender = yield* opening(root)
  expect(contender.store()).toBeUndefined()
  yield* Deferred.succeed(finish, undefined)
  yield* Fiber.join(write)
  yield* Fiber.join(stop)
  yield* flip(contender.plugins.host, "vault", false)
  yield* flip(contender.plugins.host, "vault", true)
  expect(JSON.stringify(yield* contender.ops.read)).toContain("accepted")
}))))

/**
 * TWO HOSTS IN ONE PROCESS ARE TWO VAULTS, and until this branch's review they
 * were not.
 *
 * The vault's optional views — where a write is RECORDED, what a query is
 * ANSWERED BY — were a `let` apiece at `olai-plugin-vault`'s `views.ts` module
 * scope. Private to that package, and owned by nobody: the second serve's git
 * row registered over the first serve's, so host A's settings recorded through
 * host B's ledger. `openPlugins` makes no claim to be a singleton, the benches
 * open several, and the paper's Def. 30 is exactly about the difference
 * between a name being unreachable and a value being owned.
 *
 * The table is minted inside `vault-setup`'s own `apply` now, so this asks the
 * only question that distinguishes the two: with a ledger registered in EACH
 * host, does A still answer A's?
 */
test("one process's two vaults share neither ledgers nor file-kind claims", () => Effect.runPromise(Effect.scoped(Effect.gen(function*() {
  const named = (name: string): Ledger => ({ ...NO_LEDGER, whyWaiting: () => Effect.succeed(name) })
  const a = yield* opening(rootWithNote(), { ledger: named("host A") })
  const b = yield* opening(rootWithNote(), { ledger: named("host B") })
  yield* mountPlugin(a.plugins.host, definePlugin({
    name: "host-a-kind", needs: [FileKinds], apply: Effect.flatMap(FileKinds, kinds => kinds.register({
      exts: [".host-a"], holds: "bytes", kept: false, fetched: true, noun: "file", article: "a",
    })),
  }))
  yield* settled(a.plugins.host, ["host-a-kind"])
  expect(offered(a.plugins.host, FileKinds)?.current().has("host-a-kind")).toBe(true)
  expect(offered(b.plugins.host, FileKinds)?.current().has("host-a-kind")).toBe(false)
  // Through the SETTINGS rather than the table: what the finding was about is
  // which ledger a vault's store writes through, and the settings are what
  // carries it (`vault-setup` builds them over the views it minted).
  const said = (host: typeof a) =>
    Effect.promise(() => Effect.runPromise(
      (offered(host.plugins.host, VaultSettings) as { ledger: Ledger }).ledger.whyWaiting("web"),
    ))
  expect(yield* said(a)).toBe("host A")
  expect(yield* said(b)).toBe("host B")
  // ...and still A's after B is up, which is the ordering the shared module
  // variable failed: B's registration used to answer for both.
  expect(yield* said(a)).toBe("host A")
}))))
