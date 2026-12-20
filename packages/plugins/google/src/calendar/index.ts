/**
 * GOOGLE CALENDAR, as one service of this plugin: its tool server and the
 * permissions olai asks for it.
 *
 * `calendar.events` is the one the three write tools need, and the event read
 * tools accept it too; `calendar.calendarlist.readonly` is what
 * `list_calendars` accepts without write access. Each tool page lists the
 * permissions it accepts at its foot (Google's Calendar MCP reference).
 */

import type { Service } from "../service.ts"
import { readTools } from "./tools.ts"
import { writeTools } from "./writes.ts"

export const EVENTS = "https://www.googleapis.com/auth/calendar.events"
export const CALENDAR_LIST = "https://www.googleapis.com/auth/calendar.calendarlist.readonly"

export const calendar: Service = {
  word: "calendar",
  label: "Calendar",
  host: "calendarmcp",
  permissions: [EVENTS, CALENDAR_LIST],
  tools: [...readTools, ...writeTools],
}
