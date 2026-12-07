/**
 * CALENDAR'S STORY LINES — one short line under each call in a conversation,
 * read only from the reply that was stored, never from live state.
 *
 * A reply is Google's result plus the word naming olai's tool; what the line
 * reads is the `structuredContent` of that result, in the fields Google's
 * Calendar pages name: `calendars`, `events`, and an event's `summary` and
 * `start`. A reply this file cannot read draws no line.
 */

import { isRecord } from "../json.ts"

export interface Story {
  readonly kind: string
  readonly text: string
}

/** When an event starts, as a person reads it: `2026-08-12 10:00`, or the
 *  date alone for an all-day event. Google's wall time, as Google wrote it. */
export const whenOf = (start: unknown): string | undefined => {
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
  const count = `${events.length} event${events.length === 1 ? "" : "s"}`
  if (days.length === 0) return count
  return `${count} · ${days.length === 1 ? days[0] : `${days[0]} – ${days.at(-1)}`}`
}

const WRITES: Readonly<Record<string, string>> = { calendar_create: "added", calendar_update: "changed", calendar_delete: "deleted" }

export const calendarStory = (word: string, reply: Record<string, unknown>): Story | null => {
  const content = reply["structuredContent"]
  if (!isRecord(content)) return null
  switch (word) {
    case "calendar_list": {
      const calendars = content["calendars"]
      return Array.isArray(calendars) ? { kind: word, text: `${calendars.length} calendar${calendars.length === 1 ? "" : "s"}` } : null
    }
    case "calendar_events":
    case "calendar_search": {
      const events = content["events"]
      return Array.isArray(events) ? { kind: word, text: eventsLine(events) } : null
    }
    case "calendar_event": {
      const line = eventLine(content)
      return line === undefined ? null : { kind: word, text: line }
    }
    case "calendar_respond": {
      const self = Array.isArray(content["attendees"]) ? content["attendees"].find((one: unknown) => isRecord(one) && one["self"] === true) : undefined
      const line = eventLine(content)
      return isRecord(self) && typeof self["responseStatus"] === "string" && line !== undefined ? { kind: word, text: `${self["responseStatus"]} · ${line}` } : null
    }
    default: {
      const verb = WRITES[word]
      const line = eventLine(content)
      return verb === undefined || line === undefined ? null : { kind: word, text: `${verb} · ${line}` }
    }
  }
}
