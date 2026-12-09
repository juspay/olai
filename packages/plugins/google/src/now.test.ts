/**
 * GOOGLE'S LISTS ON NOW: EACH READ IS A LOOK — over a list whose look the test
 * controls, a door standing in for core's `Attention`, and a clock the test
 * moves. The last tests mount the lists behind core's own door, over the fake
 * Google, to show that the door's gate is what cuts a look and its request.
 */

import { afterEach, expect, test } from "bun:test"
import { openTestPlugins as openPlugins } from "@olai/plugin-api/testlib"
import { Attention, type AttentionEntry, type AttentionReading, type AttentionSource, definePlugin, mountPlugin } from "@olai/plugin-api/services"
import { stampOf } from "@olai/format"
import { Deferred, Effect, Exit, Fiber, Scope } from "effect"

import { makeHeld } from "./connection.ts"
import { holding, session, type Session, until } from "./google.testlib.ts"
import { mailList } from "./mail/now.ts"
import { MODIFY } from "./mail/tools.ts"
import { type NowList, nowLists, UNREAD, unreadLine } from "./now.ts"
import { Refused, SAID } from "./calls.ts"
import { type Account, GOOGLE_UNCONNECTED } from "./wire.ts"

const DAY = "2026-08-12"
const opened: Session[] = []
const scopes: Scope.Closeable[] = []
afterEach(async () => {
  await Promise.all(scopes.splice(0).map((scope) => Effect.runPromise(Scope.close(scope, Exit.void))))
  await Promise.all(opened.splice(0).map((one) => one.stop()))
})

const CONNECTED: Account = { ...GOOGLE_UNCONNECTED, status: "connected", address: "alice@olai.example.com" }

/** One activation's lists over `look`: what each list hands the door, how many
 *  times it said `changed`, the warnings, the log, and the clock. */
const bench = async (look: NowList["look"], over: { readonly account?: () => Account } = {}) => {
  let at = Date.parse("2026-08-12T09:00:00Z")
  const sources: AttentionSource[] = []
  const warned: string[] = []
  const logged: string[] = []
  let changes = 0
  const held = makeHeld()
  const scope = Effect.runSync(Scope.make())
  scopes.push(scope)
  const lists = await Effect.runPromise(nowLists({
    attention: { register: (source) => Effect.sync(() => {
      sources.push(source)
      return { changed: Effect.sync(() => { changes++ }) }
    }) },
    clock: { now: () => new Date(at).toISOString() },
    held,
    account: over.account ?? (() => CONNECTED),
    warn: (line) => { warned.push(line) },
    info: (line) => { logged.push(line) },
    lists: [{ list: "mail", said: "Mail", order: 30, href: "https://mail.google.com/", tools: ["mail_search"], look }],
  }).pipe(Scope.provide(scope)))
  return {
    lists,
    held,
    warned,
    logged,
    read: (day = DAY) => sources[0]!.read(day),
    look: (day = DAY) => Effect.runPromise(sources[0]!.read(day)),
    source: () => sources[0]!,
    changes: () => changes,
    at: () => new Date(at).toISOString(),
    pass: (ms: number) => { at += ms },
  }
}

/** A look the test counts, answering `reading()` each time. */
const counted = (reading: () => AttentionReading) => {
  let looks = 0
  const look: NowList["look"] = () => Effect.sync(() => { looks++; return reading() })
  return { look, looks: () => looks }
}

const ONE: AttentionReading = { items: [{ id: "a", label: "worktop quote" }] }
const OFFLINE = new Refused("Google could not be reached: offline")

test("the list is handed in under its own name, heading, order, the address of the whole list and its read tools", async () => {
  const b = await bench(counted(() => ONE).look)
  expect(b.source()).toMatchObject({ list: "mail", said: "Mail", order: 30, href: "https://mail.google.com/", tools: ["mail_search"] })
})

test("each read is one look, at any clock time, and answers what Google said then", async () => {
  let reading = ONE
  const c = counted(() => reading)
  const b = await bench(c.look)
  expect(await b.look()).toEqual(ONE)
  expect(await b.look()).toEqual(ONE)
  reading = { items: [{ id: "b", label: "kitchen plans" }] }
  b.pass(1)
  expect(await b.look()).toEqual(reading)
  expect(c.looks()).toBe(3)
  // Reading says nothing changed: the reader asked, and was answered.
  expect(b.changes()).toBe(0)
})

test("two reads at once go one after the other", async () => {
  let looks = 0
  let running = 0
  let most = 0
  const gates = [Deferred.makeUnsafe<void>(), Deferred.makeUnsafe<void>()]
  const b = await bench(() => Effect.gen(function*() {
    const mine = gates[looks]!
    looks++
    running++
    most = Math.max(most, running)
    yield* Deferred.await(mine)
    running--
    return ONE
  }))
  const both = Effect.runPromise(Effect.all([b.read(), b.read()], { concurrency: "unbounded" }))
  await Effect.runPromise(until(() => looks === 1))
  expect(looks).toBe(1)
  Deferred.doneUnsafe(gates[0]!, Effect.void)
  await Effect.runPromise(until(() => looks === 2))
  Deferred.doneUnsafe(gates[1]!, Effect.void)
  expect(await both).toEqual([ONE, ONE])
  expect(most).toBe(1)
})

test("a refusal with earlier lines for the day answers the notice with their time, then those lines, from the good look's time; with none, or for another day, the notice alone", async () => {
  let refuse = true
  const b = await bench((day) => refuse ? Effect.fail(OFFLINE) : Effect.succeed({ items: [{ id: day, label: `mail of ${day}` }] }))
  expect(await b.look()).toEqual({ items: [unreadLine("Mail", "wait")] })
  expect(unreadLine("Mail", "wait").label).toBe("olai could not read your mail just now, and tries again by itself.")
  refuse = false
  const earlier = await b.look()
  const readAt = b.at()
  b.pass(5 * 60_000)
  refuse = true
  const answered = await b.look()
  // When the lines are from is data too, not only words in the notice.
  expect(answered).toEqual({ items: [unreadLine("Mail", "wait", readAt), ...earlier.items], from: readAt })
  expect(answered.items[0]!.label).toBe(`olai could not read your mail just now, and tries again by itself. What is listed is from ${stampOf(new Date(readAt)).slice(11, 16)}.`)
  expect(await b.look("2026-08-13")).toEqual({ items: [unreadLine("Mail", "wait")] })
})

test("a refusal's line names the person's mend, never an agent's instruction", async () => {
  const lineFor = async (refused: Refused, account: Account = CONNECTED) => {
    const b = await bench(() => Effect.fail(refused), { account: () => account })
    return (await b.look()).items[0]!.label
  }
  expect(await lineFor(new Refused(SAID.expired))).toBe(UNREAD.reconnect("mail"))
  expect(await lineFor(new Refused("Google stopped accepting olai's sign-in."), { ...CONNECTED, status: "fault", retrying: false })).toBe(UNREAD.reconnect("mail"))
  for (const said of Object.values(UNREAD).map((one) => one("mail"))) {
    expect(said).not.toContain("end your turn")
    expect(said).not.toContain("same call")
  }
})

test("a look that dies is warned of once, answers as wait, and the next read looks", async () => {
  let dies = true
  let looks = 0
  const b = await bench(() => Effect.suspend(() => {
    looks++
    return dies ? Effect.die(new RangeError("Invalid Date")) : Effect.succeed(ONE)
  }))
  expect(await b.look()).toEqual({ items: [unreadLine("Mail", "wait")] })
  expect(await b.look()).toEqual({ items: [unreadLine("Mail", "wait")] })
  expect(b.warned).toHaveLength(1)
  expect(b.warned[0]).toContain("RangeError: Invalid Date")
  dies = false
  expect(await b.look()).toEqual(ONE)
  expect(looks).toBe(3)
  // Warned again once a look ended without dying.
  dies = true
  await b.look()
  expect(b.warned).toHaveLength(2)
})

test("a look that throws as it is called is warned of once, and the next read looks", async () => {
  let throws = true
  const b = await bench(() => {
    if (throws) throw new RangeError("Invalid time value")
    return Effect.succeed(ONE)
  })
  expect(await b.look()).toEqual({ items: [unreadLine("Mail", "wait")] })
  await b.look()
  throws = false
  expect(await b.look()).toEqual(ONE)
  expect(b.warned).toHaveLength(1)
  expect(b.warned[0]).toContain("RangeError: Invalid time value")
})

test("with no account, a read holds nothing and looks at nothing", async () => {
  const c = counted(() => ONE)
  const b = await bench(c.look, { account: () => GOOGLE_UNCONNECTED })
  expect(await b.look()).toEqual({ items: [] })
  expect(c.looks()).toBe(0)
})

test("a connection forgotten during a look: that read answers nothing, the list says changed, and the next read holds only the new lines", async () => {
  let reading = ONE
  const gate = Deferred.makeUnsafe<void>()
  let first = true
  const b = await bench(() => Effect.suspend(() => {
    const answer = reading
    if (!first) return Effect.succeed(answer)
    first = false
    return Effect.as(Deferred.await(gate), answer)
  }))
  const during = Effect.runPromise(b.read())
  await Effect.runPromise(until(() => !first))
  b.held.forget()
  await Effect.runPromise(b.lists.changed)
  expect(b.changes()).toBe(1)
  Deferred.doneUnsafe(gate, Effect.void)
  expect(await during).toEqual({ items: [] })
  reading = { items: [{ id: "b", label: "kitchen plans" }] }
  // The old connection's lines are no earlier reading of the new one.
  expect(await b.look()).toEqual(reading)
})

test("every look leaves one line, a cut one too", async () => {
  let refuse = false
  const b = await bench(() => refuse ? Effect.fail(OFFLINE) : Effect.succeed(ONE))
  await b.look()
  refuse = true
  await b.look()
  expect(b.logged).toHaveLength(2)
  expect(b.logged[0]!.startsWith("google: Now's Mail look read in ")).toBe(true)
  expect(b.logged[1]!.startsWith("google: Now's Mail look refused ")).toBe(true)
  const started = Deferred.makeUnsafe<void>()
  const never = await bench(() => Effect.andThen(Deferred.succeed(started, undefined), Effect.never))
  const waiting = Effect.runFork(never.read())
  await Effect.runPromise(Deferred.await(started))
  await Effect.runPromise(Fiber.interrupt(waiting))
  expect(never.logged).toHaveLength(1)
  expect(never.logged[0]!.startsWith("google: Now's Mail look cut in ")).toBe(true)
})

test("naming one list says that list changed, and only it, and starts no look by itself", async () => {
  const said: string[] = []
  let looks = 0
  const scope = Effect.runSync(Scope.make())
  scopes.push(scope)
  const listOf = (list: string, heading: string): NowList => ({
    list, said: heading, order: 30, href: "https://mail.google.com/", tools: [],
    look: () => Effect.sync(() => { looks++; return ONE }),
  })
  const lists = await Effect.runPromise(nowLists({
    attention: { register: (source) => Effect.sync(() => ({ changed: Effect.sync(() => { said.push(source.list ?? "") }) })) },
    clock: { now: () => "2026-08-12T09:00:00Z" },
    held: makeHeld(),
    account: () => CONNECTED,
    warn: () => undefined,
    info: () => undefined,
    lists: [listOf("mail", "Mail"), listOf("calendar", "Calendar")],
  }).pipe(Scope.provide(scope)))
  await Effect.runPromise(lists.changedList("mail"))
  expect(said).toEqual(["mail"])
  await Effect.runPromise(lists.changedList("drive"))
  expect(said).toEqual(["mail"])
  expect(looks).toBe(0)
})

/** THE LISTS BEHIND CORE'S OWN DOOR: a `google` plugin registering Mail over a
 *  fake Google whose inbox search the test holds, and a reader. */
const behindTheDoor = (body: (parts: {
  readonly entry: () => AttentionEntry
  readonly held: () => number
  readonly aborted: ReadonlyArray<number>
  readonly stop: Effect.Effect<void>
}) => Effect.Effect<void, never, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const h = holding((request) => request.body.includes("search_threads"))
    const one = yield* Effect.promise(() => session({ scopes: [MODIFY], post: () => h.post }))
    opened.push(one)
    const plugins = yield* openPlugins({ vars: {}, now: () => "2026-08-12T09:00:00Z", served: "/tmp/x" })
    let reader: { readonly current: () => ReadonlyArray<AttentionEntry> } | undefined
    yield* mountPlugin(plugins.host, definePlugin({ name: "dashboard", needs: [Attention], apply: Effect.gen(function*() { reader = yield* Attention }) }))
    const google = yield* mountPlugin(plugins.host, definePlugin({
      name: "google", needs: [Attention], apply: Effect.gen(function*() {
        const held = makeHeld()
        yield* nowLists({
          attention: yield* Attention,
          clock: { now: () => "2026-08-12T09:00:00Z" },
          held,
          account: () => CONNECTED,
          warn: () => undefined,
          info: () => undefined,
          lists: [mailList({ google: one.google, held, address: () => CONNECTED.address ?? undefined, warn: () => undefined })],
        })
      }),
    }))
    yield* body({
      entry: () => reader!.current().find((one) => one.key === "google.mail")!,
      held: h.held,
      aborted: h.aborted,
      stop: google.dispose,
    })
  })))

test("the activation stopping ends a look and cuts its request, and the read answers nothing", () =>
  behindTheDoor(({ entry, held, aborted, stop }) => Effect.gen(function*() {
    const reading = yield* Effect.forkChild(entry().read(DAY))
    yield* until(() => held() === 1)
    yield* stop
    expect(aborted).toEqual([1])
    expect(yield* Fiber.join(reading)).toEqual({ items: [] })
  })))

test("a reader interrupted while it waits cuts the look and its request", () =>
  behindTheDoor(({ entry, held, aborted }) => Effect.gen(function*() {
    const reading = yield* Effect.forkChild(entry().read(DAY))
    yield* until(() => held() === 1)
    yield* Fiber.interrupt(reading)
    yield* until(() => aborted.length === 1)
    expect(aborted).toEqual([1])
  })))
