/**
 * NOW'S CALENDAR LIST, against the fake Google's calendar over a real socket.
 * The calendar starts with three events on 2026-08-12 (one an invitation from
 * `joiner@example.org` that alice has not answered) and one on 2026-08-13.
 */

import { afterEach, expect, test } from "bun:test"
import type { AttentionReading } from "@olai/plugin-api/services"
import { Effect, Scope } from "effect"

import type { FakeEvent } from "../appliance/testlib/fake-calendar.ts"
import { makeHeld } from "../connection.ts"
import { session, type Session, until } from "../google.testlib.ts"
import { nowLists, traceOf } from "../now.ts"
import type { Met } from "../questions.ts"
import { GOOGLE_UNCONNECTED } from "../wire.ts"
import { calendarList, calendarLook, MORE_EVENTS, weekOf } from "./now.ts"

const opened: Session[] = []
afterEach(async () => {
  await Promise.all(opened.splice(0).map((one) => one.stop()))
})

const ZONE = "Europe/Zurich"
const ME = "alice@olai.example.com"

const bench = async () => {
  const one = await session()
  opened.push(one)
  const met: Met = { question: null }
  const look = calendarLook({ google: one.google, held: () => met })
  const raw = (day: string) => look(day, traceOf("Calendar", () => undefined).trace)
  return { one, met, raw, look: (day: string) => Effect.runPromise(raw(day)) }
}

/** An event of alice's own at a local time. */
const event = (id: string, local: string, over: Partial<FakeEvent> = {}): FakeEvent => ({
  id, status: "confirmed", summary: id, organizer: { email: ME, self: true },
  start: { dateTime: `${local}+02:00`, timeZone: ZONE }, end: { dateTime: `${local}+02:00`, timeZone: ZONE }, ...over,
})

test("the week is the asked day at midnight to seven days on, in local time", () => {
  expect(weekOf("2026-08-12")).toEqual({ start: "2026-08-12T00:00:00", end: "2026-08-19T00:00:00" })
  expect(weekOf("2026-12-29")).toEqual({ start: "2026-12-29T00:00:00", end: "2027-01-05T00:00:00" })
})

test("a day that is no day asks Google nothing", async () => {
  const b = await bench()
  for (const day of ["2026-13-45", "2026-02-30", "someday"]) expect(await b.look(day)).toEqual({ items: [] })
  expect(b.one.fake.calls()).toEqual({})
})

test("the week's question, once dismissed or carried, is left by the next look and leaves no record", async () => {
  const b = await bench()
  b.one.fake.calendar.askOnEveryList()
  const first = await Effect.runPromise(Effect.flip(b.raw("2026-08-12")))
  const dismissed = first.question!
  expect(b.one.google.fate(dismissed)).toBe("waiting")
  await Effect.runPromise(b.one.google.dismiss(dismissed))
  expect(b.one.google.fate(dismissed)).toBe("dismissed")
  const second = await Effect.runPromise(Effect.flip(b.raw("2026-08-12")))
  const carried = second.question!
  expect(carried).not.toBe(dismissed)
  expect(b.one.google.fate(dismissed)).toBe("gone")
  await Effect.runPromise(b.one.google.answer(carried, "ALLOW_TOOL_ALWAYS"))
  expect((await b.look("2026-08-12")).items.length).toBeGreaterThan(0)
  expect(b.met.question).toBeNull()
  expect(b.one.google.fate(carried)).toBe("gone")
  expect(b.one.google.current()).toEqual([])
})

test("the week's question answered: Calendar looks again at once, and lists the week", async () => {
  const one = await session()
  opened.push(one)
  one.fake.calendar.askOnEveryList()
  let changes = 0
  const read: Array<(day: string) => Effect.Effect<AttentionReading>> = []
  const held = makeHeld()
  const lists = await Effect.runPromise(nowLists({
    attention: { register: (source) => Effect.sync(() => {
      read.push(source.read)
      return { changed: Effect.sync(() => { changes++ }) }
    }) },
    clock: { now: () => "2026-08-12T09:00:00Z" },
    pollMs: 120_000,
    held,
    account: () => ({ ...GOOGLE_UNCONNECTED, status: "connected", address: ME }),
    warn: () => undefined,
    info: () => undefined,
    lists: [calendarList({ google: one.google, held })],
  }).pipe(Scope.provide(one.scope)))
  one.onReady((asks) => { Effect.runFork(lists.ready(asks)) })
  Effect.runSync(read[0]!("2026-08-12"))
  await Effect.runPromise(until(() => changes === 1))
  await Effect.runPromise(one.google.answer(one.google.current()[0]!.id, "ALLOW_TOOL_ALWAYS"))
  await Effect.runPromise(until(() => changes === 2))
  expect(Effect.runSync(read[0]!("2026-08-12")).items.map((item) => item.id)).toEqual(["measure-kitchen", "cabinets-delivery", "joiner-visit", "worktop-quote"])
  expect(one.readied).toEqual(["google_now_calendar"])
  expect(one.fake.calls()).toEqual({ list_events: 2 })
})

test("the asked day and the six after, in time order, and nothing either side", async () => {
  const b = await bench()
  b.one.fake.calendar.add(event("before", "2026-08-11T23:30:00"))
  b.one.fake.calendar.add(event("early", "2026-08-12T07:00:00"))
  b.one.fake.calendar.add(event("last-day", "2026-08-18T23:00:00"))
  b.one.fake.calendar.add(event("after", "2026-08-19T00:00:00"))
  const reading = await b.look("2026-08-12")
  expect(reading.items.map((one) => one.id)).toEqual(["early", "measure-kitchen", "cabinets-delivery", "joiner-visit", "worktop-quote", "last-day"])
  expect(reading.items[1]!.at).toBe("2026-08-12T09:00:00+02:00")
  expect(reading.rest).toBeUndefined()
  expect(b.one.fake.calls()).toEqual({ list_events: 1 })
})

test("a read for another day asks Google for that day", async () => {
  const b = await bench()
  const reading = await b.look("2026-08-13")
  expect(reading.items.map((one) => one.id)).toEqual(["worktop-quote"])
  const asked = b.one.fake.requests().filter((one) => one.body.includes("list_events")).map((one) => JSON.parse(one.body).params.arguments)
  expect(asked).toEqual([{ startTime: "2026-08-13T00:00:00", endTime: "2026-08-20T00:00:00", orderBy: "startTime", pageSize: 50 }])
})

test("an all-day event carries a bare day", async () => {
  const b = await bench()
  b.one.fake.calendar.add(event("tiling", "2026-08-14T00:00:00", { start: { date: "2026-08-14", timeZone: ZONE }, end: { date: "2026-08-15", timeZone: ZONE } }))
  const reading = await b.look("2026-08-12")
  expect(reading.items.find((one) => one.id === "tiling")?.at).toBe("2026-08-14")
})

test("an unanswered invitation is marked and names who invited; an answered one and one's own are not", async () => {
  const b = await bench()
  b.one.fake.calendar.add(event("tile-showroom", "2026-08-14T10:00:00", {
    location: "showroom", organizer: { email: "tiler@example.org", displayName: "Tiler" },
    attendees: [{ email: "tiler@example.org", organizer: true, responseStatus: "accepted" }, { email: ME, self: true, responseStatus: "accepted" }],
  }))
  const reading = await b.look("2026-08-12")
  const line = (id: string) => reading.items.find((one) => one.id === id)
  expect(line("joiner-visit")).toMatchObject({ detail: "invitation from joiner@example.org", tone: "notice" })
  expect(line("cabinets-delivery")).toMatchObject({ detail: "house" })
  expect(line("cabinets-delivery")?.tone).toBeUndefined()
  expect(line("tile-showroom")).toMatchObject({ detail: "showroom" })
  expect(line("tile-showroom")?.tone).toBeUndefined()
})

test("each line's body holds its organizer, guests, place and description", async () => {
  const b = await bench()
  const reading = await b.look("2026-08-12")
  const line = (id: string) => reading.items.find((one) => one.id === id)
  expect(line("measure-kitchen")?.body).toBe(`Organizer: ${ME}.\nPlace: house.\nWidths for cabinets.md.`)
  expect(line("joiner-visit")?.body).toBe(`Organizer: joiner@example.org.\nGuests: joiner@example.org (accepted), ${ME} (needsAction).\nPlace: house.`)
})

test("a line opens the event's own page where Google names one, and past fifty events the last line says more", async () => {
  const b = await bench()
  b.one.fake.calendar.add(event("linked", "2026-08-14T10:00:00", { htmlLink: "https://calendar.google.com/calendar/event?eid=linked" }))
  for (let n = 0; n < 50; n++) b.one.fake.calendar.add(event(`busy-${n}`, `2026-08-15T${String(8 + Math.floor(n / 6)).padStart(2, "0")}:${String((n % 6) * 10).padStart(2, "0")}:00`))
  const reading = await b.look("2026-08-12")
  expect(reading.items).toHaveLength(50)
  expect(reading.items.find((one) => one.id === "linked")?.href).toBe("https://calendar.google.com/calendar/event?eid=linked")
  expect(reading.items.find((one) => one.id === "measure-kitchen")?.href).toBeUndefined()
  expect(reading.rest).toBe(MORE_EVENTS)
})
