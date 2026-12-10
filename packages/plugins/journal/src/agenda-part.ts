/**
 * THE AGENDA, AS A VALUE — what is owed as one line of time, and the words the
 * part says when it is folded. No DOM: the page draws this, and a reader
 * outside it is handed the same thing.
 *
 * THE ORDER IS THE READING'S, not a sort: `@olai/format`'s `agendaOf` already
 * answers oldest-first across every outline, and a second ordering here would
 * be a second answer to "when is this owed".
 *
 * THIS FILE IMPORTS ONLY `@olai/format` AND `@olai/widgets`, never
 * `@olai/widgets/solid` and never anything under `browser/`: the journal's
 * server hands the same value to the `Attention` door that the page draws.
 */
import type { Agenda, AgendaDay, DayEntry, Owed } from "@olai/format"
import { feltOn, type Item, lineOfTime, type TimeLine } from "@olai/widgets"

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

/** The sentence, in the words the page's own sections are headed with — and
 *  never the word *due* for the today half, which is work on today rather than
 *  work that has slipped. Both numbers, whichever one the chip went on to
 *  print. */
export const phraseOf = (owed: Owed): string => {
  const late = owed.overdue > 0 ? [`${owed.overdue} overdue`] : []
  const on = owed.today > 0 ? [`${owed.today} due today`] : []
  return [...late, ...on].join(", ")
}

/** ...AND THE PART'S OWN ONE LINE, which says the same two numbers and one
 *  more: how much is COMING, which the row in the column has no room for and
 *  the part — being the whole agenda — does. `Nothing due` when the three are
 *  zero, said here rather than by the part so that the empty case and the
 *  full one are one sentence. */
export const partPhrase = (owed: Owed, coming: number): string => {
  const ahead = coming > 0 ? [`${coming} coming up`] : []
  const said = [...(phraseOf(owed) === "" ? [] : [phraseOf(owed)]), ...ahead].join(", ")
  return said === "" ? "Nothing due" : said
}

/**
 * One owed row as a line on the kit's line of time.
 *
 * `source` is empty on purpose: every other list on this page says which
 * source a line came from, because the page mixes them; these lines are all
 * one source's and the part's own heading has already said which. The kit
 * draws no source element at all for an empty one.
 *
 * AND NO `href`, which is the old page's own reading of what an owed row is:
 * the line is the thing to be done, and the way to where it lives is the
 * `•••`'s **Zoom in**, as it has always been. A line that were a link would
 * also be a link a finger is held on — and holding one is the phone's only
 * door to that menu (`olai-plugin-outlines`' `menu/door.ts` leaves a link to
 * the browser), so the row would lose its verbs to gain a second way to the
 * node.
 *
 * THE `data-` FACTS ARE THE ROW'S OWN, passed through the kit untouched, so
 * what a row says about itself here is what it says in an outline and on a
 * day's page: which node, which file, what mark it carries, and what is in its
 * way.
 */
const lineOf = (row: DayEntry, today: string): Item => {
  const node = row.shows.node
  const trail = row.trail.map((one) => one.node.title).join(" › ")
  const blocked = row.blocked.map((one) => one.at.node.id).join(" ")
  return {
    id: node.id,
    label: node.title,
    source: "",
    at: row.date,
    tone: feltOn(row.date, today).standing === "late" ? "alarm" : "quiet",
    ...(trail === "" ? {} : { trail }),
    data: {
      // The suite finds a node by this pair wherever one is drawn, so the part
      // is a page of nodes to it rather than a fourth thing to learn.
      testid: "node",
      "node-id": node.id,
      file: row.shows.file,
      ...(row.status === undefined ? {} : { status: row.status }),
      ...(blocked === "" ? {} : { blocked }),
    },
  }
}

/** The Agenda part as a value: what the page's part draws, folded and unfolded. */
export type AgendaPart = { readonly said: string; readonly line: TimeLine }
/** The rows as the kit's line of time. */
export const lineFor = (rows: ReadonlyArray<DayEntry>, today: string): TimeLine =>
  lineOfTime(rows.map((row) => lineOf(row, today)), today)
/** The part's one line: what is owed and what is coming. */
export const agendaSaid = (agenda: Agenda): string => partPhrase(owedIn(agenda), comingIn(agenda))
/** The Agenda part as a value: what the page's part draws, folded and unfolded. */
export const agendaPartOf = (agenda: Agenda, today: string): AgendaPart =>
  ({ said: agendaSaid(agenda), line: lineFor(agendaRows(agenda), today) })
