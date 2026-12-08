import { expect, test } from "bun:test"

import { askedOf, storyOf } from "./story.ts"

const at = (local: string) => ({ dateTime: `${local}+02:00`, timeZone: "Europe/Zurich" })
const event = (summary: string, local: string) => ({ id: summary, summary, start: at(local), end: at(local) })
const result = (word: string, content: object) => ({ ...content, google: word })

test("a read says how many, and the days they fall on", () => {
  expect(storyOf(result("calendar_events", { events: [event("a", "2026-08-12T09:00:00"), event("b", "2026-08-12T14:00:00"), event("c", "2026-08-12T16:00:00")] })))
    .toEqual({ kind: "calendar_events", text: "3 events · 2026-08-12" })
  expect(storyOf(result("calendar_search", { events: [event("a", "2026-08-13T11:00:00"), event("b", "2026-08-12T09:00:00")] })))
    .toEqual({ kind: "calendar_search", text: "2 events · 2026-08-12 – 2026-08-13" })
  expect(storyOf(result("calendar_events", { events: [] }))).toEqual({ kind: "calendar_events", text: "0 events" })
  expect(storyOf(result("calendar_list", { calendars: [{ id: "a" }] }))).toEqual({ kind: "calendar_list", text: "1 calendar" })
  expect(storyOf(result("calendar_event", event("measure the kitchen", "2026-08-12T09:00:00"))))
    .toEqual({ kind: "calendar_event", text: "measure the kitchen · 2026-08-12 09:00" })
})

test("a write says what it did to which event, and when", () => {
  expect(storyOf(result("calendar_create", event("order the worktop", "2026-08-12T10:00:00"))))
    .toEqual({ kind: "calendar_create", text: "added · order the worktop · 2026-08-12 10:00" })
  expect(storyOf(result("calendar_update", { summary: "order the worktop", start: { date: "2026-08-12" } })))
    .toEqual({ kind: "calendar_update", text: "changed · order the worktop · 2026-08-12" })
  expect(storyOf(result("calendar_delete", event("order the worktop", "2026-08-12T10:00:00"))))
    .toEqual({ kind: "calendar_delete", text: "deleted · order the worktop · 2026-08-12 10:00" })
})

test("a refusal is its own sentence, and a reply it cannot read draws nothing", () => {
  expect(storyOf({ reason: "No Google account is connected." })).toEqual({ kind: "refused", text: "No Google account is connected." })
  expect(storyOf({ detail: { reason: "Action canceled." } })).toEqual({ kind: "refused", text: "Action canceled." })
  expect(storyOf({ google: "calendar_events" })).toBeNull()
  expect(storyOf({ google: "calendar_events", events: "x" })).toBeNull()
  expect(storyOf({ google: "drive_read" })).toBeNull()
  expect(storyOf("text")).toBeNull()
})

test("a call Google asked about is read as its question and tool, and draws no story line of its own", () => {
  const reply = { google: "asked", question: "q1", tool: "google_mail_trash", said: "Stop here." }
  expect(askedOf(reply)).toEqual({ question: "q1", tool: "google_mail_trash" })
  expect(storyOf(reply)).toBeNull()
  expect(askedOf({ google: "asked", tool: "google_mail_trash" })).toBeNull()
  expect(askedOf(result("calendar_events", { events: [] }))).toBeNull()
})
