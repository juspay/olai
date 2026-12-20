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
  /** The chip on the **Now** row, and the owed rows under it: the list's own
   *  box, where `data-node-id` names a row and `data-when` is which side of
   *  now its day is on. Both are drawn by this row into the seat that row
   *  offers (`src/browser/agenda/entry.tsx`). */
  agendaRows: "agenda-rows",
  agendaRow: "agenda-row",
  /** "N more on the agenda" — drawn only when the cap left rows behind. */
  agendaMore: "agenda-more",
  /** The chevron that folds the list away, beside the door. */
  agendaFold: "agenda-fold",
  railCalendar: "rail-calendar",
  /** The phone's thumb bar door this row still draws: today's page. What is
   *  owed rides the **Now** button beside it, which the Now plugin draws out
   *  of the seat this row fills. */
  thumbToday: "thumb-today",
} as const

export type TestId = (typeof TESTID)[keyof typeof TESTID]

import type {} from "@olai/ui-primitives/testids.ts"
type OwnedTestIds = typeof TESTID
declare module "@olai/ui-primitives/testids.ts" {
  interface TestIdTables { readonly "plugins/journal": OwnedTestIds }
}
