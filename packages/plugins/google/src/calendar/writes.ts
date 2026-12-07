/**
 * CALENDAR'S WRITE TOOLS — add, change and delete an event, each marked as
 * mutating, over a subset of Google's arguments (the `create_event`,
 * `update_event` and `delete_event` pages).
 *
 * Not accepted: repeats, attachments, video links, reminders, visibility,
 * colours, guest permissions, availability and event types. olai asks the
 * person nothing of its own before a write; Google asks where its rules say,
 * which is what these descriptions tell an agent to expect.
 */

import { Schema } from "effect"

import { tool } from "../service.ts"
import { fields, refused, TIMES } from "./tools.ts"

const WRITE = ["https://www.googleapis.com/auth/calendar", "https://www.googleapis.com/auth/calendar.events"]

const described = (description: string) => Schema.String.annotate({ description })
const email = described("An email address.").check(Schema.isPattern(/^[^\s@]+@[^\s@]+$/))

/** WHO IS MAILED, in Google's own words and passed to Google unchanged. */
const notify = Schema.optionalKey(Schema.Literals(["ALL", "EXTERNAL_ONLY", "NONE"]).annotate({
  description: "Who Google mails about this change: ALL guests, EXTERNAL_ONLY (guests outside the person's organization), or NONE. Left out, Google mails every guest.",
}))

const optional = <A>(key: string, value: A | undefined): Record<string, A> => value === undefined ? {} : { [key]: value }

/** The event's own fields, shared by add and change. */
const eventFields = {
  calendar: fields.calendar,
  allDay: Schema.optionalKey(Schema.Boolean.annotate({ description: "A whole day or days: start on the first day, end on the day after the last, at midnight." })),
  zone: fields.zone,
  place: Schema.optionalKey(described("Where it happens.")),
  text: Schema.optionalKey(described("The event's description, plain text.")),
  notify,
}

const asks = "olai asks nothing before this call. Google may ask the person first, by its own rules: it does when the event has or gains guests, and the call then refuses with a sentence; call again with the same arguments once the person has answered on the Google line in olai's Plugins panel. If the person says no, do not try another way."

const NOT_ACCEPTED = refused(
  "recurrenceData", "overrideReminders", "attachments", "addedAttachments", "removedAttachmentFileUrls", "addGoogleMeetUrl",
  "googleMeetUrl", "visibility", "colorId", "guestPermissions", "availability", "eventType", "workingLocationProperties",
  "useDefaultReminders", "attendees", "attendeeEmails", "addedAttendees", "addedAttendeeEmails", "removedAttendeeEmails",
)

export const writeTools = [
  tool({
    name: "calendar_create",
    title: "Add a calendar event",
    description: `Add an event. Guests are mailed an invitation unless \`notify\` says otherwise. ${asks} ${TIMES}`,
    schema: Schema.Struct({
      ...eventFields,
      title: described("The event's title.").check(Schema.isPattern(/\S/)),
      start: fields.time("When it starts"),
      end: fields.time("When it ends"),
      guests: Schema.optionalKey(Schema.Array(email).check(Schema.isMaxLength(50)).annotate({ description: "Guests' email addresses, at most 50." })),
      ...NOT_ACCEPTED,
    }),
    mutates: true,
    google: "create_event",
    accepts: WRITE,
    args: (input) => ({
      summary: input.title,
      startTime: input.start,
      endTime: input.end,
      ...optional("calendarId", input.calendar),
      ...optional("allDay", input.allDay),
      ...optional("timeZone", input.zone),
      ...optional("location", input.place),
      ...optional("description", input.text),
      ...optional("attendees", input.guests?.map((address) => ({ email: address }))),
      ...optional("notificationLevel", input.notify),
    }),
  }),
  tool({
    name: "calendar_update",
    title: "Change a calendar event",
    description: `Change an event: only the fields given change. Its guests are mailed about the change unless \`notify\` says otherwise. ${asks} ${TIMES}`,
    schema: Schema.Struct({
      ...eventFields,
      event: fields.event,
      title: Schema.optionalKey(described("The new title.").check(Schema.isPattern(/\S/))),
      start: Schema.optionalKey(fields.time("The new start; the event keeps its length if no end is given")),
      end: Schema.optionalKey(fields.time("The new end")),
      addGuests: Schema.optionalKey(Schema.Array(email).check(Schema.isMinLength(1), Schema.isMaxLength(50)).annotate({ description: "Guests to add, by email address." })),
      removeGuests: Schema.optionalKey(Schema.Array(email).check(Schema.isMinLength(1), Schema.isMaxLength(50)).annotate({ description: "Guests to remove, by email address." })),
      ...NOT_ACCEPTED,
    }),
    mutates: true,
    google: "update_event",
    accepts: WRITE,
    args: (input) => ({
      eventId: input.event,
      ...optional("calendarId", input.calendar),
      ...optional("summary", input.title),
      ...optional("startTime", input.start),
      ...optional("endTime", input.end),
      ...optional("allDay", input.allDay),
      ...optional("timeZone", input.zone),
      ...optional("location", input.place),
      ...optional("description", input.text),
      ...optional("addedAttendees", input.addGuests?.map((address) => ({ email: address }))),
      ...optional("removedAttendeeEmails", input.removeGuests),
      ...optional("notificationLevel", input.notify),
    }),
  }),
  tool({
    name: "calendar_delete",
    title: "Delete a calendar event",
    description: "Delete an event. Google always asks the person first, offering only Allow once and Don't allow; the call refuses with a sentence until they answer on the Google line in olai's Plugins panel, then call again with the same arguments. Its guests are mailed unless `notify` says otherwise.",
    schema: Schema.Struct({ calendar: fields.calendar, event: fields.event, notify }),
    mutates: true,
    google: "delete_event",
    accepts: WRITE,
    args: (input) => ({ eventId: input.event, ...optional("calendarId", input.calendar), ...optional("notificationLevel", input.notify) }),
  }),
  tool({
    name: "calendar_respond",
    title: "Answer a calendar invitation",
    description: "Answer an invitation as accepted, tentative or declined, with an optional comment for the organizer. Google mails only the guests outside your organization unless `notify` says otherwise.",
    schema: Schema.Struct({
      calendar: fields.calendar,
      event: fields.event,
      answer: Schema.Literals(["accepted", "tentative", "declined"]).annotate({ description: "accepted, tentative or declined." }),
      comment: Schema.optionalKey(Schema.String.check(Schema.isMinLength(1)).annotate({ description: "A note to the organizer, shown with your answer." })),
      notify: Schema.optionalKey(Schema.Literals(["ALL", "EXTERNAL_ONLY", "NONE"]).annotate({
        description: "Who Google mails about your answer: ALL guests, EXTERNAL_ONLY (guests outside your organization) or NONE. EXTERNAL_ONLY when left out.",
      })),
    }),
    mutates: true,
    google: "respond_to_event",
    accepts: WRITE,
    args: (input) => ({
      eventId: input.event,
      responseStatus: input.answer,
      ...optional("calendarId", input.calendar),
      ...optional("responseComment", input.comment),
      ...optional("notificationLevel", input.notify),
    }),
  }),
]
