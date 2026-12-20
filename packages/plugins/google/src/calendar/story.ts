/**
 * CALENDAR'S STORY LINES — one short line under each call in a conversation,
 * read only from the reply that was stored, never from live state.
 *
 * A reply is Google's answer, read once, plus the word naming olai's tool; the
 * line reads it in the fields Google's
 * Calendar pages name: `calendars`, `events`, and an event's `summary` and
 * `start`. A reply this file cannot read draws no line.
 */

import { isRecord } from "../json.ts"
import { plural, type Story } from "../lines.ts"


/** When an event starts, as a person reads it: `2026-08-12 10:00`, or the
 *  date alone for an all-day event. Google's wall time, as Google wrote it. */
const whenOf = (start: unknown): string | undefined => {
  if (!isRecord(start)) return undefined
  if (typeof start["dateTime"] === "string") return start["dateTime"].slice(0, 16).replace("T", " ")
  if (typeof start["date"] === "string") return start["date"]
  return undefined
}

const dayOf = (event: unknown): string | undefined => isRecord(event) ? whenOf(event["start"])?.slice(0, 10) : undefined

const eventLine = (event: unknown): string | undefined => {
  if (!isRecord(event) || typeof event["summary"] !== "string") return undefined
  const when = whenOf(event["start"])
  return when === undefined ? event["summary"] : `${event["summary"]} · ${when}`
}

/** `3 events · 2026-08-12`, or the first and last day when they differ. */
const eventsLine = (events: ReadonlyArray<unknown>): string => {
  const days = [...new Set(events.flatMap((event) => dayOf(event) ?? []))].sort()
  const count = plural(events.length, "event")
  if (days.length === 0) return count
  return `${count} · ${days.length === 1 ? days[0] : `${days[0]} – ${days.at(-1)}`}`
}

const WRITES: Readonly<Record<string, string>> = { calendar_create: "added", calendar_update: "changed", calendar_delete: "deleted" }

export const calendarStory = (word: string, reply: Record<string, unknown>): Story | null => {
  switch (word) {
    case "calendar_list": {
      const calendars = reply["calendars"]
      return Array.isArray(calendars) ? { kind: word, text: plural(calendars.length, "calendar") } : null
    }
    case "calendar_events":
    case "calendar_search": {
      const events = reply["events"]
      return Array.isArray(events) ? { kind: word, text: eventsLine(events) } : null
    }
    case "calendar_event": {
      const line = eventLine(reply)
      return line === undefined ? null : { kind: word, text: line }
    }
    case "calendar_suggest": {
      const slots = reply["timeSlots"]
      if (!Array.isArray(slots)) return null
      if (slots.length === 0) return { kind: word, text: "no free time" }
      const day = dayOf(slots[0])
      return { kind: word, text: `${plural(slots.length, "free time")}${day === undefined ? "" : ` · ${day}`}` }
    }
    case "calendar_respond": {
      const self = Array.isArray(reply["attendees"]) ? reply["attendees"].find((one: unknown) => isRecord(one) && one["self"] === true) : undefined
      const line = eventLine(reply)
      return isRecord(self) && typeof self["responseStatus"] === "string" && line !== undefined ? { kind: word, text: `${self["responseStatus"]} · ${line}` } : null
    }
    default: {
      const verb = WRITES[word]
      const line = eventLine(reply)
      if (verb === undefined || line === undefined) return null
      const video = isRecord(reply["conferenceData"]) && isRecord(reply["conferenceData"]["videoEntryPoint"]) && typeof reply["conferenceData"]["videoEntryPoint"]["uri"] === "string"
      const extras = [Array.isArray(reply["recurrence"]) && reply["recurrence"].length > 0 ? "repeats" : "", video ? "video link" : ""].filter(Boolean)
      return { kind: word, text: [verb, line, ...extras].join(" · ") }
    }
  }
}
