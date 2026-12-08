/**
 * THE FAKE'S CALENDAR — an invented calendar, read and written the way
 * Google's Calendar tool pages say (`list_calendars`, `list_events`,
 * `get_event`, `search_events`, `create_event`, `update_event`,
 * `delete_event`), and asking first where Google's elicitation page says it
 * asks by default:
 *
 *   - a write that reaches other people (a guest added, an event that has
 *     guests changed) asks, offering the recipients, the event or the tool to
 *     be always allowed;
 *   - reading an event someone outside owns asks, offering its owner;
 *   - a delete always asks, offering only **Allow once** and **Don't allow**;
 *   - a private event of your own is added or changed with no question.
 *
 * Everything here is invented, from the docs' cast: `alice` on
 * `olai.example.com`, the day `2026-08-12`, `cabinets.md`. The one person
 * outside is on `example.org`, a domain reserved for examples.
 */

import type { Plan, ToolTable } from "./fake-mcp.ts"

const PRIMARY = "alice@olai.example.com"
const HOUSE = "house@olai.example.com"
const ZONE = "Europe/Zurich"
const OFFSET = "+02:00"

export interface Principal {
  readonly email: string
  readonly displayName?: string
  readonly self?: boolean
}

export interface Attendee {
  readonly email: string
  readonly self?: boolean
  readonly organizer?: boolean
  readonly responseStatus?: string
  readonly comment?: string
}

/** An event, in the fields Google's `Event` names that this fake uses. */
export interface FakeEvent {
  readonly id: string
  readonly status: string
  readonly summary: string
  readonly description?: string
  readonly location?: string
  readonly organizer: Principal
  readonly start: { readonly dateTime?: string; readonly date?: string; readonly timeZone: string }
  readonly end: { readonly dateTime?: string; readonly date?: string; readonly timeZone: string }
  readonly attendees?: ReadonlyArray<Attendee>
  /** Google's page of the event (`list_events`' "an absolute link to this
   *  event in the Google Calendar Web UI"). The seeded events carry none. */
  readonly htmlLink?: string
}

const at = (local: string) => ({ dateTime: `${local}${OFFSET}`, timeZone: ZONE })
const me: Principal = { email: PRIMARY, self: true }

/** The calendar every scenario starts from. */
const seedEvents = (): Map<string, FakeEvent[]> =>
  new Map([
    [PRIMARY, [
      { id: "measure-kitchen", status: "confirmed", summary: "measure the kitchen", description: "Widths for cabinets.md.", location: "house", organizer: me, start: at("2026-08-12T09:00:00"), end: at("2026-08-12T10:00:00") },
      {
        id: "cabinets-delivery", status: "confirmed", summary: "cabinets delivery", location: "house", organizer: me,
        start: at("2026-08-12T14:00:00"), end: at("2026-08-12T15:00:00"),
        attendees: [{ email: PRIMARY, self: true, organizer: true, responseStatus: "accepted" }, { email: "bob@olai.example.com", responseStatus: "needsAction" }],
      },
      {
        id: "joiner-visit", status: "confirmed", summary: "fitting with the joiner", location: "house", organizer: { email: "joiner@example.org" },
        start: at("2026-08-12T16:00:00"), end: at("2026-08-12T17:00:00"),
        attendees: [{ email: "joiner@example.org", organizer: true, responseStatus: "accepted" }, { email: PRIMARY, self: true, responseStatus: "needsAction" }],
      },
      { id: "worktop-quote", status: "confirmed", summary: "worktop quote", organizer: me, start: at("2026-08-13T11:00:00"), end: at("2026-08-13T11:30:00") },
    ]],
    [HOUSE, []],
  ])

const CALENDARS = [
  { id: PRIMARY, summary: PRIMARY, timeZone: ZONE },
  { id: HOUSE, summary: "House", description: "Work on the house", timeZone: ZONE },
]

const EVENTS = "https://www.googleapis.com/auth/calendar.events"
const EVENTS_READ = ["https://www.googleapis.com/auth/calendar", EVENTS, "https://www.googleapis.com/auth/calendar.events.readonly", "https://www.googleapis.com/auth/calendar.readonly"]
const LIST_READ = ["https://www.googleapis.com/auth/calendar", "https://www.googleapis.com/auth/calendar.readonly", "https://www.googleapis.com/auth/calendar.calendarlist", "https://www.googleapis.com/auth/calendar.calendarlist.readonly"]
const WRITE = ["https://www.googleapis.com/auth/calendar", EVENTS]

/** The local wall time of a start or end, `YYYY-MM-DDTHH:MM:SS`, for comparing. */
const localOf = (when: FakeEvent["start"]): string => (when.dateTime ?? `${when.date}T00:00:00`).slice(0, 19)

const text = (value: unknown): string | undefined => typeof value === "string" && value !== "" ? value : undefined
const number = (value: unknown): number | undefined => typeof value === "number" && Number.isInteger(value) ? value : undefined
const emails = (value: unknown): ReadonlyArray<string> =>
  Array.isArray(value) ? value.flatMap((one) => typeof one === "string" ? [one] : typeof one === "object" && one !== null && "email" in one && typeof one.email === "string" ? [one.email] : []) : []

const page = <A>(all: ReadonlyArray<A>, size: number, token: string | undefined) => {
  const from = Number(token ?? "0") || 0
  const slice = all.slice(from, from + size)
  return { slice, next: from + size < all.length ? String(from + size) : undefined }
}

/** What the fake records of a write: which tool, and the mailing it was asked for. */
export interface Notified {
  readonly tool: string
  readonly event: string
  readonly level: string
}

/** A short Markdown preview of an event, the kind Google's question shows. */
const preview = (event: { readonly summary: string; readonly start: FakeEvent["start"]; readonly guests: ReadonlyArray<string> }): string =>
  `**${event.summary}**  \n${localOf(event.start).replace("T", " · ").slice(0, 18)}${event.guests.length > 0 ? `  \n${event.guests.join(", ")}` : ""}`

/** The fake's calendar: its tools, and what a test reads back. */
export interface FakeCalendar {
  readonly tools: ToolTable
  /** The events a calendar holds now. */
  readonly events: (calendar?: string) => ReadonlyArray<FakeEvent>
  readonly notified: () => ReadonlyArray<Notified>
  /** Put one more event on a calendar (the primary one by default), as
   *  somebody else's invitation or another device's entry arriving. */
  readonly add: (event: FakeEvent, calendar?: string) => void
  /** Google asks before every listing of events, as its own rules may. */
  readonly askOnEveryList: () => void
  /** The next listings of events are answered with these, one each, in turn,
   *  whatever the calendar holds. */
  readonly answerListsWith: (...answers: ReadonlyArray<unknown>) => void
}

export const makeCalendar = (): FakeCalendar => {
  const calendars = seedEvents()
  const notified: Notified[] = []
  let created = 0
  let askList = false
  const listAnswers: unknown[] = []

  const listOf = (calendar: unknown): FakeEvent[] | undefined => calendars.get(text(calendar) ?? PRIMARY)
  const others = (event: FakeEvent): ReadonlyArray<string> => (event.attendees ?? []).filter((one) => one.self !== true).map((one) => one.email)
  const notFound: Plan = { run: () => ({ error: "Not Found: no such event on that calendar." }) }

  const tools: ToolTable = {
    list_calendars: {
      accepts: LIST_READ,
      plan: (args) => ({
        run: () => {
          const { slice, next } = page(CALENDARS, number(args["pageSize"]) ?? 100, text(args["pageToken"]))
          return { output: { calendars: slice, ...(next === undefined ? {} : { nextPageToken: next }) } }
        },
      }),
    },
    list_events: {
      accepts: EVENTS_READ,
      plan: (args) => ({
        ...(askList ? { ask: { message: "**List your events**", verb: "to list your events" } } : {}),
        run: () => {
          if (listAnswers.length > 0) return { output: listAnswers.shift() }
          const list = listOf(args["calendarId"])
          if (list === undefined) return { error: "Not Found: no such calendar." }
          const start = text(args["startTime"])?.slice(0, 19)
          const end = text(args["endTime"])?.slice(0, 19)
          const terms = (text(args["fullText"]) ?? "").toLowerCase().split(/\s+/).filter(Boolean)
          const matching = list
            .filter((event) => event.status !== "cancelled")
            .filter((event) => (start === undefined || localOf(event.start) >= start) && (end === undefined || localOf(event.start) < end))
            .filter((event) => terms.every((term) => [event.summary, event.description, event.location, ...(event.attendees ?? []).map((one) => one.email)].join(" ").toLowerCase().includes(term)))
            .sort((a, b) => (localOf(a.start) < localOf(b.start) ? -1 : 1))
          if (args["orderBy"] === "startTimeDesc") matching.reverse()
          const { slice, next } = page(matching, number(args["pageSize"]) ?? 100, text(args["pageToken"]))
          return { output: { summary: text(args["calendarId"]) ?? PRIMARY, timeZone: ZONE, events: slice, ...(next === undefined ? {} : { nextPageToken: next }) } }
        },
      }),
    },
    search_events: {
      accepts: EVENTS_READ,
      plan: (args) => ({
        run: () => {
          const query = text(args["query"])?.trim()
          if (query === undefined || query === "") return { error: "query must contain at least one non-whitespace character" }
          const terms = query.toLowerCase().split(/\s+/)
          const matching = (calendars.get(PRIMARY) ?? [])
            .filter((event) => terms.every((term) => [event.summary, event.description, event.location].join(" ").toLowerCase().includes(term)))
          const { slice, next } = page(matching, Math.min(number(args["pageSize"]) ?? 20, 50), text(args["pageToken"]))
          return { output: { events: slice, ...(next === undefined ? {} : { nextPageToken: next }) } }
        },
      }),
    },
    get_event: {
      accepts: EVENTS_READ,
      plan: (args) => {
        const event = listOf(args["calendarId"])?.find((one) => one.id === text(args["eventId"]))
        if (event === undefined) return notFound
        const outside = !event.organizer.email.endsWith("@olai.example.com")
        return {
          ...(outside ? { ask: { message: preview({ summary: event.summary, start: event.start, guests: [] }), owner: event.organizer.email, verb: "read events owned by this person" } } : {}),
          run: () => ({ output: event }),
        }
      },
    },
    create_event: {
      accepts: WRITE,
      plan: (args) => {
        const summary = text(args["summary"])
        const startTime = text(args["startTime"])
        const endTime = text(args["endTime"])
        if (summary === undefined || startTime === undefined || endTime === undefined) return { run: () => ({ error: "summary, startTime and endTime are required" }) }
        const guests = emails(args["attendees"])
        const allDay = args["allDay"] === true
        const zone = text(args["timeZone"]) ?? ZONE
        const when = (local: string) => allDay ? { date: local.slice(0, 10), timeZone: zone } : { dateTime: `${local.slice(0, 19)}${OFFSET}`, timeZone: zone }
        return {
          ...(guests.length > 0 ? { ask: { message: preview({ summary, start: when(startTime), guests }), audience: guests, verb: "for these recipients" } } : {}),
          run: () => {
            const list = listOf(args["calendarId"])
            if (list === undefined) return { error: "Not Found: no such calendar." }
            const event: FakeEvent = {
              id: `created-${++created}`,
              status: "confirmed",
              summary,
              ...(text(args["description"]) === undefined ? {} : { description: text(args["description"]) }),
              ...(text(args["location"]) === undefined ? {} : { location: text(args["location"]) }),
              organizer: me,
              start: when(startTime),
              end: when(endTime),
              // The page: on the primary calendar with another attendee, the
              // current user is added as an attendee too.
              ...(guests.length > 0 ? { attendees: [{ email: PRIMARY, self: true, organizer: true, responseStatus: "accepted" }, ...guests.map((email) => ({ email, responseStatus: "needsAction" }))] } : {}),
            }
            list.push(event)
            notified.push({ tool: "create_event", event: event.id, level: text(args["notificationLevel"]) ?? "ALL" })
            return { output: event }
          },
        }
      },
    },
    update_event: {
      accepts: WRITE,
      plan: (args) => {
        const list = listOf(args["calendarId"])
        const event = list?.find((one) => one.id === text(args["eventId"]))
        if (list === undefined || event === undefined) return notFound
        const added = emails(args["addedAttendees"])
        const reaching = [...others(event), ...added]
        return {
          ...(reaching.length > 0 ? { ask: { message: preview({ summary: text(args["summary"]) ?? event.summary, start: event.start, guests: reaching }), resource: event.id, verb: "for this event" } } : {}),
          run: () => {
            const removed = new Set(emails(args["removedAttendeeEmails"]))
            const zone = text(args["timeZone"]) ?? event.start.timeZone
            const allDay = args["allDay"] === true
            const when = (local: string | undefined, was: FakeEvent["start"]) =>
              local === undefined ? was : allDay ? { date: local.slice(0, 10), timeZone: zone } : { dateTime: `${local.slice(0, 19)}${OFFSET}`, timeZone: zone }
            const attendees = [...(event.attendees ?? []).filter((one) => !removed.has(one.email)), ...added.map((email) => ({ email, responseStatus: "needsAction" }))]
            const next: FakeEvent = {
              ...event,
              ...(text(args["summary"]) === undefined ? {} : { summary: text(args["summary"]) as string }),
              ...(text(args["description"]) === undefined ? {} : { description: text(args["description"]) }),
              ...(text(args["location"]) === undefined ? {} : { location: text(args["location"]) }),
              start: when(text(args["startTime"]), event.start),
              end: when(text(args["endTime"]), event.end),
              ...(attendees.length > 0 || event.attendees !== undefined ? { attendees } : {}),
            }
            list.splice(list.indexOf(event), 1, next)
            notified.push({ tool: "update_event", event: event.id, level: text(args["notificationLevel"]) ?? "ALL" })
            return { output: next }
          },
        }
      },
    },
    delete_event: {
      accepts: WRITE,
      plan: (args) => {
        const list = listOf(args["calendarId"])
        const event = list?.find((one) => one.id === text(args["eventId"]))
        if (list === undefined || event === undefined) return notFound
        return {
          ask: { message: preview({ summary: event.summary, start: event.start, guests: others(event) }), destructive: true, verb: "to delete this event" },
          run: () => {
            list.splice(list.indexOf(event), 1)
            notified.push({ tool: "delete_event", event: event.id, level: text(args["notificationLevel"]) ?? "ALL" })
            return { output: { ...event, status: "cancelled" } }
          },
        }
      },
    },
    respond_to_event: {
      accepts: WRITE,
      plan: (args) => {
        const list = listOf(args["calendarId"])
        const event = list?.find((one) => one.id === text(args["eventId"]))
        if (list === undefined || event === undefined) return notFound
        if (!event.attendees?.some((one) => one.self === true)) return { run: () => ({ error: "You are not an attendee of this event." }) }
        const status = text(args["responseStatus"])
        if (status === undefined || !["accepted", "tentative", "declined"].includes(status)) return { run: () => ({ error: `Invalid responseStatus: ${String(status)}` }) }
        return {
          run: () => {
            const comment = text(args["responseComment"])
            const answered: FakeEvent = {
              ...event,
              attendees: event.attendees?.map((one) => one.self === true ? { ...one, responseStatus: status, ...(comment === undefined ? {} : { comment }) } : one),
            }
            list.splice(list.indexOf(event), 1, answered)
            // respond_to_event's page: EXTERNAL_ONLY when the call says nothing.
            notified.push({ tool: "respond_to_event", event: event.id, level: text(args["notificationLevel"]) ?? "EXTERNAL_ONLY" })
            return { output: answered }
          },
        }
      },
    },
  }

  return {
    tools,
    /** The events a calendar holds now. */
    events: (calendar: string = PRIMARY): ReadonlyArray<FakeEvent> => calendars.get(calendar) ?? [],
    notified: (): ReadonlyArray<Notified> => notified,
    add: (event: FakeEvent, calendar: string = PRIMARY) => {
      calendars.get(calendar)?.push(event)
    },
    askOnEveryList: () => {
      askList = true
    },
    answerListsWith: (...answers) => {
      listAnswers.push(...answers)
    },
  }
}
