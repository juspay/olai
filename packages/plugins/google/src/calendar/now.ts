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
import type { NowList } from "../now.ts"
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

/** An event as a line, or nothing for one with no id or no start. */
const lineOf = (event: Event): ReadonlyArray<AttentionItem> => {
  const id = text(event["id"])
  const start = isRecord(event["start"]) ? text(event["start"]["dateTime"]) ?? text(event["start"]["date"]) : undefined
  if (id === undefined || start === undefined || event["status"] === "cancelled") return []
  const invited = unanswered(event)
  const organizer = whoOf(event["organizer"])
  const place = text(event["location"])
  const detail = invited && organizer !== undefined ? `invitation from ${organizer}` : place
  const link = text(event["htmlLink"])
  const body = bodyOf(event)
  return [{
    id,
    label: text(event["summary"]) ?? "(no title)",
    ...(detail === undefined ? {} : { detail }),
    ...(invited ? { tone: "notice" as const } : {}),
    at: start,
    ...(link !== undefined && link.startsWith("https://") ? { href: link } : {}),
    ...(body === undefined ? {} : { body }),
  }]
}

/** A look for a day that is no day: Google is asked nothing. */
const NO_DAY: AttentionReading = { items: [] }

export const calendarLook = (deps: {
  readonly google: Pick<Google, "call" | "fate" | "leave">
  /** The question the week's call last met, this connection's own. */
  readonly held: () => Met
}) =>
(day: string): Effect.Effect<AttentionReading, Refused> => {
  const week = weekOf(day)
  if (week === undefined) return Effect.succeed(NO_DAY)
  return Effect.map(
    metAgain(deps.google, NOW_CALENDAR, deps.held())(deps.google.call({
      tool: NOW_CALENDAR,
      look: NOW_CALENDAR,
      host: calendar.host,
      name: "list_events",
      arguments: { startTime: week.start, endTime: week.end, orderBy: "startTime", pageSize: EVENTS_PAGE },
      accepts: READ_EVENTS,
      service: calendar.label,
    })),
    (found) => ({
      items: (Array.isArray(found["events"]) ? found["events"] : []).filter(isRecord).flatMap(lineOf),
      ...(typeof found["nextPageToken"] === "string" ? { rest: MORE_EVENTS } : {}),
    }),
  )
}

/** NOW'S CALENDAR LIST, as `../now.ts` takes a list: its name, heading,
 *  order, the page its last line opens, and the look over this connection's
 *  own question. */
export const calendarList = (deps: { readonly google: Pick<Google, "call" | "fate" | "leave">; readonly held: Held }): NowList => ({
  list: "calendar",
  said: calendar.label,
  order: 40,
  href: WEEK_PAGE,
  asks: NOW_CALENDAR,
  look: calendarLook({ google: deps.google, held: () => deps.held.get("now.calendar.held", (): Met => ({ question: null })) }),
})
