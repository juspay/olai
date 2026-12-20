/**
 * CALENDAR'S TOOLS, as an agent calls them: arguments decoded by the tool's own
 * schema, then the call made against the fake Google over a real socket. What
 * each test holds is the reply, the fake's calendar, or its call counts.
 */

import { afterEach, expect, test } from "bun:test"
import { Effect, Result } from "effect"

import { reply, refusal, type Session, toolCaller } from "../google.testlib.ts"
import { storyOf } from "../browser/story.ts"
import { notGranted, SAID } from "../calls.ts"
import { calendar } from "./index.ts"

const opened: Session[] = []
afterEach(async () => {
  await Promise.all(opened.splice(0).map((one) => one.stop()))
})

const caller = toolCaller([calendar], opened)

test("Calendar's tools are the nine, and only the four writes are mutating", async () => {
  const { tools } = await caller()
  expect(tools.map((each) => each.name)).toEqual([
    "calendar_list", "calendar_events", "calendar_event", "calendar_search", "calendar_suggest", "calendar_create", "calendar_update",
    "calendar_delete", "calendar_respond",
  ])
  expect(tools.map((each) => each.kind === "surface" && each.mutates)).toEqual([false, false, false, false, false, true, true, true, true])
})

test("free times avoid the three events of 2026-08-12, and an outside guest is reported as omitted", async () => {
  const { one, call } = await caller()
  const answer = reply(await call("calendar_suggest", {
    guests: ["alice@olai.example.com", "bob@olai.example.com", "joiner@example.org"],
    start: "2026-08-12T09:00:00",
    end: "2026-08-12T18:00:00",
    fromHour: "09:00",
    toHour: "17:00",
    minutes: 30,
    max: 20,
  }))
  const times = (answer as { timeSlots: ReadonlyArray<{ start: { dateTime: string } }> }).timeSlots.map((slot) => slot.start.dateTime.slice(11, 16))
  expect(times).toEqual(["10:00", "10:30", "11:00", "11:30", "12:00", "12:30", "13:00", "13:30", "15:00", "15:30"])
  expect(answer["omittedAttendees"]).toEqual(["joiner@example.org"])
  expect(storyOf(answer)).toEqual({ kind: "calendar_suggest", text: "10 free times · 2026-08-12" })
  expect(one.fake.calls()).toEqual({ suggest_time: 1 })
})

test("a window with no free time answers none, and a bad hour or an end before the start is refused with no call", async () => {
  const { one, call } = await caller()
  const blocked = reply(await call("calendar_suggest", {
    guests: ["alice@olai.example.com"],
    start: "2026-08-12T09:00:00",
    end: "2026-08-12T10:00:00",
    fromHour: "09:00",
    toHour: "10:00",
  }))
  expect(blocked["timeSlots"]).toEqual([])
  expect(storyOf(blocked)).toEqual({ kind: "calendar_suggest", text: "no free time" })
  expect(Result.isFailure(await call("calendar_suggest", {
    guests: ["alice@olai.example.com"], start: "2026-08-12T09:00:00", end: "2026-08-12T10:00:00", fromHour: "9am",
  }))).toBe(true)
  expect(refusal(await call("calendar_suggest", {
    guests: ["alice@olai.example.com"], start: "2026-08-12T09:00:00", end: "2026-08-12T08:00:00",
  }))).toBe("`end` must be after `start`")
  expect(one.fake.calls()).toEqual({ suggest_time: 1 })
})

test("without a permission Google's page lists for suggest_time it refuses naming Calendar, with no call", async () => {
  for (const scopes of [["https://www.googleapis.com/auth/calendar.calendarlist.readonly"], ["https://www.googleapis.com/auth/calendar.events.readonly"]]) {
    const narrow = await caller({ scopes })
    expect(refusal(await narrow.call("calendar_suggest", {
      guests: ["alice@olai.example.com"], start: "2026-08-12T09:00:00", end: "2026-08-12T18:00:00",
    })), JSON.stringify(scopes)).toBe(notGranted("Calendar"))
    expect(narrow.one.fake.calls()).toEqual({})
  }
})

test("skipWeekends leaves Saturday and Sunday out", async () => {
  const { call } = await caller()
  const answer = reply(await call("calendar_suggest", {
    guests: ["alice@olai.example.com"],
    start: "2026-08-14T09:00:00",
    end: "2026-08-17T18:00:00",
    fromHour: "09:00",
    toHour: "10:00",
    minutes: 60,
    skipWeekends: true,
    max: 10,
  }))
  const days = (answer as { timeSlots: ReadonlyArray<{ start: { dateTime: string } }> }).timeSlots.map((slot) => slot.start.dateTime.slice(0, 10))
  expect(days).toEqual(["2026-08-14", "2026-08-17"])
})

test("listing calendars answers Google's own result", async () => {
  const { one, call } = await caller()
  const answer = reply(await call("calendar_list"))
  expect(answer["google"]).toBe("calendar_list")
  expect((answer as { calendars: unknown[] }).calendars.map((each) => (each as { id: string }).id))
    .toEqual(["alice@olai.example.com", "house@olai.example.com"])
  expect(one.fake.calls()).toEqual({ list_calendars: 1 })
})

test("listing events maps olai's names onto Google's: the three of 2026-08-12, in time order", async () => {
  const { call } = await caller()
  const answer = reply(await call("calendar_events", { start: "2026-08-12T00:00:00", end: "2026-08-13T00:00:00", order: "startTime", max: 10 }))
  const events = (answer as { events: Array<{ summary: string }> }).events
  expect(events.map((event) => event.summary)).toEqual(["measure the kitchen", "cabinets delivery", "fitting with the joiner"])
  const words = reply(await call("calendar_events", { text: "cabinets" }))
  expect((words as { events: unknown[] }).events).toHaveLength(2)
})

test("reading one event answers it; an event someone outside owns is read too", async () => {
  const { call } = await caller()
  const mine = reply(await call("calendar_event", { event: "measure-kitchen" }))
  expect((mine as { summary: string }).summary).toBe("measure the kitchen")
  const outside = reply(await call("calendar_event", { event: "joiner-visit" }))
  expect((outside as { summary: string }).summary).toBe("fitting with the joiner")
})

test("searching finds by words, and an empty search is refused by the schema with no call", async () => {
  const { one, call } = await caller()
  const found = reply(await call("calendar_search", { text: "worktop" }))
  expect((found as { events: Array<{ id: string }> }).events.map((event) => event.id)).toEqual(["worktop-quote"])
  expect(Result.isFailure(await call("calendar_search", { text: "   " }))).toBe(true)
  expect(Result.isFailure(await call("calendar_search", { text: "worktop", max: 51 }))).toBe(true)
  expect(one.fake.calls()).toEqual({ search_events: 1 })
})

test("arguments outside the subset, or of the wrong shape, are refused by the schema with no call", async () => {
  const { one, call } = await caller()
  for (const wrong of [
    { start: "2026-08-12T10:00:00Z" },
    { start: "tomorrow" },
    { max: 0 },
    { order: "random" },
    { eventType: ["BIRTHDAY"] },
  ]) {
    expect(Result.isFailure(await call("calendar_events", wrong)), JSON.stringify(wrong)).toBe(true)
  }
  expect(Result.isFailure(await call("calendar_event", {}))).toBe(true)
  expect(one.fake.calls()).toEqual({})
})

test("no account, or the calendar permission missing: a refusal in words, and no call", async () => {
  const { one, call } = await caller()
  one.signOut()
  expect(refusal(await call("calendar_events"))).toBe(SAID.noAccount)
  const narrow = await caller({ scopes: ["https://www.googleapis.com/auth/calendar.calendarlist.readonly"] })
  expect(refusal(await narrow.call("calendar_events"))).toBe(notGranted("Calendar"))
  expect(one.fake.calls()).toEqual({})
  expect(narrow.one.fake.calls()).toEqual({})
})
