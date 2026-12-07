/**
 * THE AGENDA, FLATTENED — what is owed as a list of lines on one line of time.
 *
 * The widget kit's line of time takes items and reads the days off their own
 * `at` (`@olai/widgets`): which days there are, how far away each one feels,
 * where now sits among them, how long the silences between them were. So the
 * page's three stretches — what has slipped, what is on today, what is coming
 * — are not three sections to draw any more; they are the order the lines come
 * in, and the kit works the rest out.
 *
 * WHICH IS WHY THIS FILE IS SO SMALL, and it is worth saying what left with
 * `spine.ts`: the rungs, the silences, the ink a stretch of line arrives
 * wearing and the lead-in above the first day were all computed here and are
 * the kit's now, where the agent's own timeline widget gets them too.
 *
 * THE ORDER IS THE READING'S, not a sort: `@olai/format`'s `agendaOf` already
 * answers oldest-first across every outline, and a second ordering here would
 * be a second answer to "when is this owed".
 */
import type { Agenda, AgendaDay, DayEntry, Owed } from "@olai/format"

/** One day's rows, end to end — no file heading between them, which is the
 *  agenda's own decision about what a day on a line is made of. */
export const rowsOn = (day: AgendaDay): ReadonlyArray<DayEntry> =>
  day.groups.flatMap((group) => group.nodes)

/**
 * Every line the agenda holds, in time order: what slipped, then today's, then
 * what is coming.
 */
export const agendaRows = (agenda: Agenda): ReadonlyArray<DayEntry> => [
  ...agenda.overdue.flatMap(rowsOn),
  ...agenda.today.flatMap((group) => group.nodes),
  ...agenda.upcoming.flatMap(rowsOn),
]

/** ...and what is COMING: the lines on the days ahead, which the folded line
 *  says beside what is owed. */
export const comingIn = (agenda: Agenda): number =>
  agenda.upcoming.reduce((sum, day) => sum + rowsOn(day).length, 0)

/**
 * The two counts the agenda itself holds — the same arithmetic
 * `@olai/format`'s `owedNow` does over an index, read here off the answer the
 * part already has rather than asked a second way.
 */
export const owedIn = (agenda: Agenda): Owed => ({
  overdue: agenda.overdue.reduce((sum, day) => sum + rowsOn(day).length, 0),
  today: agenda.today.reduce((sum, group) => sum + group.nodes.length, 0),
})

/** The day a line is owed on, with any time cut off it — the kit buckets its
 *  rungs by exactly this, and the pill is what spends the time. */
export const dayOf = (entry: DayEntry): string => entry.date.slice(0, 10)

/** Is this line's day behind the reader's own today? The one predicate the
 *  part paints a line's tone from, and the one the pill's lateness agrees
 *  with. */
export const isLate = (entry: DayEntry, today: string): boolean => dayOf(entry) < today
