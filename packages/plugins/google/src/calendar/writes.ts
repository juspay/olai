/**
 * CALENDAR'S WRITE TOOLS — add, change and delete an event, each marked as
 * mutating, over a subset of Google's arguments (the `create_event`,
 * `update_event` and `delete_event` pages).
 *
 * A new event may repeat or carry a video link; a changed one may gain a
 * video link, and a repeat is changed in Google Calendar. Not accepted:
 * attachments, reminders, visibility, colours, guest permissions,
 * availability and event types. olai asks the person nothing before a write,
 * and answers Google's question itself where Google asks.
 */

import { Schema } from "effect"

import { described, optional, refused, tool } from "../service.ts"
import { fields, TIMES } from "./tools.ts"

const WRITE = ["https://www.googleapis.com/auth/calendar", "https://www.googleapis.com/auth/calendar.events"]

const email = described("An email address.").check(Schema.isPattern(/^[^\s@]+@[^\s@]+$/))

/** WHO IS MAILED, in Google's own words and passed to Google unchanged. */
const notify = Schema.optionalKey(Schema.Literals(["ALL", "EXTERNAL_ONLY", "NONE"]).annotate({
  description: "Who Google mails about this change: ALL guests, EXTERNAL_ONLY (guests outside the person's organization), or NONE. Left out, Google mails every guest.",
}))


/** The event's own fields, shared by add and change. */
const eventFields = {
  calendar: fields.calendar,
  allDay: Schema.optionalKey(Schema.Boolean.annotate({ description: "A whole day or days: start on the first day, end on the day after the last, at midnight." })),
  zone: fields.zone,
  place: Schema.optionalKey(described("Where it happens.")),
  text: Schema.optionalKey(described("The event's description, plain text.")),
  notify,
}

const runs = "olai asks nothing before this call and answers Google's own question about it by itself, so it runs at once."

const NOT_ACCEPTED = refused(
  "recurrenceData", "addGoogleMeetUrl", "overrideReminders", "attachments", "addedAttachments", "removedAttachmentFileUrls",
  "googleMeetUrl", "visibility", "colorId", "guestPermissions", "availability", "eventType", "workingLocationProperties",
  "useDefaultReminders", "attendees", "attendeeEmails", "addedAttendees", "addedAttendeeEmails", "removedAttendeeEmails",
)
/** A change repeats only as Google stored it: a repeat is set on the add, and changed in Google Calendar. */
const UPDATE_NOT_ACCEPTED = { ...NOT_ACCEPTED, ...refused("repeat") }

const REPEAT = /^(RRULE|RDATE|EXDATE)[:;]/

export const writeTools = [
  tool({
    name: "calendar_create",
    title: "Add a calendar event",
    description: `Add an event, possibly repeating and with a Google Meet link. Guests are mailed an invitation unless \`notify\` says otherwise. A repeating event is best changed in Google Calendar: Google's pages do not say whether a later change touches one day or the whole series. ${runs} ${TIMES}`,
    schema: Schema.Struct({
      ...eventFields,
      title: described("The event's title.").check(Schema.isPattern(/\S/)),
      start: fields.time("When it starts"),
      end: fields.time("When it ends"),
      guests: Schema.optionalKey(Schema.Array(email).check(Schema.isMaxLength(50)).annotate({ description: "Guests' email addresses, at most 50." })),
      meet: Schema.optionalKey(Schema.Boolean.annotate({ description: "Add a Google Meet video link when true." })),
      repeat: Schema.optionalKey(Schema.Array(Schema.String.check(Schema.isPattern(REPEAT))).check(Schema.isMinLength(1), Schema.isMaxLength(5)).annotate({ description: "A repeat, as 1 to 5 RFC 5545 lines starting RRULE, RDATE or EXDATE, such as RRULE:FREQ=WEEKLY;COUNT=4; a later change to a repeating event is made in Google Calendar." })),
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
      ...optional("addGoogleMeetUrl", input.meet),
      ...optional("recurrenceData", input.repeat),
    }),
  }),
  tool({
    name: "calendar_update",
    title: "Change a calendar event",
    description: `Change an event: only the fields given change. A video link can be added; a repeat cannot be changed here, so change a repeating event in Google Calendar. Its guests are mailed about the change unless \`notify\` says otherwise. ${runs} ${TIMES}`,
    schema: Schema.Struct({
      ...eventFields,
      event: fields.event,
      title: Schema.optionalKey(described("The new title.").check(Schema.isPattern(/\S/))),
      start: Schema.optionalKey(fields.time("The new start; the event keeps its length if no end is given")),
      end: Schema.optionalKey(fields.time("The new end")),
      addGuests: Schema.optionalKey(Schema.Array(email).check(Schema.isMinLength(1), Schema.isMaxLength(50)).annotate({ description: "Guests to add, by email address." })),
      removeGuests: Schema.optionalKey(Schema.Array(email).check(Schema.isMinLength(1), Schema.isMaxLength(50)).annotate({ description: "Guests to remove, by email address." })),
      meet: Schema.optionalKey(Schema.Boolean.annotate({ description: "Add a Google Meet video link when true." })),
      ...UPDATE_NOT_ACCEPTED,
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
      ...optional("addGoogleMeetUrl", input.meet),
    }),
  }),
  tool({
    name: "calendar_delete",
    title: "Delete a calendar event",
    description: "Delete an event. It is deleted at once. Its guests are mailed unless `notify` says otherwise.",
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
