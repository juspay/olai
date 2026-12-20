/**
 * The set, read forward: what is OWED.
 *
 * A day page asks what is on a day; this asks what has not happened yet and
 * should have. It is the same kind of question and the same kind of answer —
 * derived at view time, over every node in every outline, stored nowhere — so
 * it is built out of ./dates.ts rather than beside it
 * (https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/agenda.md, ratified 2026-08-12).
 *
 * ## No new field: `date` and the mark, read together
 *
 * The format already keeps the two questions apart — `date` says WHEN, a mark
 * says whether it is work — and an agenda is what they answer together:
 *
 *   - `date` and NO mark is an OCCURRENCE: a birthday, an appointment, a note
 *     pinned to a day. It can never be overdue, because a day passing is not a
 *     failure of a bullet. That is the crown rule of the format read once more
 *     (website/docs/format.md's Status): an unmarked node is not an unfinished one.
 *     It stays on its day page and in the calendar dots; it is not owed, so
 *     it is not on this page (`agenda-only-todo`).
 *   - `date` with `todo` or `doing` is DUE WORK — the only thing this page
 *     lists, and the only thing that can be late, because somebody said it was
 *     work and said when.
 *
 * A second `due` field beside `date` would have been two dates answering one
 * question, which is the disagreement the mirror shape exists to make
 * unrepresentable. So nothing here is stored and nothing here is written.
 *
 * ## Overdue is the next `blocked`
 *
 * {@link isOverdue} is spelled ONCE and read everywhere — the days above now on
 * the agenda's spine and the tone every date badge takes are one predicate, for the reason
 * blockedness is one predicate read at both ends of its arrow (./derive.ts): two
 * spellings would be two chances to disagree about what late work is. It is a
 * SECOND fact about a node and never a replacement for its mark, and `done`
 * extinguishes it by construction — a finished task is late at nothing.
 *
 * The one thing this reading needs that the set cannot give it is what day it
 * IS, so `today` is an argument at every entry point here. A clock in this
 * package would be a fact about the reader smuggled into a fact about the
 * directory — and a derivation whose answer changed with the machine it ran on.
 */

import { Schema } from "effect"

import { byDrawOrder, datedIn, DayGroup, groupedOn } from "./dates.ts"
import { dayAt, type Derived, unfinishedWork } from "./derive.ts"
import { keepingDated, type Selected } from "./filter.ts"
import { type RegularNode, Status } from "./node.ts"
import { type Dated, dayOf } from "./occasion.ts"

/**
 * Should this have happened by now?
 *
 * `overdue(n) ⇔ unfinishedWork(n) ∧ day(n.date) < today`, and the two halves
 * are both load-bearing. The MARK half is {@link unfinishedWork} — `todo` or
 * `doing`, the format's own Unfinished, asked of the node — rather
 * than `mark !== "done"`, which is the trap blockedness is written against
 * one file over: that spelling reads every plain dated bullet as work
 * somebody is late on, which is exactly what an occurrence is not. `doing` is
 * in (human, 2026-08-12: started-but-unfinished is the most honest yes to the
 * question this asks; the narrower todo-only reading was declined). The same
 * predicate decides which rows this page lists at all ({@link owedOn}): what
 * is owed and what is late are one spelling, not two.
 *
 * The DAY half is plain string comparison over the first ten characters, here
 * as everywhere — dates are text, and a `2026-08-10` put through an instant
 * comes back a datetime. BOTH SIDES go through {@link dayOf}, including the one
 * the caller supplies: this is the predicate the whole feature reads, so it
 * answers about a day whatever shape of ISO value it is handed rather than
 * relying on every caller to have trimmed one first. An instant for `today`
 * used to make work due TODAY read as late — `"2026-08-12" < "2026-08-12T09:00"`
 * is true, a prefix being less than what extends it — which is the one wrong
 * answer this comparison can give.
 *
 * Asked of the node's OWN record, which is what makes a mirror's row answer
 * with its target's date and its target's mark: a placement carries neither.
 */
export const isOverdue = (node: RegularNode, today: string): boolean => {
  if (node.date === undefined) return false
  return unfinishedWork(node) && dayOf(node.date) < dayOf(today)
}

/** One day ahead, and what is on it. The date is a HEADING here rather than a
 *  page — the day's own page is where it is read in full, note and finished
 *  work and all — so it travels as the text it will be printed and linked as. */
export const AgendaDay = Schema.Struct({
  date: Schema.String,
  groups: Schema.Array(DayGroup),
})
export type AgendaDay = typeof AgendaDay.Type

/**
 * What is owed, as the three stretches of ONE LINE: what has gone, now, and
 * what is coming.
 *
 * Three fields and no sections, and the difference between those two words is
 * the whole of `agenda-spine` (ruled 2026-08-18). The page that reads this used
 * to draw a box per field, which gave a task seventy-three days out the same
 * claim on a reader as one due on Monday. It draws a SPINE now — one continuous
 * line of time with now marked on it — so these three are where a day sits
 * relative to that mark, and not three headings.
 *
 * Which is why what has SLIPPED arrives as days, exactly as what is coming
 * does. It used to arrive as one flat list grouped by outline, which is the
 * shape a box wants: a day is where a node goes on the line, so late work has
 * to bring the day it was owed on with it.
 */
export const Agenda = Schema.Struct({
  /** The days that have gone and still owe something, oldest first. Every node
   *  on one of them is overdue, by construction ({@link behind}). */
  overdue: Schema.Array(AgendaDay),
  /** Dated work due today that is not finished — GROUPS rather than a day,
   *  because the page already knows which day today is and draws now on the
   *  line whether or not anything is owed on it. Occurrences stay on the day
   *  page; they are not work, so they are not here. */
  today: Schema.Array(DayGroup),
  /** The next days that have anything. Days with nothing are absent. */
  upcoming: Schema.Array(AgendaDay),
})
export type Agenda = typeof Agenda.Type

/**
 * How far ahead Upcoming looks: the next seven days that HAVE something, not
 * the next seven days.
 *
 * A count of populated days rather than a window of dates, and that is the
 * whole of the bound — a horizon in days would be date arithmetic, which this
 * package deliberately does not do (dates are text), and a horizon a reader
 * could configure would be a setting invented for a question nobody has asked
 * yet. What it costs is honest: a directory with something on every day shows a
 * week, and one with something once a month shows seven months. Both are "the
 * next few things", which is what an agenda is for.
 */
export const UPCOMING_DAYS = 7

/**
 * The agenda: one reading of the whole set, at `today`.
 *
 * The TRASH is out of it, and not by a rule of this module's: what is owed is
 * read out of the same bucketed walk a day page is (./dates.ts), and that walk
 * leaves archived nodes out for every reading built on it (ruled 2026-08-17,
 * human — what was put away is drawn on the trash page and nowhere else). It is
 * inherited rather than restated for the reason every other date question here
 * is: two spellings of "which nodes have days" would be two chances for the
 * agenda and the day page it links to to disagree about the same node.
 *
 * So a task put away after somebody scheduled it stops being owed. That is the
 * ruling in one sentence — archiving is a reader saying they are done looking
 * at something, and a page that went on asking them for it would be arguing.
 */
export const agendaOf = (derived: Derived, today: string): Agenda => ({
  overdue: behind(derived, today),
  // TODAY'S BUCKET IS ASKED FOR BY THE VALUE THE CALLER HANDED OVER, which is
  // what the bucketed walk this replaced did (`days.get(today)`) and is
  // deliberately not `dayOf(today)`. Every door sends a plain day (`@olai/web`'s
  // `clock.ts` mints one; the `owed` procedure carries it verbatim), so the two
  // spellings answer identically for everything anything sends — and where they
  // could differ, this one is what the reading has always answered. Normalising
  // it here would be a performance change quietly giving a different answer to a
  // question, which is the one thing this diff may not do.
  today: owedOn(derived, derived.byDay.get(today) ?? []),
  upcoming: aheadOf(derived, today),
})

/** Nothing to show, said once: an empty agenda is a page that says so, offers
 *  nothing to press and draws no line at all, and "empty" is the conjunction of
 *  the three halves rather than something a view should re-derive. */
export const nothingDue = (agenda: Agenda): boolean =>
  agenda.overdue.length === 0 &&
  agenda.today.length === 0 &&
  agenda.upcoming.length === 0

/**
 * How much is owed, in the two numbers a mark outside the page is drawn from.
 *
 * UPCOMING IS NOT COUNTED, and that is the whole of the shape: this answers
 * "is anything wrong as of today", and a task due next Tuesday is not news on
 * a Monday — a count that included it could never fall to nothing, which is a
 * mark nobody would read twice.
 */
export const Owed = Schema.Struct({
  /** Nodes in {@link Agenda.overdue}, across every outline it groups. */
  overdue: Schema.Number,
  /** Nodes in {@link Agenda.today}, the same way — dated `todo` and `doing`
   *  due today. Occurrences are not rows this section draws, so they are not
   *  in the count: a birthday is on today's PAGE and is nobody's owed work. */
  today: Schema.Number,
})
export type Owed = typeof Owed.Type

/**
 * ONE ROW of what is owed, as a list outside the page draws it.
 *
 * The count above answers "is anything wrong"; this answers WHICH, for the
 * column beside the page — a reader working in an outline should find out what
 * slipped without opening `/agenda`. Four facts and the mark, and nothing that
 * is only a page's business: no ancestry trail, no blockers, no rollup, no
 * line. What a reader presses is the NODE, so its id is here; what a row is
 * called is its title.
 *
 * A SECOND HALF OF THE READING rather than a second reading: {@link owedOf}'s
 * argument one shape over. A list that counted its rows its own way could
 * disagree with the number over it, so the two arrive together
 * ({@link OwedReading}) and are counted off one index.
 */
export const OwedRow = Schema.Struct({
  /** The node's id — what a press opens, and what a list says a row is. */
  id: Schema.String,
  /** The outline it lives in, verbatim. A row drawn away from its outline is
   *  the only place this is a fact a view can hold at all. */
  file: Schema.String,
  /** Its title, verbatim. */
  title: Schema.String,
  /** The day that made it owed, as stored — a bare day, or the instant a
   *  datetime names. Which side of today it is on is the reader's own
   *  arithmetic, against the day they are reading on, not a second field here. */
  date: Schema.String,
  /** Its mark, absent when it carries none — which an OWED row never is, since
   *  {@link unfinishedWork} is what put it here; the field is optional for the
   *  same reason `Situated.status` is, so one row shape reads the same in both
   *  places. */
  status: Schema.optional(Status),
})
export type OwedRow = typeof OwedRow.Type

/**
 * What is owed: the two counts, and the first rows behind them.
 *
 * THE SAME MESSAGE carries both, and that is the whole reason this shape
 * exists. A chip and a list fed by two subscriptions can disagree for a frame —
 * a count of two over one row, or a row under a door that says nothing is
 * wrong — and no amount of drawing carefully fixes a disagreement that arrives
 * already made. So the server answers once, from one read of one index, and
 * every face of the reading is a field of it.
 *
 * WIDENING `Owed` WAS THE OTHER OPTION and is the one declined: `Owed` is the
 * count itself, read by the rail, the phone's thumb bar and the reminder
 * circuit, and a `rows` field on it would put a list in the hands of three
 * readers that draw a dot or a number.
 */
export const OwedReading = Schema.Struct({
  ...Owed.fields,
  /** The first rows, oldest day first and today's after them — the spine's
   *  own order, capped at what the asker asked for
   *  ({@link OwedRequest.cap}). */
  rows: Schema.Array(OwedRow),
})
export type OwedReading = typeof OwedReading.Type

/**
 * What a reader ASKS to be told this — the day they are standing on, and
 * nothing else.
 *
 * The one thing this reading needs that the set cannot give it is what day it
 * IS (this file's own header), and since `vault-in-browser`'s PR 4 the reading
 * happens on the far side of a wire from the clock that knows. So the day
 * TRAVELS, and it is the reader's local one rather than the server's: the dates
 * in the files are what a person wrote down, so what counts as late is late
 * where they are standing (`@olai/web`'s `clock.ts` makes the same argument
 * about the tab that keeps it true past midnight).
 */
export const OwedRequest = Schema.Struct({
  /** The reader's own today, as the ISO text this format stores. */
  today: Schema.String,
  /** HOW MANY ROWS the asker can draw — the column's cap, sent rather than
   *  assumed, because the answer is a list and a server guessing how long a
   *  list somebody's sidebar can hold is a server deciding a layout.
   *
   *  It does not change what is COUNTED: the two numbers are the whole of what
   *  is owed, whether the asker has room for five rows or none. */
  cap: Schema.Int,
})
export type OwedRequest = typeof OwedRequest.Type

/**
 * When two readings owe the same thing, so the subscription carrying them can
 * stay quiet.
 *
 * It earns its place the way `./committing.ts`'s `samePending` does, one
 * member over: the server recomputes this on every published revision, and
 * almost every revision leaves the counts AND the rows exactly where they were
 * — somebody typing a character in an outline is not news about what is late.
 * DERIVED from the schema rather than written out, for that file's own reason:
 * a field added above would simply not be compared, and the failure mode of
 * that is a frame that is never sent.
 *
 * THE ROWS ARE COMPARED, and that is not a saving thrown away: a row's TITLE
 * can be edited while both counts stand still, and a list that kept the old
 * title until somebody's afternoon would be a list lying about a directory it
 * had been told had changed.
 */
export const sameOwedReading: (a: OwedReading, b: OwedReading) => boolean = Schema.toEquivalence(OwedReading)

/**
 * The counts, taken from an agenda that has already been read.
 *
 * It takes the ANSWER rather than the set, which is the point of it: a page
 * that counted its own rows a second way would be free to disagree with the
 * rows it had just drawn — the same argument {@link nothingDue} is spelled here
 * for, one predicate up.
 *
 * WHAT MARKS THE PAGE FROM OUTSIDE IT DOES NOT COME THROUGH HERE ANY MORE, and
 * that is {@link owedNow}'s whole subject: this one is for a caller with an
 * agenda in hand, and there is only one — the tests and the benchmark that hold
 * the two spellings to one answer. Nothing that ships reads an agenda for its
 * counts, because building one to count it is what `perf-agenda-history-walk`
 * was filed on.
 *
 * NODES rather than groups: a group is one outline's worth of them, and "3"
 * on a mark means three things are late, not three files are. The today
 * half is dated `todo` and `doing` only, the same as {@link Owed.today}:
 * occurrences are not rows this page draws, so they are not in the count.
 */
export const owedOf = (agenda: Agenda): Owed => ({
  overdue: datedInDays(agenda.overdue),
  today: datedIn(agenda.today),
})

/**
 * The counts, WITHOUT reading an agenda: what the mark outside the page prints.
 *
 * The two numbers are the whole of what a subscriber wanted, and getting them
 * out of {@link agendaOf} meant DRESSING every overdue node in the directory to
 * throw the dressing away — {@link ./dates.ts}'s `groupedOn` situates each row,
 * which is an ancestry walk, a mirror resolution and a rollup per node, for two
 * integers, per subscriber, per published revision (roadmap
 * `perf-agenda-history-walk`). Both numbers are ADDITIONS over an index the
 * patcher keeps here ({@link Derived.owedByDay}): the days that have gone,
 * added up, and today's own tally read off a key.
 *
 * WHICH IS A SECOND READING OF THE DIRECTORY, and it is worth saying plainly
 * rather than leaving for somebody to notice. {@link owedOf} above declines to
 * be one on purpose — a count taken off the agenda cannot disagree with the
 * agenda — and this one gives that up, because the structure that made
 * disagreement impossible also made the answer cost the page. What replaces it
 * is not an argument but a GATE: the two spellings are held to each other over
 * generated corpora and over a corpus of real writes, at every boundary either
 * of them can move on (`./occasion.test.ts`, `olai-plugin-journal`'s `owed.index.test.ts`),
 * and `./dates.bench.ts` divides one by the other. A house that keeps one
 * reading gets agreement for free; a house that keeps two has to prove it, and
 * the proof is the reason this is allowed to exist.
 *
 * THE SAME TWO BOUNDARIES the page has, and they are the same two lines of code:
 * what is LATE is the days strictly before {@link dayOf} of today, and TODAY is
 * the key the caller's own value names — deliberately not `dayOf(today)`, which
 * is {@link agendaOf}'s standing decision for that bucket and is argued there.
 */
export const owedNow = (derived: Derived, today: string): Owed => {
  const now = dayOf(today)
  let overdue = 0
  for (const [date, owed] of derived.owedByDay) {
    if (date >= now) break
    overdue += owed
  }
  return { overdue, today: derived.owedByDay.get(today) ?? 0 }
}

/**
 * The first `cap` owed rows — the same order the agenda's spine draws them in,
 * without building the page.
 *
 * OVERDUE FIRST, oldest day first, then today's: that is `behind`'s order and
 * `agendaOf`'s two halves, and it is the order a reader of the column is
 * reading time in. Within a day it is {@link ./dates.ts}'s `byDrawOrder` — the
 * agenda's own row order — so the two lists cannot disagree about which of two
 * rows on one day comes first.
 *
 * AN INDEX READ, and the bound is the cap rather than a promise. It walks
 * {@link Derived.owedByDay} — days that OWE something, in the index's order —
 * and each such day contributes at least one row, so it stops after at most
 * `cap` day lookups; today's bucket is read only while there is room left in
 * it. The days behind the answer are never visited, and no row is SITUATED: an
 * entry's ancestry, blockers and rollup cost an ancestry walk each, and this
 * list draws a title, a day and a dot (`perf-agenda-history-walk`'s reason for
 * the counts, read once more for the rows).
 *
 * THE ROWS ARE THE RAW RECORDS, so the one thing that is not here is anything
 * only a dressed entry has. `date` is the record's own — for an overdue row it
 * is always the `date` field, because a dated `done` belongs to finished work
 * and finished work is not owed ({@link unfinishedWork}).
 */
export const owedRows = (
  derived: Derived,
  today: string,
  cap: number,
): ReadonlyArray<OwedRow> => {
  const rows: Array<OwedRow> = []
  // A cap that is not a number draws nothing rather than everything: the
  // failure mode of reading `NaN` into the bounds below is a list of the whole
  // history, which is the one answer a cap exists to prevent.
  const want = Number.isFinite(cap) ? Math.max(0, Math.floor(cap)) : 0
  if (want === 0) return rows
  /** Take what one day owes, up to the room left. Answers whether the list is
   *  full, so the caller's walk stops rather than reading a day it cannot use. */
  const take = (date: string, own: ReadonlyArray<Dated> | undefined): boolean => {
    if (own === undefined) return false
    const owed: Array<Dated> = []
    for (const one of own) {
      if (unfinishedWork(one.at.node)) owed.push(one)
    }
    owed.sort(byDrawOrder)
    for (const one of owed) {
      if (rows.length >= want) return true
      const status = derived.status.get(one.at.node.id)
      rows.push({
        id: one.at.node.id,
        file: one.at.file,
        title: one.at.node.title,
        date: one.date,
        ...(status === undefined ? {} : { status }),
      })
    }
    return rows.length >= want
  }
  const now = dayOf(today)
  for (const date of derived.owedByDay.keys()) {
    if (date >= now) break
    if (take(date, derived.byDay.get(date))) return rows
  }
  // TODAY, BY THE VALUE THE CALLER HANDED OVER — {@link owedNow}'s own boundary,
  // read the same way, so a count and its rows are about one day.
  take(today, derived.byDay.get(today))
  return rows
}

/**
 * THE WHOLE READING: the counts and the rows, from one pass of the index.
 *
 * The two are separate functions above because they answer separate questions
 * and their costs are separate promises; they are put together here because a
 * caller that had to ask twice could be handed two readings of two revisions,
 * and what this shape exists for is that it cannot
 * ({@link OwedReading}).
 */
export const owedReading = (
  derived: Derived,
  today: string,
  cap: number,
): OwedReading => ({
  ...owedNow(derived, today),
  rows: owedRows(derived, today, cap),
})

/**
 * How many owed rows the answer did not carry — the other half of the cap.
 *
 * THE READING'S OWN ARITHMETIC, and here rather than in the column that prints
 * "N more on the agenda": it is a fact about this shape (`rows` is the first
 * {@link OwedRequest.cap} of exactly `overdue + today`), so a reader that had to
 * subtract for itself would be a second spelling of what `cap` means — and one
 * free to disagree with the counts beside it.
 *
 * No clamp: the rows ARE the first few of the two counts, so the difference is
 * nought at worst. A negative answer would mean a server that sent more rows
 * than it counted, which is the one thing this shape exists to make impossible.
 */
export const owedMore = (reading: OwedReading): number =>
  reading.overdue + reading.today - reading.rows.length

/**
 * The same agenda narrowed to what a query selected — every day of the line,
 * and today between them.
 *
 * The agenda is a page like the others, so the filter over it is
 * {@link keepingDated} applied to each of the three rather than a rule of its
 * own: one definition of what a filtered day-group list is, wherever one is
 * drawn (website/docs/search.md's "which pages filter").
 *
 * A DAY THAT HAS NOTHING LEFT LEAVES THE LINE, which is this module's own
 * standing rule read once more: a day is listed exactly when there is something
 * owed on it ({@link aheadOf}, {@link behind}), and a dot over no rows would be
 * the page promising a day the query found nothing on. THE SILENCES BETWEEN
 * DAYS ARE RECOMPUTED rather than narrowed, and they are recomputed because
 * they are not data: how long a wait is, is a fact about the days still drawn
 * (`@olai/web`'s spine), so taking a day out shortens the two gaps either side
 * of it into one longer one with no help from here.
 *
 * Nothing is re-derived: this is the answer {@link agendaOf} already gave, with
 * rows taken out of it. So what the mark beside the page counts (`owedOf`, over
 * the UNFILTERED reading) cannot be changed by somebody typing in a box — the
 * filter is a question about the open page, and what is owed is a fact about
 * the directory.
 */
export const keepingOwed = (
  agenda: Agenda,
  matched: Selected,
): Agenda => ({
  overdue: keepingDays(agenda.overdue, matched),
  today: keepingDated(agenda.today, matched),
  upcoming: keepingDays(agenda.upcoming, matched),
})

/** One half of the line, narrowed: every day's rows filtered, and a day left
 *  with none dropped. Dropped rather than kept empty because a day IS its
 *  reason for being on the line — and because the silence either side of it is
 *  drawn from the days that remain, so a day with nothing on it would leave the
 *  page claiming a wait that has nothing at either end of it. */
const keepingDays = (
  days: ReadonlyArray<AgendaDay>,
  matched: Selected,
): ReadonlyArray<AgendaDay> =>
  days.flatMap((day) => {
    const groups = keepingDated(day.groups, matched)
    return groups.length === 0 ? [] : [{ ...day, groups }]
  })

/** How many ROWS an agenda draws, over the whole line — what a filter bar
 *  counts, where {@link owedOf} counts what is NEWS. Upcoming is in this one
 *  and out of that one for the same reason it is drawn on the page and absent
 *  from the mark: a reader counting the rows in front of them is counting every
 *  row in front of them. */
export const owedIn = (agenda: Agenda): number =>
  datedInDays(agenda.overdue) + datedIn(agenda.today) +
  datedInDays(agenda.upcoming)

/** How many rows a run of DAYS draws — {@link datedIn} over the two halves of
 *  the line that arrive as days, said once because both halves ask it and a
 *  second `reduce` would be a second chance to count a group instead of a row. */
const datedInDays = (days: ReadonlyArray<AgendaDay>): number =>
  days.reduce((total, day) => total + datedIn(day.groups), 0)

/**
 * The days that have GONE and still owe something, oldest first.
 *
 * The mirror of {@link aheadOf}, and written beside it for that reason: the
 * spine puts every day on one line by its date, so what has slipped arrives as
 * days exactly as what is coming does.
 *
 * UNBOUNDED, where the far half stops at {@link UPCOMING_DAYS}: a horizon on
 * what is late would be a page quietly dropping the one answer no day page can
 * give. What bounds it in practice is the work — a directory owes as many late
 * days as somebody has let slip.
 *
 * A MIRROR contributes none, and that is the bucketed walk's rule rather than
 * one restated here — a mirror is a placement, and the format gives it no field
 * to carry a date or a mark, so a task that is late is late once however many
 * places it is shown.
 *
 * ONE ROW PER NODE falls out rather than being deduplicated: a record's two
 * dates are its `date` and a dated `done`, and a node whose mark is `done` is
 * not overdue — so a node here is here for its `date` and can be on no other
 * day of this half.
 *
 * A WALK OF THE DAYS THAT OWE SOMETHING, in the index's own key order, and
 * stopping at today ({@link Derived.owedByDay}). Two indexes replaced two
 * different walks here. The first was sorting every day the set has per read,
 * which {@link Derived.byDay}'s promised key order took away
 * (`perf-dates-index`); the second was VISITING every day that has gone —
 * three and a half thousand of them for a directory ten years into a daily
 * habit — to discover that all but a handful had nothing owed on them
 * (`perf-agenda-history-walk`). A day is in `owedByDay` exactly when
 * {@link owedOn} has something for it, so this walks the days it draws and no
 * others, and the day's own list is one lookup away for dressing them.
 *
 * The COUNT beside this page does not come through here at all any more
 * ({@link owedNow}): situating a row is an ancestry walk and a rollup, and two
 * integers are not worth one per late node in the directory.
 */
const behind = (
  derived: Derived,
  today: string,
): ReadonlyArray<AgendaDay> => {
  const gone: Array<AgendaDay> = []
  const now = dayOf(today)
  for (const date of derived.owedByDay.keys()) {
    if (date >= now) break
    // NOT `?? []`: a key of `owedByDay` is a key of `byDay` by construction,
    // and a day owing something whose bucket had gone would be an index the
    // patcher had let drift — which the differential is what catches, not a
    // fallback here that would draw an empty day instead.
    const groups = owedOn(derived, derived.byDay.get(date) as ReadonlyArray<Dated>)
    if (groups.length > 0) gone.push({ date, groups })
  }
  return gone
}

/**
 * What is OWED on one day: dated work that nobody has finished.
 *
 * {@link unfinishedWork} is the one spelling — so a dated bullet is not owed
 * any more than a finished task is. `done` never appears anywhere on this
 * page, and neither does an occurrence: the agenda answers what is owed, a
 * day page answers what is on the day (and what happened). A birthday on
 * today is on today's PAGE and not here; a node whose `done` is dated today
 * is on today's PAGE and not here either. The same filter draws every stretch
 * of the line, so the overdue count, the burning Agenda entry and the rows
 * one click away cannot disagree about what is owed.
 *
 * Filtered BEFORE the entries are situated, which is the cheap order: situating
 * is an ancestry walk and a rollup per node, and a day whose work is finished
 * would be paying both to have the answer thrown away.
 */
const owedOn = (
  derived: Derived,
  dated: ReadonlyArray<Dated>,
): ReadonlyArray<DayGroup> =>
  groupedOn(derived, dated.filter((one) => unfinishedWork(one.at.node)))

/**
 * The days after `today` that have something owed on them, ascending, bounded
 * by {@link UPCOMING_DAYS}.
 *
 * "Days with nothing do not appear" is asked with the SAME filter that draws
 * the day — a day is listed exactly when `owedOn` has something for it — rather
 * than with a nomination rule that could quietly disagree with it and leave a
 * heading over an empty section.
 *
 * IT STARTS AT TOMORROW rather than stepping there. This used to walk
 * {@link Derived.byDay} from its first key and `continue` over every day that
 * had already gone — a decade of daily notes skipped one at a time to reach the
 * seven days this answer is about, per subscriber, per published revision
 * (`perf-agenda-history-walk`). {@link Derived.days} is the same keys as an
 * array, so where to begin is a binary search ({@link dayAt}).
 *
 * THE GUARD STAYS, and it is not redundant: {@link dayAt} answers with the first
 * day NOT BEFORE `today`, which is `today` itself when the set has that day —
 * and today is not ahead. So the jump lands the walk at or just before its first
 * candidate and the comparison that was always here decides, unmoved, which is
 * what keeps this a change to where the walk STARTS and not to what it answers.
 */
const aheadOf = (
  derived: Derived,
  today: string,
): ReadonlyArray<AgendaDay> => {
  const ahead: Array<AgendaDay> = []
  for (let at = dayAt(derived.days, today); at < derived.days.length; at++) {
    const date = derived.days[at] as string
    if (date <= today) continue
    if (ahead.length === UPCOMING_DAYS) break
    const groups = owedOn(derived, derived.byDay.get(date) as ReadonlyArray<Dated>)
    if (groups.length > 0) ahead.push({ date, groups })
  }
  return ahead
}
