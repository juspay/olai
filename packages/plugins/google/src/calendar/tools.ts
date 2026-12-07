/**
 * CALENDAR'S TOOLS — olai's own schema over a subset of each Google tool's
 * arguments (Google's Calendar MCP reference, one page per tool), mapped one
 * to one onto Google's names.
 *
 * Google's own names for the arguments olai leaves out are declared as fields
 * no value satisfies, so a call carrying one is refused by the schema before
 * anything reaches Google; any other unknown key never reaches Google either.
 */

import { Schema } from "effect"

import { tool } from "../service.ts"

const described = (description: string) => Schema.String.annotate({ description })

/** The permissions each kind of tool accepts, from the foot of its page. */
export const READ_EVENTS = [
  "https://www.googleapis.com/auth/calendar",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.events.readonly",
  "https://www.googleapis.com/auth/calendar.readonly",
]
export const READ_CALENDARS = [
  "https://www.googleapis.com/auth/calendar",
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/calendar.calendarlist",
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
]

/** GOOGLE'S RULE FOR TIMES, said in every description that takes one. */
export const TIMES = "Times are the person's local time with no UTC offset and no trailing Z, such as 2026-08-12T10:00:00; give an offset only if the person stated one. A time zone the person named goes in `zone` as an IANA name, such as Europe/Zurich; otherwise leave `zone` out and Google uses the person's own."

const LOCAL_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?([+-]\d{2}:\d{2})?$/

export const fields = {
  calendar: Schema.optionalKey(described("The calendar's id, an email address from google_calendar_list. Default: the person's primary calendar.").check(Schema.isMinLength(1))),
  time: (what: string) => described(`${what}, local time such as 2026-08-12T10:00:00.`).check(Schema.isPattern(LOCAL_TIME)),
  zone: Schema.optionalKey(described("The IANA time zone the person named, such as Europe/Zurich. Leave it out otherwise.").check(Schema.isPattern(/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)*$/))),
  event: described("The event's id, from google_calendar_events or google_calendar_search.").check(Schema.isMinLength(1)),
  max: Schema.optionalKey(Schema.Number.check(Schema.isInt(), Schema.isBetween({ minimum: 1, maximum: 50 })).annotate({ description: "At most this many events, 1 to 50." })),
  page: Schema.optionalKey(described("The nextPageToken of the previous answer, for the next page.").check(Schema.isMinLength(1))),
}

/** Google's names for arguments olai does not accept: present at all, the call is refused. */
export const refused = (...names: ReadonlyArray<string>): Record<string, Schema.optionalKey<typeof Schema.Never>> =>
  Object.fromEntries(names.map((one) => [one, Schema.optionalKey(Schema.Never)]))

const optional = <A>(key: string, value: A | undefined): Record<string, A> => value === undefined ? {} : { [key]: value }

export const readTools = [
  tool({
    name: "calendar_list",
    title: "List calendars",
    description: "List the person's Google calendars: id (an email address), title, description and time zone.",
    schema: Schema.Struct({}),
    mutates: false,
    google: "list_calendars",
    accepts: READ_CALENDARS,
    args: () => ({}),
  }),
  tool({
    name: "calendar_events",
    title: "List calendar events",
    description: `List events on one calendar, optionally between two times and matching words, up to 50 a call. Without a start Google begins at now, and without an end it covers seven days. For an open-ended search by topic use google_calendar_search. ${TIMES}`,
    schema: Schema.Struct({
      calendar: fields.calendar,
      start: Schema.optionalKey(fields.time("The lower bound: events starting at or after it")),
      end: Schema.optionalKey(fields.time("The upper bound: events starting before it")),
      zone: fields.zone,
      text: Schema.optionalKey(described("Words every matching event holds in its title, description, place or guests.").check(Schema.isPattern(/\S/))),
      order: Schema.optionalKey(Schema.Literals(["startTime", "startTimeDesc", "lastModified"]).annotate({ description: "startTime (earliest first), startTimeDesc, or lastModified. Default: Google's own order." })),
      max: fields.max,
      page: fields.page,
      ...refused("eventType", "eventTypeFilter"),
    }),
    mutates: false,
    google: "list_events",
    accepts: READ_EVENTS,
    args: (input) => ({
      ...optional("calendarId", input.calendar),
      ...optional("startTime", input.start),
      ...optional("endTime", input.end),
      ...optional("timeZone", input.zone),
      ...optional("fullText", input.text),
      ...optional("orderBy", input.order),
      ...optional("pageSize", input.max),
      ...optional("pageToken", input.page),
    }),
  }),
  tool({
    name: "calendar_event",
    title: "Read a calendar event",
    description: "Read one event: its title, times, place, text, organizer and guests. Google may ask the person first when the event belongs to somebody outside their organization.",
    schema: Schema.Struct({ calendar: fields.calendar, event: fields.event }),
    mutates: false,
    google: "get_event",
    accepts: READ_EVENTS,
    args: (input) => ({ eventId: input.event, ...optional("calendarId", input.calendar) }),
  }),
  tool({
    name: "calendar_search",
    title: "Search calendar events",
    description: "Search the person's primary calendar for events whose title, description or place hold the words, up to 50 a call. To list events by time, use google_calendar_events.",
    schema: Schema.Struct({
      text: described("The words to search for, case-insensitive.").check(Schema.isPattern(/\S/), Schema.isMaxLength(10240)),
      max: fields.max,
      page: fields.page,
    }),
    mutates: false,
    google: "search_events",
    accepts: READ_EVENTS,
    args: (input) => ({ query: input.text, ...optional("pageSize", input.max), ...optional("pageToken", input.page) }),
  }),
]
