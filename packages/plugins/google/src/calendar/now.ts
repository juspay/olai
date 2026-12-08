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

import { isRecord } from "../json.ts"
import type { Google, Refused } from "../questions.ts"
import { calendar } from "./index.ts"
import { READ_EVENTS } from "./tools.ts"

/** The olai tool name Now's own calls go under. */
export const NOW_CALENDAR = "google_now_calendar"
/** How many events the list holds. */
export const EVENTS_PAGE = 50
/** The list's last line when the week holds more events than that. */
export const MORE_EVENTS = "More events this week are in Google Calendar"

/** An event as Google answers it. */
type Event = Readonly<Record<string, unknown>>

const text = (value: unknown): string | undefined => typeof value === "string" && value.trim() !== "" ? value : undefined

/** A person as Google names them: the name they gave, else the address. */
const whoOf = (person: unknown): string | undefined =>
  isRecord(person) ? text(person["displayName"]) ?? text(person["email"]) : undefined

/** `day` and the day seven days after it, both `YYYY-MM-DD`. */
export const weekOf = (day: string): { readonly start: string; readonly end: string } => ({
  start: `${day}T00:00:00`,
  end: `${new Date(Date.parse(`${day}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10)}T00:00:00`,
})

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

export const calendarLook = (deps: { readonly google: Pick<Google, "call"> }) =>
(day: string): Effect.Effect<AttentionReading, Refused> => {
  const week = weekOf(day)
  return Effect.map(
    deps.google.call({
      tool: NOW_CALENDAR,
      host: calendar.host,
      name: "list_events",
      arguments: { startTime: week.start, endTime: week.end, orderBy: "startTime", pageSize: EVENTS_PAGE },
      accepts: READ_EVENTS,
      service: calendar.label,
    }),
    (found) => ({
      items: (Array.isArray(found["events"]) ? found["events"] : []).filter(isRecord).flatMap(lineOf),
      ...(typeof found["nextPageToken"] === "string" ? { rest: MORE_EVENTS } : {}),
    }),
  )
}
