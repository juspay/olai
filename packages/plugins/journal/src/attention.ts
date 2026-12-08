/**
 * WHAT THE JOURNAL HANDS THE NOW PAGE — the owed rows for a day and the rows
 * on the days that follow it, as the `Attention` door's items: overdue first,
 * then due today, then what is coming, each linking to its row, in the words
 * the list under the **Now** row uses.
 *
 * ## Why what is COMING is in it
 *
 * The page's agent is asked to sort a day, and a day is not only what has gone
 * wrong with it: a thing due tomorrow at two is the reason a Tuesday afternoon
 * is already spoken for. So the rows of the next days that hold anything ride
 * in after the owed ones and inside the same cap — the same days the Agenda
 * part draws under **Today** (`@olai/format`'s `UPCOMING_DAYS` argues how far
 * that looks).
 *
 * NO NEW FIELD SAYS SO. Every item already carries the day it is about (`at`),
 * and "is this due by the day I am sorting" is arithmetic over that day and
 * this one — so the page marks what is coming and counts only what is due by
 * the day from the same field, rather than from a flag this door would have to
 * keep in step with the dates beside it.
 *
 * ## The cap is over the whole list
 *
 * One cap, not one each: a directory owing fifty things has nothing spare to
 * say about next week, and a directory owing none has room for all of it.
 * {@link ATTENTION_CAP} is the whole of what this door will ever hand over,
 * and `rest` counts what is OWED and not drawn — which is the line the sidebar
 * says in the same words, about the same number.
 */
import { type OwedReading, type OwedRow } from "@olai/format"
import type { AttentionReading } from "@olai/plugin-api/services"
import { feltOn } from "@olai/widgets"
import { PLAIN_CAP } from "olai-plugin-dashboard/contract"

/** How many rows the journal reads for the Now page, owed and coming
 *  together. */
export const ATTENTION_CAP = 50

/** One row as a line: its title, how far away its day is, and the day itself
 *  — which is what the page reads to say whether it is coming up. */
const lineOf = (row: OwedRow, day: string) => {
  const felt = feltOn(row.date, day)
  return {
    id: row.id,
    label: row.title,
    ...(felt.distance === undefined ? {} : { detail: felt.distance }),
    href: `/#${encodeURIComponent(row.id)}`,
    at: row.date,
    tone: felt.standing === "late" ? ("alarm" as const) : ("quiet" as const),
  }
}

export const agendaAttention = (
  owed: OwedReading,
  day: string,
  /** The rows of the days ahead, oldest first (`../readings.ts`'s `coming`) —
   *  empty where nothing is, which is most directories most days. */
  coming: ReadonlyArray<OwedRow> = [],
): AttentionReading => {
  const total = owed.overdue + owed.today
  const lines = [...owed.rows, ...coming].slice(0, ATTENTION_CAP)
  return {
    items: lines.map((row) => lineOf(row, day)),
    ...(total > PLAIN_CAP ? { rest: `${total - PLAIN_CAP} more on the agenda` } : {}),
  }
}
