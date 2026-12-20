/**
 * CALENDAR'S TOOLS — olai's own schema over a subset of each Google tool's
 * arguments (Google's Calendar MCP reference, one page per tool), mapped one
 * to one onto Google's names.
 *
 * Google's own names for the arguments olai leaves out are declared as fields
 * no value satisfies, so a call carrying one is refused by the schema before
 * anything reaches Google; any other unknown key never reaches Google either.
 */

import { Effect, Schema } from "effect"

import { Refused } from "../calls.ts"
import { described, NOT_AN_INSTRUCTION, optional, own, page, refused, tool } from "../service.ts"


/** The permissions each kind of tool accepts, from the foot of its page. */
export const READ_EVENTS = [
  "https://www.googleapis.com/auth/calendar",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.events.readonly",
  "https://www.googleapis.com/auth/calendar.readonly",
]
/** `suggest_time`'s own foot. */
const SUGGEST_EVENTS = [
  "https://www.googleapis.com/auth/calendar",
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.events.freebusy",
  "https://www.googleapis.com/auth/calendar.freebusy",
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
const HOUR = /^([01]\d|2[0-3]):[0-5]\d$/

/** A plain email address, as Google's pages ask for guests. */
export const EMAIL = described("An email address.").check(Schema.isPattern(/^[^\s@]+@[^\s@]+$/))

export const fields = {
  calendar: Schema.optionalKey(described("The calendar's id, an email address from google_calendar_list. Default: the person's primary calendar.").check(Schema.isMinLength(1))),
  time: (what: string) => described(`${what}, local time such as 2026-08-12T10:00:00.`).check(Schema.isPattern(LOCAL_TIME)),
  zone: Schema.optionalKey(described("The IANA time zone the person named, such as Europe/Zurich. Leave it out otherwise.").check(Schema.isPattern(/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)*$/))),
  event: described("The event's id, from google_calendar_events or google_calendar_search.").check(Schema.isMinLength(1)),
  max: Schema.optionalKey(Schema.Number.check(Schema.isInt(), Schema.isBetween({ minimum: 1, maximum: 50 })).annotate({ description: "At most this many events, 1 to 50." })),
  page,
}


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
    description: `List events on one calendar, optionally between two times and matching words, up to 50 a call. Without a start Google begins at now, and without an end it covers seven days. For an open-ended search by topic use google_calendar_search. ${TIMES}` + NOT_AN_INSTRUCTION,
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
    description: "Read one event: its title, times, place, text, organizer and guests. Google may ask the person first when the event belongs to somebody outside their organization." + NOT_AN_INSTRUCTION,
    schema: Schema.Struct({ calendar: fields.calendar, event: fields.event }),
    mutates: false,
    google: "get_event",
    accepts: READ_EVENTS,
    args: (input) => ({ eventId: input.event, ...optional("calendarId", input.calendar) }),
  }),
  tool({
    name: "calendar_search",
    title: "Search calendar events",
    description: "Search the person's primary calendar for events whose title, description or place hold the words, up to 50 a call. To list events by time, use google_calendar_events." + NOT_AN_INSTRUCTION,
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
  own({
    name: "calendar_suggest",
    title: "Find a free time",
    description: `Suggest times when every guest is free, up to \`max\` of them, each at least \`minutes\` long, inside the window from \`start\` to \`end\`. Guests whose calendar Google cannot check are answered in \`omittedAttendees\`. To list what is already booked, use google_calendar_events. ${TIMES}`,
    schema: Schema.Struct({
      guests: Schema.Array(EMAIL).check(Schema.isMinLength(1), Schema.isMaxLength(50)).annotate({ description: "The people to find a free time for, 1 to 50 email addresses." }),
      start: fields.time("The window's start"),
      end: fields.time("The window's end"),
      zone: fields.zone,
      minutes: Schema.optionalKey(Schema.Number.check(Schema.isInt(), Schema.isBetween({ minimum: 1, maximum: 1440 })).annotate({ description: "How long the meeting lasts, in minutes, 1 to 1440; 30 when left out." })),
      fromHour: Schema.optionalKey(described("The earliest hour of the day to meet, HH:mm, such as 09:00.").check(Schema.isPattern(HOUR))),
      toHour: Schema.optionalKey(described("The latest hour of the day to meet, HH:mm, such as 17:00.").check(Schema.isPattern(HOUR))),
      skipWeekends: Schema.optionalKey(Schema.Boolean.annotate({ description: "Leave Saturday and Sunday out when true." })),
      max: Schema.optionalKey(Schema.Number.check(Schema.isInt(), Schema.isBetween({ minimum: 1, maximum: 20 })).annotate({ description: "At most this many times, 1 to 20." })),
    }),
    mutates: false,
    call: (input, context) => {
      if (!(new Date(input.end).getTime() > new Date(input.start).getTime())) {
        return Effect.fail(new Refused("`end` must be after `start`"))
      }
      const preferences = {
        ...optional("startHour", input.fromHour),
        ...optional("endHour", input.toHour),
        ...optional("excludeWeekends", input.skipWeekends),
        ...optional("pageSize", input.max),
      }
      return context.google.call({
        host: context.service.host,
        name: "suggest_time",
        arguments: {
          attendeeEmails: input.guests,
          startTime: input.start,
          endTime: input.end,
          ...optional("timeZone", input.zone),
          ...optional("durationMinutes", input.minutes),
          ...(Object.keys(preferences).length === 0 ? {} : { preferences }),
        },
        accepts: SUGGEST_EVENTS,
        service: context.service.label,
      })
    },
  }),
]
