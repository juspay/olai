/**
 * CALENDAR'S WRITES, every row of "what is tested about writes": the fake
 * Google's calendar is read back after each call — how many events it holds,
 * what each says — with how many calls of each tool it received.
 */

import { afterEach, expect, test } from "bun:test"
import { Effect, Result } from "effect"

import { storyOf } from "../browser/story.ts"
import { CALENDAR_LIST, reply, refusal, type Session, toolCaller } from "../google.testlib.ts"
import { notGranted, SAID } from "../calls.ts"
import { calendar } from "./index.ts"

const opened: Session[] = []
afterEach(async () => {
  await Promise.all(opened.splice(0).map((one) => one.stop()))
})
const caller = toolCaller([calendar], opened)

const WORKTOP = { title: "order the worktop", start: "2026-08-12T10:00:00", end: "2026-08-12T10:30:00", place: "house", text: "See cabinets.md." }
const WITH_GUEST = { ...WORKTOP, guests: ["bob@olai.example.com"] }
const added = (one: Session) => one.fake.calendar.events().filter((event) => event.id.startsWith("created-"))

test("an event with no guests is added with no question, holding the fields sent", async () => {
  const { one, call } = await caller()
  const answer = reply(await call("calendar_create", WORKTOP))
  expect(answer["google"]).toBe("calendar_create")
  expect(added(one)).toHaveLength(1)
  expect(added(one)[0]).toMatchObject({
    summary: "order the worktop", location: "house", description: "See cabinets.md.",
    start: { dateTime: "2026-08-12T10:00:00+02:00" }, end: { dateTime: "2026-08-12T10:30:00+02:00" },
  })
})

test("an event with a guest is added at once", async () => {
  const { one, call } = await caller()
  reply(await call("calendar_create", WITH_GUEST))
  expect(added(one)).toHaveLength(1)
  expect(added(one)[0]?.attendees?.map((guest) => guest.email)).toEqual(["alice@olai.example.com", "bob@olai.example.com"])
  expect(one.fake.calls()["create_event"]).toBe(2)
})

test("a repeat line must be printable text with the prefix, 1 to 5 lines", async () => {
  const { one, call } = await caller()
  for (const repeat of [
    ["FREQ=WEEKLY"],
    ["RRULE:FREQ=WEEKLY\nATTENDEE:someone"],
    [],
    ["RRULE:FREQ=WEEKLY", "RRULE:FREQ=WEEKLY", "RRULE:FREQ=WEEKLY", "RRULE:FREQ=WEEKLY", "RRULE:FREQ=WEEKLY", "RRULE:FREQ=WEEKLY"],
  ]) {
    expect(Result.isFailure(await call("calendar_create", { ...WORKTOP, repeat })), JSON.stringify(repeat)).toBe(true)
  }
  expect(one.fake.calls()).toEqual({})
})

test("a new event keeps its repeat and carries a video link", async () => {
  const { one, call } = await caller()
  const answer = reply(await call("calendar_create", { ...WORKTOP, meet: true, repeat: ["RRULE:FREQ=WEEKLY;COUNT=4"] }))
  const event = added(one)[0]
  expect(event?.recurrence).toEqual(["RRULE:FREQ=WEEKLY;COUNT=4"])
  expect(event?.conferenceData?.videoEntryPoint?.uri).toBe("https://meet.google.com/olai-example")
  expect(storyOf(answer)).toEqual({ kind: "calendar_create", text: "added · order the worktop · 2026-08-12 10:00 · repeats · video link" })
})

test("a changed event can gain a video link, and a repeat change is refused by the schema with no call", async () => {
  const { one, call } = await caller()
  reply(await call("calendar_update", { event: "measure-kitchen", meet: true }))
  expect(one.fake.calendar.events().find((event) => event.id === "measure-kitchen")?.conferenceData?.videoEntryPoint?.uri)
    .toBe("https://meet.google.com/olai-example")
  expect(Result.isFailure(await call("calendar_update", { event: "measure-kitchen", repeat: ["RRULE:FREQ=WEEKLY"] }))).toBe(true)
  expect(Result.isFailure(await call("calendar_update", { event: "measure-kitchen", recurrenceData: ["RRULE:FREQ=WEEKLY"] }))).toBe(true)
  expect(one.fake.calls()).toEqual({ update_event: 1 })
})

test("changing a private event asks nothing; the event has the new fields and no others changed", async () => {
  const { one, call } = await caller()
  const before = one.fake.calendar.events().find((event) => event.id === "measure-kitchen")
  reply(await call("calendar_update", { event: "measure-kitchen", title: "measure the kitchen again", start: "2026-08-12T09:30:00" }))
  const after = one.fake.calendar.events().find((event) => event.id === "measure-kitchen")
  expect(after).toEqual({ ...before!, summary: "measure the kitchen again", start: { dateTime: "2026-08-12T09:30:00+02:00", timeZone: "Europe/Zurich" } })
})

test("changing an event that has guests changes it at once", async () => {
  const { one, call } = await caller()
  const change = { event: "cabinets-delivery", start: "2026-08-12T15:00:00", end: "2026-08-12T16:00:00" }
  reply(await call("calendar_update", change))
  expect(one.fake.calendar.events().find((event) => event.id === "cabinets-delivery")?.start.dateTime).toBe("2026-08-12T15:00:00+02:00")
})

test("a delete runs at once, answered Allow once", async () => {
  const { one, call } = await caller()
  const answer = reply(await call("calendar_delete", { event: "measure-kitchen" }))
  expect(answer).toMatchObject({ id: "measure-kitchen", status: "cancelled" })
  expect(one.fake.calendar.events().some((event) => event.id === "measure-kitchen")).toBe(false)
  expect(one.fake.calls()["delete_event"]).toBe(2)
  expect(one.fake.answers()).toEqual([{ tool: "delete_event", choice: "ALLOW_ONCE" }])
})

test("who is mailed reaches Google unchanged, and left out Google records its own default", async () => {
  const { one, call } = await caller()
  reply(await call("calendar_create", { ...WORKTOP, notify: "NONE" }))
  reply(await call("calendar_create", WORKTOP))
  reply(await call("calendar_update", { event: "measure-kitchen", place: "the kitchen", notify: "EXTERNAL_ONLY" }))
  expect(one.fake.calendar.notified().map((said) => [said.tool, said.level])).toEqual([
    ["create_event", "NONE"], ["create_event", "ALL"], ["update_event", "EXTERNAL_ONLY"],
  ])
})

test("an argument outside the subset is refused by olai's schema, and Google receives no call", async () => {
  const { one, call } = await caller()
  for (const [tool, args] of [
    ["calendar_create", { ...WORKTOP, recurrenceData: ["RRULE:FREQ=WEEKLY"] }],
    ["calendar_create", { ...WORKTOP, visibility: "public" }],
    ["calendar_create", { ...WORKTOP, addGoogleMeetUrl: true }],
    ["calendar_create", { ...WORKTOP, attendees: [{ email: "bob@olai.example.com" }] }],
    ["calendar_create", { ...WORKTOP, notify: "SOME" }],
    ["calendar_create", { ...WORKTOP, guests: ["not an address"] }],
    ["calendar_update", { event: "measure-kitchen", colorId: "11" }],
    ["calendar_update", { event: "measure-kitchen", overrideReminders: [] }],
  ] as const) {
    expect(Result.isFailure(await call(tool, args)), `${tool} ${JSON.stringify(args)}`).toBe(true)
  }
  expect(one.fake.calls()).toEqual({})
})

test("no account, or the calendar permission missing: a refusal in words, and Google receives no call", async () => {
  const { one, call } = await caller()
  one.signOut()
  expect(refusal(await call("calendar_create", WORKTOP))).toBe(SAID.noAccount)
  expect(one.fake.calls()).toEqual({})
  const narrow = await caller({ scopes: [CALENDAR_LIST] })
  expect(refusal(await narrow.call("calendar_create", WORKTOP))).toBe(notGranted("Calendar"))
  expect(narrow.one.fake.calls()).toEqual({})
})

test("the fake answers 401 once: one refresh, one repeat, one event", async () => {
  const { one, call } = await caller()
  one.fake.expire(1)
  reply(await call("calendar_create", WORKTOP))
  expect(one.renewals()).toBe(1)
  expect(one.fake.calls()).toEqual({ create_event: 2 })
  expect(added(one)).toHaveLength(1)
})

test("answering an invitation: the fake's event carries the answer and the comment, and outside guests are mailed when the call says nothing", async () => {
  const { one, call } = await caller()
  const answered = reply(await call("calendar_respond", { event: "joiner-visit", answer: "tentative", comment: "if the worktop has come" }))
  const mine = one.fake.calendar.events().find((event) => event.id === "joiner-visit")?.attendees?.find((attendee) => attendee.self === true)
  expect(mine).toEqual({ email: "alice@olai.example.com", self: true, responseStatus: "tentative", comment: "if the worktop has come" })
  expect(storyOf(answered)).toEqual({ kind: "calendar_respond", text: "tentative · fitting with the joiner · 2026-08-12 16:00" })
  reply(await call("calendar_respond", { event: "joiner-visit", answer: "accepted", notify: "NONE" }))
  expect(one.fake.calendar.notified().map((one) => one.level)).toEqual(["EXTERNAL_ONLY", "NONE"])
  expect(Result.isFailure(await call("calendar_respond", { event: "joiner-visit", answer: "maybe" }))).toBe(true)
  expect(one.fake.calls()).toEqual({ respond_to_event: 2 })
})
