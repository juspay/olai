/** Test ids drawn by the journal's browser half. Values stay unchanged across
 * the ownership move so existing scenarios remain the contract. */
export const TESTID = {
  calendar: "calendar",
  calendarRow: "calendar-row",
  calendarToday: "calendar-today",
  calendarTodayDate: "calendar-today-date",
  calendarToggle: "calendar-toggle",
  calendarDay: "calendar-day",
  calendarPrev: "calendar-prev",
  calendarNext: "calendar-next",
  dayPage: "day-page",
  dayMint: "day-mint",
  dayMintSaid: "day-mint-said",
  dayGroup: "day-group",
  dayNote: "day-note",
  dayNoteLink: "day-note-link",
  dayEmpty: "day-empty",
  /** The `/agenda` face that stands when the Now row is off. */
  agendaPage: "agenda-page",
  /** THE AGENDA PART on the Now page: the whole part, its one folded line,
   *  and the chevron that folds it. `data-folded` is which way it is. */
  agendaPart: "agenda-part",
  agendaPartLine: "agenda-part-line",
  agendaPartFold: "agenda-part-fold",
  agendaCount: "agenda-count",
} as const

export type TestId = (typeof TESTID)[keyof typeof TESTID]

import type {} from "@olai/ui-primitives/testids.ts"
type OwnedTestIds = typeof TESTID
declare module "@olai/ui-primitives/testids.ts" {
  interface TestIdTables { readonly "plugins/journal": OwnedTestIds }
}
