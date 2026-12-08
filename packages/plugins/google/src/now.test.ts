/**
 * GOOGLE'S LISTS ON NOW, THE HOLDING AND THE REFRESH — over a list whose look
 * the test controls, a door standing in for core's `Attention`, and a clock
 * the test moves. The last test is over the fake Google, to show that a stop
 * cuts the request a refresh is waiting on.
 */

import { afterEach, expect, test } from "bun:test"
import type { AttentionReading, AttentionSource } from "@olai/plugin-api/services"
import { Deferred, Effect, Exit, Scope } from "effect"

import { makeHeld } from "./connection.ts"
import { holding, session, type Session, until } from "./google.testlib.ts"
import { mailHeld, mailLook } from "./mail/now.ts"
import { MODIFY } from "./mail/tools.ts"
import { type NowList, nowLists, UNREAD, unreadLine } from "./now.ts"
import { Refused, SAID } from "./questions.ts"
import { type Account, GOOGLE_UNCONNECTED } from "./wire.ts"

const POLL = 120_000
const DAY = "2026-08-12"
const opened: Session[] = []
const scopes: Scope.Closeable[] = []
afterEach(async () => {
  await Promise.all(scopes.splice(0).map((scope) => Effect.runPromise(Scope.close(scope, Exit.void))))
  await Promise.all(opened.splice(0).map((one) => one.stop()))
})

const CONNECTED: Account = { ...GOOGLE_UNCONNECTED, status: "connected", address: "alice@olai.example.com" }

/** One activation's lists over `look`: what each list hands the door, how many
 *  times it said `changed`, the warnings, and the clock. */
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
    pollMs: POLL,
    held,
    account: over.account ?? (() => CONNECTED),
    warn: (line) => { warned.push(line) },
    info: (line) => { logged.push(line) },
    lists: [{ list: "mail", said: "Mail", order: 30, href: "https://mail.google.com/", asks: "google_now_mail", look }],
  }).pipe(Scope.provide(scope)))
  return {
    lists,
    held,
    scope,
    warned,
    logged,
    read: (day = DAY) => Effect.runSync(sources[0]!.read(day)),
    source: () => sources[0]!,
    changes: () => changes,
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

test("the list is handed in under its own name, heading, order and the address of the whole list", async () => {
  const b = await bench(counted(() => ONE).look)
  expect(b.source()).toMatchObject({ list: "mail", said: "Mail", order: 30, href: "https://mail.google.com/" })
})

test("a read answers what is held at once; one younger than poll calls nothing", async () => {
  const c = counted(() => ONE)
  const b = await bench(c.look)
  expect(b.read()).toEqual({ items: [] })
  await Effect.runPromise(until(() => b.changes() === 1))
  expect(b.read()).toEqual(ONE)
  b.pass(POLL - 1)
  expect(b.read()).toEqual(ONE)
  await Effect.runPromise(until(() => true))
  expect(c.looks()).toBe(1)
})

test("an older reading starts exactly one refresh, however many reads arrive before and during it", async () => {
  let looks = 0
  let gate = Effect.runSync(Deferred.make<void>())
  const b = await bench(() => Effect.andThen(Effect.sync(() => { looks++ }), Effect.as(Deferred.await(gate), ONE)))
  b.read()
  await Effect.runPromise(until(() => looks === 1))
  Effect.runSync(Deferred.succeed(gate, undefined))
  await Effect.runPromise(until(() => b.changes() === 1))
  gate = Effect.runSync(Deferred.make<void>())
  b.pass(POLL)
  for (let n = 0; n < 10; n++) b.read()
  await Effect.runPromise(until(() => looks === 2))
  for (let n = 0; n < 10; n++) b.read()
  Effect.runSync(Deferred.succeed(gate, undefined))
  for (let n = 0; n < 10; n++) await Effect.runPromise(until(() => true))
  expect(looks).toBe(2)
})

test("a read for another day refreshes for that day, inside poll", async () => {
  const days: string[] = []
  const b = await bench((day) => Effect.sync(() => { days.push(day); return { items: [{ id: day, label: day }] } }))
  b.read(DAY)
  await Effect.runPromise(until(() => b.changes() === 1))
  b.read("2026-08-13")
  await Effect.runPromise(until(() => b.changes() === 2))
  expect(days).toEqual([DAY, "2026-08-13"])
  expect(b.read("2026-08-13")).toEqual({ items: [{ id: "2026-08-13", label: "2026-08-13" }] })
})

test("changed is said only when a reading moved", async () => {
  let reading = ONE
  const c = counted(() => reading)
  const b = await bench(c.look)
  b.read()
  await Effect.runPromise(until(() => c.looks() === 1 && b.changes() === 1))
  b.pass(POLL)
  b.read()
  await Effect.runPromise(until(() => c.looks() === 2))
  b.pass(POLL)
  reading = { items: [{ id: "b", label: "kitchen plans" }] }
  b.read()
  await Effect.runPromise(until(() => b.changes() === 2))
  expect(c.looks()).toBe(3)
})

test("a refusal keeps the last reading; with none, the list is one notice line saying what to do, for the person", async () => {
  let refuse = true
  let looks = 0
  const b = await bench(() => Effect.suspend(() => {
    looks++
    return refuse ? Effect.fail(new Refused("Google could not be reached: offline")) : Effect.succeed(ONE)
  }))
  b.read()
  await Effect.runPromise(until(() => b.changes() === 1))
  expect(b.read()).toEqual({ items: [unreadLine("Mail", "wait")] })
  expect(unreadLine("Mail", "wait").label).toBe("olai could not read your mail just now, and tries again by itself.")
  b.pass(POLL)
  refuse = false
  b.read()
  await Effect.runPromise(until(() => b.changes() === 2))
  expect(b.read()).toEqual(ONE)
  b.pass(POLL)
  refuse = true
  b.read()
  await Effect.runPromise(until(() => looks === 3))
  for (let n = 0; n < 10; n++) await Effect.runPromise(until(() => true))
  expect(b.read()).toEqual(ONE)
  expect(b.changes()).toBe(2)
})

test("a refusal's line names the person's mend, never an agent's instruction", async () => {
  const lineFor = async (refused: Refused, account: Account = CONNECTED) => {
    const b = await bench(() => Effect.fail(refused), { account: () => account })
    b.read()
    await Effect.runPromise(until(() => b.changes() === 1))
    return b.read().items[0]!.label
  }
  expect(await lineFor(new Refused(SAID.asked, "all", "q-1"))).toBe(UNREAD.answer("mail"))
  expect(await lineFor(new Refused(SAID.expired))).toBe(UNREAD.reconnect("mail"))
  expect(await lineFor(new Refused("Google stopped accepting olai's sign-in."), { ...CONNECTED, status: "fault", retrying: false })).toBe(UNREAD.reconnect("mail"))
  for (const said of Object.values(UNREAD).map((one) => one("mail"))) {
    expect(said).not.toContain("end your turn")
    expect(said).not.toContain("same call")
  }
})

test("once the account heals, the list looks again at once, whatever poll says", async () => {
  let refuse = true
  let looks = 0
  const b = await bench(() => Effect.suspend(() => {
    looks++
    return refuse ? Effect.fail(new Refused("Google could not be reached: offline")) : Effect.succeed(ONE)
  }))
  b.read()
  await Effect.runPromise(until(() => b.changes() === 1))
  refuse = false
  await Effect.runPromise(b.lists.changed)
  b.read()
  await Effect.runPromise(until(() => b.changes() === 3))
  expect(b.read()).toEqual(ONE)
  expect(looks).toBe(2)
})

test("a look that dies is warned of once, and the next look still runs", async () => {
  let dies = true
  let looks = 0
  const b = await bench(() => Effect.suspend(() => {
    looks++
    return dies ? Effect.die(new RangeError("Invalid Date")) : Effect.succeed(ONE)
  }))
  b.read()
  await Effect.runPromise(until(() => looks === 1))
  b.pass(POLL)
  b.read()
  await Effect.runPromise(until(() => looks === 2))
  dies = false
  b.pass(POLL)
  b.read()
  await Effect.runPromise(until(() => b.changes() === 1))
  expect(b.read()).toEqual(ONE)
  expect(b.warned).toHaveLength(1)
  expect(b.warned[0]).toContain("RangeError: Invalid Date")
})

test("a look that throws as it is called is warned of once, and the next look still runs", async () => {
  let throws = true
  let looks = 0
  const b = await bench(() => {
    looks++
    if (throws) throw new RangeError("Invalid time value")
    return Effect.succeed(ONE)
  })
  b.read()
  await Effect.runPromise(until(() => looks === 1))
  b.pass(POLL)
  b.read()
  await Effect.runPromise(until(() => looks === 2))
  throws = false
  b.pass(POLL)
  b.read()
  await Effect.runPromise(until(() => b.changes() === 1))
  expect(b.read()).toEqual(ONE)
  expect(b.warned).toHaveLength(1)
  expect(b.warned[0]).toContain("RangeError: Invalid time value")
})

test("a question answered looks again at once, inside poll and with no read, and only for the list that asked", async () => {
  const c = counted(() => ONE)
  const b = await bench(c.look)
  b.read()
  await Effect.runPromise(until(() => c.looks() === 1))
  await Effect.runPromise(b.lists.ready("google_now_calendar"))
  for (let n = 0; n < 10; n++) await Effect.runPromise(until(() => true))
  expect(c.looks()).toBe(1)
  await Effect.runPromise(b.lists.ready("google_now_mail"))
  await Effect.runPromise(until(() => c.looks() === 2))
  for (let n = 0; n < 10; n++) await Effect.runPromise(until(() => true))
  expect(c.looks()).toBe(2)
  // The reading did not move, so no change is said for it.
  expect(b.changes()).toBe(1)
})

test("answers that arrive while a look runs give one more look after it, not one each", async () => {
  let looks = 0
  const gate = Effect.runSync(Deferred.make<void>())
  const b = await bench(() => Effect.andThen(Effect.sync(() => { looks++ }), Effect.suspend(() => Effect.as(looks === 1 ? Deferred.await(gate) : Effect.void, ONE))))
  b.read()
  await Effect.runPromise(until(() => looks === 1))
  await Effect.runPromise(b.lists.ready("google_now_mail"))
  await Effect.runPromise(b.lists.ready("google_now_mail"))
  Effect.runSync(Deferred.succeed(gate, undefined))
  await Effect.runPromise(until(() => looks === 2))
  for (let n = 0; n < 10; n++) await Effect.runPromise(until(() => true))
  expect(looks).toBe(2)
})

test("a read answers while Google never does", async () => {
  let looks = 0
  const b = await bench(() => Effect.andThen(Effect.sync(() => { looks++ }), Effect.never))
  expect(b.read()).toEqual({ items: [] })
  await Effect.runPromise(until(() => looks === 1))
  b.pass(POLL)
  expect(b.read()).toEqual({ items: [] })
  expect(b.read()).toEqual({ items: [] })
})

test("with no account, a read holds nothing and wakes nothing", async () => {
  const c = counted(() => ONE)
  const b = await bench(c.look, { account: () => GOOGLE_UNCONNECTED })
  expect(b.read()).toEqual({ items: [] })
  for (let n = 0; n < 10; n++) await Effect.runPromise(until(() => true))
  expect(c.looks()).toBe(0)
})

test("a forgotten connection reads nothing of the old one, says changed and looks again", async () => {
  let reading = ONE
  const c = counted(() => reading)
  const b = await bench(c.look)
  b.read()
  await Effect.runPromise(until(() => b.changes() === 1))
  b.held.forget()
  reading = { items: [{ id: "b", label: "kitchen plans" }] }
  expect(b.read()).toEqual({ items: [] })
  await Effect.runPromise(b.lists.changed)
  await Effect.runPromise(until(() => c.looks() === 2 && b.changes() === 3))
  expect(b.read()).toEqual(reading)
})

test("closing the activation's scope ends a refresh in flight, cutting its request", async () => {
  const h = holding((request) => request.body.includes("search_threads"))
  const one = await session({ scopes: [MODIFY], post: () => h.post })
  opened.push(one)
  const held = mailHeld()
  const b = await bench(mailLook({ google: one.google, held: () => held, address: () => undefined, warn: () => undefined }))
  b.read()
  await Effect.runPromise(until(() => h.held() === 1))
  await Effect.runPromise(Scope.close(b.scope, Exit.void))
  expect(h.aborted).toEqual([1])
  expect(b.changes()).toBe(0)
})
