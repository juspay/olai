/** The root's publication worker, over real loader rows and scoped service offers. */
import { expect, test } from "bun:test"
import { Effect, Deferred, Exit, Fiber, Scope, SubscriptionRef, Schema } from "effect"
import { ROWS } from "@olai/bundle"
import { mountBundle, patchBundleRow, provide } from "@olai/bundle/bundle"
import { isRegular } from "@olai/format"
import { readingOf, setOf } from "@olai/format/testlib"
import { ConfigurationSource, Ops as WriteDoor, openPlugins } from "@olai/plugin-api/services"
import type { Configuration } from "@olai/plugin-api/configuration"
import { followConfiguration } from "./configuration.ts"
import { SERVER_LAYERS } from "./serve.testlib.ts"

const publication = (revision = 1, sequence = 1): Configuration => ({
  revision, file: "_olai/Settings.olai", rows: new Map([["test-counter", {
    on: true, config: { sequence }, values: [], node: { id: "counter-policy", file: "_olai/Settings.olai" },
  }]]),
})
const until = (ready: () => boolean) => Effect.promise(async () => {
  const deadline = Date.now() + 3000
  while (!ready()) {
    if (Date.now() > deadline) throw new Error("configuration worker did not settle")
    await Bun.sleep(1)
  }
})
const bench = (use: (at: {
  plugins: Effect.Success<ReturnType<typeof openPlugins>>,
  policy: Effect.Success<ReturnType<typeof followConfiguration>>,
  publish: (value: Configuration) => Effect.Effect<void>,
  withdraw: Effect.Effect<void>,
  source: ConfigurationSource,
}) => Effect.Effect<void, unknown, Scope.Scope>) => Effect.gen(function*() {
  const plugins = yield* openPlugins({ vars: {}, now: () => new Date().toISOString() })
  yield* mountBundle(plugins.host, [], "test-minimal")
  let current = publication()
  const readings = yield* SubscriptionRef.make(current)
  const source: ConfigurationSource = { current: () => current, changes: SubscriptionRef.changes(readings) }
  const owner = yield* Scope.make()
  yield* Effect.addFinalizer(() => Scope.close(owner, Exit.void))
  yield* provide(plugins.host, ConfigurationSource, () => source).pipe(Scope.provide(owner))
  const policy = yield* followConfiguration(plugins.host, () => {}, () => [], () => {}, "test-minimal")
  yield* Effect.addFinalizer(() => policy.close)
  yield* policy.ready
  yield* use({ plugins, policy, source, withdraw: Scope.close(owner, Exit.void),
    publish: value => Effect.andThen(Effect.sync(() => { current = value }), SubscriptionRef.set(readings, value)),
  })
}).pipe(Effect.scoped, Effect.provide(SERVER_LAYERS), Effect.runPromise)

test("non-live configuration replaces the row's activation; identical policy does not", () => bench(({ plugins, policy, publish }) => Effect.gen(function*() {
  const active = () => plugins.composed().find(row => row.name === "test-counter")
  const first = active()
  expect(first).toBeDefined()
  yield* publish(publication(2, 2))
  yield* until(() => policy.current()?.revision === 2 && active() !== first)
  const second = active()
  expect(second).toBeDefined()
  yield* publish(publication(3, 2))
  yield* until(() => policy.current()?.revision === 3)
  expect(active()).toBe(second)
  yield* patchBundleRow(plugins.host, "test-counter", { config: { sequence: 3 } })
  expect(active()).not.toBe(second)
  expect(yield* patchBundleRow(plugins.host, "not-a-row", { disabled: true })).toBe(false)
})))

test("withdrawal clears the reading but preserves applied options and permits a session switch", () => bench(({ plugins, policy, withdraw }) => Effect.gen(function*() {
  const first = plugins.composed().find(row => row.name === "test-counter")
  yield* withdraw
  yield* until(() => policy.current() === undefined)
  expect(plugins.composed().find(row => row.name === "test-counter")).toBe(first)
  let pressed = false
  expect(yield* policy.set("test-counter", false, () => Effect.sync(() => { pressed = true; return true }))).toBe(true)
  expect(pressed).toBe(true)
})))

test("a durable switch refuses a missing write door and a broken file", () => bench(({ policy, publish }) => Effect.gen(function*() {
  const missing = yield* Effect.flip(policy.set("test-counter", false, () => Effect.succeed(false)))
  expect(missing.message).toBe("The directory's write door is unavailable.")
  yield* publish({ ...publication(2), broken: "torn" })
  yield* until(() => policy.current()?.revision === 2)
  const broken = yield* Effect.flip(policy.set("test-counter", false, () => Effect.succeed(false)))
  expect(broken.message).toBe("Repair _olai/Settings.olai before changing which tools run.")
})))

test("reader withdrawal during an accepted write refuses settlement without undoing the write", () => bench(({ plugins, policy, withdraw }) => Effect.gen(function*() {
  const entered = yield* Deferred.make<void>()
  const finish = yield* Deferred.make<void>()
  let written = false
  yield* provide(plugins.host, WriteDoor, () => ({ gate: { run: () => Effect.gen(function*() {
    yield* Deferred.succeed(entered, undefined)
    yield* Deferred.await(finish)
    written = true
    return { rev: 2 }
  }) } } as unknown as WriteDoor))
  const press = yield* Effect.forkChild(Effect.flip(policy.set("test-counter", false, () => Effect.succeed(false))))
  yield* Deferred.await(entered)
  yield* withdraw
  yield* Deferred.succeed(finish, undefined)
  const failure = yield* Fiber.join(press)
  expect(written).toBe(true)
  expect(failure.message).toBe("The configuration reader withdrew before the change settled. The file retains the write.")
})))


test("on yes activates a row declared disabled by the build", () => bench(({ plugins }) => Effect.gen(function*() {
  expect(ROWS.find(row => row.id === "test-counter")?.disabled).toBe(true)
  const row = plugins.composed().find(row => row.name === "test-counter")
  expect(row).toBeDefined()
})))


test("configure refuses bad values before the write and waits for the accepted revision", () => bench(({ plugins, policy, publish }) => Effect.gen(function*() {
  const writes: unknown[] = []
  yield* provide(plugins.host, WriteDoor, () => ({ gate: { run: (request: unknown) => Effect.sync(() => { writes.push(request); return { rev: 2 } }) } } as unknown as WriteDoor))
  const bad = yield* Effect.flip(policy.configure("git", "commit", "occasionally"))
  expect(bad.message).toContain("manual")
  expect(writes).toEqual([])
  let finished = false
  const press = yield* Effect.forkChild(Effect.tap(policy.configure("git", "commit", "auto"), () => Effect.sync(() => { finished = true })))
  yield* until(() => writes.length === 1)
  expect(finished).toBe(false)
  expect(writes[0]).toEqual({ op: "add", file: "_olai/Settings.olai", title: "git", props: { commit: "auto" } })
  yield* publish(publication(2))
  expect(yield* Fiber.join(press)).toBe(true)
  expect(finished).toBe(true)
})))

test("configure has no session fallback and preserves broken files", () => bench(({ plugins, policy, publish, withdraw }) => Effect.gen(function*() {
  let writes = 0
  yield* provide(plugins.host, WriteDoor, () => ({ gate: { run: () => Effect.sync(() => { writes++; return { rev: 3 } }) } } as unknown as WriteDoor))
  yield* publish({ ...publication(2), broken: "torn" })
  yield* until(() => policy.current()?.revision === 2)
  expect((yield* Effect.flip(policy.configure("git", "commit", "auto"))).message).toBe("Repair _olai/Settings.olai before changing settings")
  yield* withdraw
  expect((yield* Effect.flip(policy.configure("git", "commit", "auto"))).message).toBe("Settings can be edited when the configuration reader is running")
  expect(writes).toBe(0)
})))

/**
 * A ROW FILED UNDER THE WORD ITS PLUGIN HAD is the same row, so changing a
 * setting writes a property onto it and creates no second row.
 */
test("configure edits the row a person filed under the word the plugin had", () => bench(({ plugins, policy, publish }) => Effect.gen(function*() {
  const writes: unknown[] = []
  yield* provide(plugins.host, WriteDoor, () => ({ gate: { run: (request: unknown) => Effect.sync(() => { writes.push(request); return { rev: 2 } }) } } as unknown as WriteDoor))
  const file = "_olai/Settings.olai"
  const nodes = readingOf(setOf({ [file]: JSON.stringify({ id: "old-now", title: "dashboard", ord: "a0", custom: { on: "no" } }) }))
    .derived.nodes.filter(isRegular)
  yield* publish({
    revision: 2,
    file,
    nodes,
    rows: new Map([["now", { on: false, config: {}, values: [], node: { id: "old-now", file } }]]),
  })
  yield* until(() => policy.current()?.revision === 2)
  const press = yield* Effect.forkChild(policy.configure("now", "every", "2h"))
  yield* until(() => writes.length === 1)
  yield* publish(publication(3))
  expect(yield* Fiber.join(press)).toBe(true)
  expect(writes[0]).toEqual({ op: "prop", id: "old-now", key: "every", value: "2h" })
})))

test("policy edits create missing namespaces and section children atomically, and default deletes the leaf", async () => {
  const { policyEdit, decodePolicy } = await import("@olai/plugin-api/configuration")
  const { readingOf, setOf } = await import("@olai/format/testlib")
  const { isRegular } = await import("@olai/format")
  const schema = Schema.Struct({ mode: Schema.String.pipe(Schema.withDecodingDefaultKey(Effect.succeed("quiet"))),
    watch: Schema.Struct({ delay: Schema.String.pipe(Schema.withDecodingDefaultKey(Effect.succeed("60s"))) }).pipe(Schema.withDecodingDefaultKey(Effect.succeed({ delay: "60s" }))) })
  expect(policyEdit(schema, [], undefined, undefined, "example", "watch.delay", "90s")).toEqual({ op: "create", file: "_olai/Settings.olai", seed: { title: "example", children: [{ title: "watch", props: { delay: "90s" } }] } })
  const node = { id: "e", title: "example", ord: "a0", custom: { mode: "loud" } }
  const child = { id: "w", title: "watch", ord: "a0", parent: "e", custom: { delay: "90s" } }
  const located = (rows: unknown[]) => readingOf(setOf({ "_olai/Settings.olai": rows.map(one => JSON.stringify(one)).join("\n") })).derived.nodes.filter(isRegular)
  let nodes = located([node])
  expect(policyEdit(schema, nodes, nodes[0], "_olai/Settings.olai", "example", "watch.delay", "90s")).toEqual({ op: "add", parent: "e", title: "watch", props: { delay: "90s" } })
  nodes = located([node, child])
  expect(policyEdit(schema, nodes, nodes[0], "_olai/Settings.olai", "example", "watch.delay", "2m")).toEqual({ op: "prop", id: "w", key: "delay", value: "2m" })
  expect(policyEdit(schema, nodes, nodes[0], "_olai/Settings.olai", "example", "mode", null)).toEqual({ op: "prop", id: "e", key: "mode", value: null })
  nodes = located([{ ...node, custom: {} }, child])
  expect(decodePolicy(schema, nodes, nodes[0], () => {}).values[0]).toMatchObject({ value: "quiet", setBy: "default" })
  expect(() => policyEdit(schema, nodes, nodes[0], "_olai/Settings.olai", "example", "on", "yes")).toThrow("No editable setting")
})
