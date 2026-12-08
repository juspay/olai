/** The journal's two small derived readings. Page readings stay behind core's
 * narrow Ops.page door because they need the composed kind vocabulary; these
 * two are lookups over the vault revision the plugin already receives. */

import {
  type AgendaDay,
  agendaOf,
  datedAnswer,
  type DatedAnswer,
  type DatedRequest,
  type Derived,
  type OwedReading,
  type OwedRequest,
  type OwedRow,
  owedReading,
} from "@olai/format"

/** Which days in one month carry journal material. */
export const dated = (derived: Derived, request: DatedRequest): DatedAnswer =>
  datedAnswer(derived, request.month)

/**
 * What is overdue or due on the reader's day — and the first rows behind the
 * counts, which is what the column draws under the door.
 *
 * ONE ANSWER, from one read of the index: the number and the list over it are
 * fields of the same message, so no drawing decision can make them disagree
 * for a frame (`@olai/format`'s `OwedReading`). `cap` is the asker's, and it
 * bounds the rows only.
 */
export const owed = (derived: Derived, request: OwedRequest): OwedReading =>
  owedReading(derived, request.today, request.cap)

/**
 * WHAT IS COMING — the rows on the next days that hold anything, in the same
 * shape the owed rows arrive in.
 *
 * The Now page's agent is told what is waiting AND what is about to be, so it
 * can plan a day rather than only clear one; the days it reads are
 * `@olai/format`'s own `upcoming` (the next seven days that HAVE something —
 * `UPCOMING_DAYS` argues the count), so this list and the Agenda part cannot
 * disagree about what is ahead.
 *
 * ONE SHAPE for both halves, because they are one list to whoever reads them:
 * a row's `date` is the only thing that says which half it came from, and
 * that is a fact the reader already has to do arithmetic on.
 */
export const coming = (derived: Derived, today: string): ReadonlyArray<OwedRow> =>
  agendaOf(derived, today).upcoming.flatMap((day: AgendaDay) =>
    day.groups.flatMap((group) =>
      group.nodes.map((node) => ({
        id: node.shows.node.id,
        file: node.shows.file,
        title: node.shows.node.title,
        date: node.date,
        ...(node.status === undefined ? {} : { status: node.status }),
      }))
    )
  )
