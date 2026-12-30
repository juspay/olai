import { expect, test } from "bun:test"

import { storyOf } from "./story.ts"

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

test("a free-time search says how many and what day, and a repeat or video link is marked on a write", () => {
  const slot = (local: string) => ({ start: at(local), end: at(local) })
  expect(storyOf(result("calendar_suggest", { timeSlots: [slot("2026-08-12T09:00:00"), slot("2026-08-12T10:00:00"), slot("2026-08-12T11:00:00")] })))
    .toEqual({ kind: "calendar_suggest", text: "3 free times · 2026-08-12" })
  expect(storyOf(result("calendar_suggest", { timeSlots: [] }))).toEqual({ kind: "calendar_suggest", text: "no free time" })
  expect(storyOf(result("calendar_create", { ...event("order the worktop", "2026-08-12T10:00:00"), recurrence: ["RRULE:FREQ=WEEKLY"] })))
    .toEqual({ kind: "calendar_create", text: "added · order the worktop · 2026-08-12 10:00 · repeats" })
  expect(storyOf(result("calendar_create", { ...event("order the worktop", "2026-08-12T10:00:00"), conferenceData: { videoEntryPoint: { uri: "https://meet.google.com/olai-example" } } })))
    .toEqual({ kind: "calendar_create", text: "added · order the worktop · 2026-08-12 10:00 · video link" })
})

test("a write says what it did to which event, and when", () => {
  expect(storyOf(result("calendar_create", event("order the worktop", "2026-08-12T10:00:00"))))
    .toEqual({ kind: "calendar_create", text: "added · order the worktop · 2026-08-12 10:00" })
  expect(storyOf(result("calendar_update", { summary: "order the worktop", start: { date: "2026-08-12" } })))
    .toEqual({ kind: "calendar_update", text: "changed · order the worktop · 2026-08-12" })
  expect(storyOf(result("calendar_delete", event("order the worktop", "2026-08-12T10:00:00"))))
    .toEqual({ kind: "calendar_delete", text: "deleted · order the worktop · 2026-08-12 10:00" })
})

test("a label read, made, renamed and recoloured has one line each", () => {
  expect(storyOf({ google: "mail_labels", labels: [{ labelId: "INBOX" }, { labelId: "Label_1" }] }))
    .toEqual({ kind: "mail_labels", text: "2 labels" })
  expect(storyOf({ google: "mail_drafts", drafts: [{ id: "d-1" }, { id: "d-2" }] }))
    .toEqual({ kind: "mail_drafts", text: "2 drafts" })
  expect(storyOf({ google: "mail_label_create", created: true, name: "paid" }))
    .toEqual({ kind: "mail_label_create", text: "made label · paid" })
  expect(storyOf({ google: "mail_label_create", created: false, name: "paid" }))
    .toEqual({ kind: "mail_label_create", text: "label exists · paid" })
  expect(storyOf({ google: "mail_label_update", was: "paid", name: "invoices" }))
    .toEqual({ kind: "mail_label_update", text: "renamed label · paid → invoices" })
  expect(storyOf({ google: "mail_label_update", was: "paid", name: "invoices", colour: "red" }))
    .toEqual({ kind: "mail_label_update", text: "renamed label · paid → invoices · red" })
  expect(storyOf({ google: "mail_label_update", was: "paid", name: "paid", colour: "red" }))
    .toEqual({ kind: "mail_label_update", text: "recoloured label · paid · red" })
})

test("a Docs call says what it read or left: the comments counted, the passage cut at 60 characters, the suggestions counted", () => {
  expect(storyOf(result("docs_comments", { comments: [{}, {}], suggestions: [] }))).toEqual({ kind: "docs_comments", text: "2 comments" })
  expect(storyOf(result("docs_comments", { comments: [{}, {}], suggestions: [{}] }))).toEqual({ kind: "docs_comments", text: "2 comments · 1 suggestion" })
  expect(storyOf(result("docs_comments", { truncated: true, text: "…" }))).toEqual({ kind: "docs_comments", text: "cut at 256 KiB" })
  expect(storyOf(result("docs_comment", { comment: "c-1", passage: "north wall" }))).toEqual({ kind: "docs_comment", text: 'comment on "north wall"' })
  const long = `${"🪵".repeat(59)}oak worktop`
  expect(storyOf(result("docs_comment", { comment: "c-1", passage: long }))).toEqual({ kind: "docs_comment", text: `comment on "${"🪵".repeat(59)}o…"` })
  expect(storyOf(result("docs_comment", { comment: "c-1", passage: "x".repeat(60) }))).toEqual({ kind: "docs_comment", text: `comment on "${"x".repeat(60)}"` })
  expect(storyOf(result("docs_reply", { post: "p-2" }))).toEqual({ kind: "docs_reply", text: "replied" })
  expect(storyOf(result("docs_resolve", { comment: "c-1", resolved: true }))).toEqual({ kind: "docs_resolve", text: "resolved" })
  expect(storyOf(result("docs_edit", { suggested: 1, replies: [] }))).toEqual({ kind: "docs_edit", text: "1 suggestion" })
  expect(storyOf(result("docs_edit", { suggested: 3, replies: [] }))).toEqual({ kind: "docs_edit", text: "3 suggestions" })
  expect(storyOf(result("docs_edit", {}))).toBeNull()
})

test("a refusal is its own sentence, and a reply it cannot read draws nothing", () => {
  expect(storyOf({ reason: "No Google account is connected." })).toEqual({ kind: "refused", text: "No Google account is connected." })
  expect(storyOf({ detail: { reason: "Action canceled." } })).toEqual({ kind: "refused", text: "Action canceled." })
  expect(storyOf({ google: "calendar_events" })).toBeNull()
  expect(storyOf({ google: "calendar_events", events: "x" })).toBeNull()
  expect(storyOf({ google: "drive_read" })).toBeNull()
  expect(storyOf("text")).toBeNull()
})
