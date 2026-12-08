/**
 * NOW'S CALENDAR LIST — the events on the person's primary calendar from the
 * day the page is drawn for through the six days after, in time order, one
 * line each.
 *
 * One look is one `list_events`: from that day at midnight to seven days on,
 * local time as Google's page asks, by start time, {@link EVENTS_PAGE} a page.
 * An event the person was invited to and has not answered is marked and says
 * who invited them. Each line carries the event's organizer, guests, place and
 * description for the agent that sorts the page.
 */

import type { AttentionItem, AttentionReading } from "@olai/plugin-api/services"
import { Effect } from "effect"

import type { Held } from "../connection.ts"
import { isRecord } from "../json.ts"
import { keysSaid, namesOf } from "../named.ts"
import type { NowList, Trace } from "../now.ts"
import { type Google, type Met, metAgain, type Refused } from "../questions.ts"
import { calendar } from "./index.ts"
import { READ_EVENTS } from "./tools.ts"

/** The olai tool name Now's own calls go under. */
const NOW_CALENDAR = "google_now_calendar"
/** How many events the list holds. */
const EVENTS_PAGE = 50
/** The list's last line when the week holds more events than that. */
export const MORE_EVENTS = "More events this week are in Google Calendar"
/** Google Calendar's week, which the list's last line opens. */
const WEEK_PAGE = "https://calendar.google.com/calendar/r/week"
/** The keys Google's page gives a `list_events` answer, and the `text` olai
 *  reads a prose answer as: the only keys a log line names. */
const SAID = namesOf("summary", "description", "updated", "timeZone", "accessRole", "defaultReminders", "events", "nextPageToken", "text")

/** An event as Google answers it. */
type Event = Readonly<Record<string, unknown>>

const text = (value: unknown): string | undefined => typeof value === "string" && value.trim() !== "" ? value : undefined

/** A person as Google names them: the name they gave, else the address. */
const whoOf = (person: unknown): string | undefined =>
  isRecord(person) ? text(person["displayName"]) ?? text(person["email"]) : undefined

/** `day` and the day seven days after it, both `YYYY-MM-DD`, or `undefined`
 *  for text that is no day, such as `2026-13-45`. */
export const weekOf = (day: string): { readonly start: string; readonly end: string } | undefined => {
  const midnight = Date.parse(`${day}T00:00:00Z`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(midnight) || new Date(midnight).toISOString().slice(0, 10) !== day) return undefined
  return { start: `${day}T00:00:00`, end: `${new Date(midnight + 7 * 86_400_000).toISOString().slice(0, 10)}T00:00:00` }
}

/** The person's own guest entry, still waiting on their answer. */
const unanswered = (event: Event): boolean =>
  Array.isArray(event["attendees"]) &&
  event["attendees"].some((one: unknown) => isRecord(one) && one["self"] === true && one["responseStatus"] === "needsAction")

/** What the agent is handed of an event: its organizer, guests, place and description. */
const bodyOf = (event: Event): string | undefined => {
  const guests = (Array.isArray(event["attendees"]) ? event["attendees"] : []).flatMap((one: unknown) => {
    const who = whoOf(one)
    if (who === undefined || !isRecord(one)) return []
    const answer = text(one["responseStatus"])
    return [answer === undefined ? who : `${who} (${answer})`]
  })
  const organizer = whoOf(event["organizer"])
  const place = text(event["location"])
  const description = text(event["description"])
  const parts = [
    ...(organizer === undefined ? [] : [`Organizer: ${organizer}.`]),
    ...(guests.length === 0 ? [] : [`Guests: ${guests.join(", ")}.`]),
    ...(place === undefined ? [] : [`Place: ${place}.`]),
    ...(description === undefined ? [] : [description]),
  ]
  return parts.length === 0 ? undefined : parts.join("\n")
}

/** Why an event makes no line: it is no object, has no id or no start, or
 *  is cancelled; `undefined` when it makes one. */
const droppedOf = (event: unknown): string | undefined => {
  if (!isRecord(event)) return "object"
  if (text(event["id"]) === undefined) return "id"
  if (startOf(event) === undefined) return "start"
  return event["status"] === "cancelled" ? "cancelled" : undefined
}

/** When an event starts: its time, or its day for a whole-day event. */
const startOf = (event: Event): string | undefined =>
  isRecord(event["start"]) ? text(event["start"]["dateTime"]) ?? text(event["start"]["date"]) : undefined

/** An event that {@link droppedOf} keeps, as a line. */
const lineOf = (event: Event): AttentionItem => {
  const invited = unanswered(event)
  const organizer = whoOf(event["organizer"])
  const place = text(event["location"])
  const detail = invited && organizer !== undefined ? `invitation from ${organizer}` : place
  const link = text(event["htmlLink"])
  const body = bodyOf(event)
  return {
    id: text(event["id"])!,
    label: text(event["summary"]) ?? "(no title)",
    ...(detail === undefined ? {} : { detail }),
    ...(invited ? { tone: "notice" as const } : {}),
    at: startOf(event)!,
    ...(link !== undefined && link.startsWith("https://") ? { href: link } : {}),
    ...(body === undefined ? {} : { body }),
  }
}

/** A look for a day that is no day: Google is asked nothing. */
const NO_DAY: AttentionReading = { items: [] }

export const calendarLook = (deps: {
  readonly google: Pick<Google, "call" | "fate" | "chosen" | "leave">
  /** The question the week's call last met, this connection's own. */
  readonly held: () => Met
}) =>
(day: string, trace: Trace): Effect.Effect<AttentionReading, Refused> => {
  const week = weekOf(day)
  if (week === undefined) return Effect.succeed(NO_DAY)
  return Effect.map(
    metAgain(deps.google, NOW_CALENDAR, deps.held(), trace.question)(trace.call("list_events", deps.google.call({
      tool: NOW_CALENDAR,
      look: NOW_CALENDAR,
      host: calendar.host,
      name: "list_events",
      arguments: { startTime: week.start, endTime: week.end, orderBy: "startTime", pageSize: EVENTS_PAGE },
      accepts: READ_EVENTS,
      service: calendar.label,
    }))),
    (found) => {
      const events: ReadonlyArray<unknown> = Array.isArray(found["events"]) ? found["events"] : []
      const items = events.flatMap((event) => {
        const dropped = droppedOf(event)
        if (dropped === undefined) return [lineOf(event as Event)]
        trace.tally("dropped", dropped)
        return []
      })
      const more = typeof found["nextPageToken"] === "string"
      trace.keys(keysSaid([found], SAID))
      trace.count("events", events.length)
      trace.count("lines", items.length)
      if (more) trace.count("next page left unread")
      return { items, ...(more ? { rest: MORE_EVENTS } : {}) }
    },
  )
}

/** NOW'S CALENDAR LIST, as `../now.ts` takes a list: its name, heading,
 *  order, the page its last line opens, and the look over this connection's
 *  own question. */
export const calendarList = (deps: { readonly google: Pick<Google, "call" | "fate" | "chosen" | "leave">; readonly held: Held }): NowList => ({
  list: "calendar",
  said: calendar.label,
  order: 40,
  href: WEEK_PAGE,
  asks: NOW_CALENDAR,
  look: calendarLook({ google: deps.google, held: () => deps.held.get("now.calendar.held", (): Met => ({ question: null })) }),
})
