/**
 * CALENDAR'S WRITES, every row of "what is tested about writes": the fake
 * Google's calendar is read back after each call — how many events it holds,
 * what each says — with how many calls of each tool it received.
 */

import { afterEach, expect, test } from "bun:test"
import { Effect, Result } from "effect"

import { storyOf } from "../browser/story.ts"
import { CALENDAR_LIST, reply, refusal, type Session, toolCaller } from "../google.testlib.ts"
import { notGranted, SAID } from "../questions.ts"
import { calendar } from "./index.ts"

const opened: Session[] = []
afterEach(async () => {
  await Promise.all(opened.splice(0).map((one) => one.stop()))
})
const caller = toolCaller([calendar], opened)

const WORKTOP = { title: "order the worktop", start: "2026-08-12T10:00:00", end: "2026-08-12T10:30:00", place: "house", text: "See cabinets.md." }
const WITH_GUEST = { ...WORKTOP, guests: ["bob@olai.example.com"] }
const added = (one: Session) => one.fake.calendar.events().filter((event) => event.id.startsWith("created-"))
const choose = (one: Session, choice: string) => Effect.runPromise(one.google.answer(one.google.current()[0]?.id ?? "", choice))

test("an event with no guests is added with no question, holding the fields sent", async () => {
  const { one, call } = await caller()
  const answer = reply(await call("calendar_create", WORKTOP))
  expect(answer["google"]).toBe("calendar_create")
  expect(added(one)).toHaveLength(1)
  expect(added(one)[0]).toMatchObject({
    summary: "order the worktop", location: "house", description: "See cabinets.md.",
    start: { dateTime: "2026-08-12T10:00:00+02:00" }, end: { dateTime: "2026-08-12T10:30:00+02:00" },
  })
  expect(one.google.current()).toEqual([])
})

test("an event with a guest is a question with Google's choices, and nothing is added while it waits", async () => {
  const { one, call } = await caller()
  expect(refusal(await call("calendar_create", WITH_GUEST))).toBe(SAID.asked)
  expect(one.google.current()[0]?.choices.map((choice) => choice.label))
    .toEqual(["Allow once", "Always allow for these recipients", "Always allow this tool", "Don't allow"])
  expect(added(one)).toHaveLength(0)
})

test("Allow once, then the same call: exactly one event; a further identical call is asked again", async () => {
  const { one, call } = await caller()
  await call("calendar_create", WITH_GUEST)
  await choose(one, "ALLOW_ONCE")
  expect(Result.isSuccess(await call("calendar_create", WITH_GUEST))).toBe(true)
  expect(added(one)).toHaveLength(1)
  expect(added(one)[0]?.attendees?.map((guest) => guest.email)).toEqual(["alice@olai.example.com", "bob@olai.example.com"])
  expect(refusal(await call("calendar_create", WITH_GUEST))).toBe(SAID.asked)
  expect(added(one)).toHaveLength(1)
})

test("Don't allow, then the same call: nothing added, and the agent gets Google's sentence", async () => {
  const { one, call } = await caller()
  await call("calendar_create", WITH_GUEST)
  await choose(one, "DENY_ONCE")
  expect(refusal(await call("calendar_create", WITH_GUEST))).toBe("Action canceled. The user declined the confirmation request.")
  expect(added(one)).toHaveLength(0)
})

test("a yes, then the call with one argument changed: nothing added, the old question stays, a new one is added", async () => {
  const { one, call } = await caller()
  await call("calendar_create", WITH_GUEST)
  const old = one.google.current()[0]?.id
  await choose(one, "ALLOW_ONCE")
  expect(refusal(await call("calendar_create", { ...WITH_GUEST, end: "2026-08-12T11:00:00" }))).toBe(SAID.asked)
  expect(added(one)).toHaveLength(0)
  expect(one.google.current().map((question) => [question.id, question.chosen])).toEqual([[old, "ALLOW_ONCE"], [expect.any(String), null]])
})

test("a yes withdrawn before the agent calls again: nothing added, and the call is asked again", async () => {
  const { one, call } = await caller()
  await call("calendar_create", WITH_GUEST)
  await choose(one, "ALLOW_ONCE")
  await Effect.runPromise(one.google.withdraw(one.google.current()[0]?.id ?? ""))
  expect(refusal(await call("calendar_create", WITH_GUEST))).toBe(SAID.waiting)
  expect(added(one)).toHaveLength(0)
})

test("a persistent choice where the fake offers one: later calls of that tool add events with no question", async () => {
  const { one, call } = await caller()
  await call("calendar_create", WITH_GUEST)
  await choose(one, "ALLOW_TOOL_ALWAYS")
  await call("calendar_create", WITH_GUEST)
  reply(await call("calendar_create", { ...WITH_GUEST, title: "fit the worktop" }))
  reply(await call("calendar_create", { ...WITH_GUEST, title: "seal the worktop", guests: ["carol@olai.example.com"] }))
  expect(added(one).map((event) => event.summary)).toEqual(["order the worktop", "fit the worktop", "seal the worktop"])
  expect(one.google.current()).toEqual([])
})

test("changing a private event asks nothing; the event has the new fields and no others changed", async () => {
  const { one, call } = await caller()
  const before = one.fake.calendar.events().find((event) => event.id === "measure-kitchen")
  reply(await call("calendar_update", { event: "measure-kitchen", title: "measure the kitchen again", start: "2026-08-12T09:30:00" }))
  const after = one.fake.calendar.events().find((event) => event.id === "measure-kitchen")
  expect(after).toEqual({ ...before!, summary: "measure the kitchen again", start: { dateTime: "2026-08-12T09:30:00+02:00", timeZone: "Europe/Zurich" } })
  expect(one.google.current()).toEqual([])
})

test("changing an event that has guests is a question first, unchanged until the yes is used", async () => {
  const { one, call } = await caller()
  const change = { event: "cabinets-delivery", start: "2026-08-12T15:00:00", end: "2026-08-12T16:00:00" }
  expect(refusal(await call("calendar_update", change))).toBe(SAID.asked)
  expect(one.fake.calendar.events().find((event) => event.id === "cabinets-delivery")?.start.dateTime).toBe("2026-08-12T14:00:00+02:00")
  await choose(one, "ALLOW_ONCE")
  reply(await call("calendar_update", change))
  expect(one.fake.calendar.events().find((event) => event.id === "cabinets-delivery")?.start.dateTime).toBe("2026-08-12T15:00:00+02:00")
})

test("delete always asks, offering only Allow once and Don't allow; the event is there until the yes is used", async () => {
  const { one, call } = await caller()
  expect(refusal(await call("calendar_delete", { event: "measure-kitchen" }))).toBe(SAID.asked)
  expect(one.google.current()[0]?.choices.map((choice) => choice.label)).toEqual(["Allow once", "Don't allow"])
  expect(one.fake.calendar.events().some((event) => event.id === "measure-kitchen")).toBe(true)
  await choose(one, "ALLOW_ONCE")
  const answer = reply(await call("calendar_delete", { event: "measure-kitchen" }))
  expect(answer).toMatchObject({ id: "measure-kitchen", status: "cancelled" })
  expect(one.fake.calendar.events().some((event) => event.id === "measure-kitchen")).toBe(false)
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
  expect(one.google.current()).toEqual([])
  expect(Result.isFailure(await call("calendar_respond", { event: "joiner-visit", answer: "maybe" }))).toBe(true)
  expect(one.fake.calls()).toEqual({ respond_to_event: 2 })
})
