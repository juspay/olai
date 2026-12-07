/**
 * WHAT THE JOURNAL HANDS THE NOW PAGE — the owed rows for a day, as the
 * `Attention` door's items: overdue first, then due today, each linking to its
 * row, in the words the sidebar's list under **Agenda** uses.
 */
import { feltOn, type OwedReading } from "@olai/format"
import { ATTENTION_PLAIN, type AttentionReading } from "@olai/plugin-api/services"

/** How many owed rows the journal reads for the Now page. */
export const ATTENTION_CAP = 50

export const agendaAttention = (owed: OwedReading, day: string): AttentionReading => {
  const total = owed.overdue + owed.today
  return {
    items: owed.rows.map((row) => {
      const felt = feltOn(row.date, day)
      return {
        id: row.id,
        label: row.title,
        ...(felt.distance === undefined ? {} : { detail: felt.distance }),
        href: `/#${encodeURIComponent(row.id)}`,
        at: row.date,
        tone: felt.standing === "late" ? "alarm" : "quiet",
      }
    }),
    ...(total > ATTENTION_PLAIN ? { rest: `${total - ATTENTION_PLAIN} more on the agenda` } : {}),
  }
}
