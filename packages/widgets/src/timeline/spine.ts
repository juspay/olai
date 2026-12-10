/**
 * THE LINE OF TIME, as arithmetic: which days are on it, in what order, what
 * lies between them, how far away each one feels, how faint it has gone, and
 * what a row's pill still has to say.
 *
 * One line with NOW MARKED ON IT, never three boxes: a task seventy-three days
 * out had the same claim on a reader as one due on Monday, and a heading that
 * vanishes on a clear day cannot say "nothing is due". So now is always a
 * place on the line, a day says how far away it feels, the wait between two
 * distant days is named, and the future recedes.
 *
 * Everything here is pure and total: text naming no real calendar day gets a
 * standing by plain comparison and simply says nothing about distance. The kit
 * stands alone, so the ink is `--wk-*` CUSTOM PROPERTIES with plain fallbacks
 * and never a palette the host has to hand in; the two colours that must be
 * MIXED — the fade past the last day and the ring around now — go through
 * `color-mix` over those same properties.
 */
import type { Item } from "../kit.ts"

/** Which side of now a day sits on. */
export type Standing = "late" | "today" | "ahead"

/** The ink the line and a day take at that distance: alarm above now, accent
 *  at it, then the future receding through ink and muted to rule. */
export type Shade = "alarm" | "accent" | "ink" | "muted" | "rule"

/** A day on the line: where it sits, how far it is, and what to call that. */
export interface Felt {
  readonly standing: Standing
  /** Whole calendar days from today — negative for a day that has gone, and
   *  absent for text naming no day, which can be compared but not counted. */
  readonly days: number | undefined
  /** The day itself, in words: `Mon, Aug 24`. */
  readonly calendar: string
  /** How far away it FEELS: `Today`, `Tomorrow`, `in 6 days`, `7 years ago`. */
  readonly distance: string | undefined
  /** How far the day has RECEDED, `1` near at hand down to {@link FURTHEST}. */
  readonly fade: number
  readonly shade: Shade
}

/** The silence between two days on the line. GAPS ARE CONTENT: a wait long
 *  enough to notice is called what it is, and takes room that grows with it. */
export interface Quiet {
  readonly days: number
  /** `two quiet weeks`, `6½ quiet years` — or nothing where the wait is too
   *  short to be worth a word. */
  readonly label: string | undefined
  /** How much room it takes, in rem. */
  readonly space: number
}

/** One day of the line: the day, how it is felt, the silence above it, the ink
 *  the line arrives wearing, and the rows owed on it. The last two are facts
 *  about the day BEFORE it, which is what a row drawing itself cannot see. */
export interface Rung {
  readonly date: string
  readonly felt: Felt
  readonly quiet: Quiet
  /** The shade the line already wears on reaching this rung — absent at the
   *  top, where it fades in out of nothing. */
  readonly from: Shade | undefined
  readonly items: ReadonlyArray<Item>
}

/** Which side of now a run of days is on, said once over the run. */
const BAND: Record<Standing, string> = { late: "Earlier", today: "Today", ahead: "Later" }

/** One thing a day draws against the line: a row, or the mark for now. */
export type TimeRow =
  | { readonly kind: "item"; readonly item: Item
      /** What the row says about when it is: its own clock, else how far away its day feels, else nothing. */
      readonly when: string
      /** How late it is, or what time it names. */
      readonly pill?: string }
  | { readonly kind: "now"; readonly when: string }

/** One day of the line as it is drawn. */
export type TimeRung = Omit<Rung, "items"> & {
  /** `Earlier`, `Today` or `Later`, on the day that opens a run of days on one side of now. */
  readonly band?: string
  /** What the day draws, in order; on today the mark for now stands at their head. */
  readonly rows: ReadonlyArray<TimeRow>
}
export interface TimeLine { readonly rungs: ReadonlyArray<TimeRung> }

/** How faint the far future gets — a floor, because a row a reader cannot read
 *  is a row the page may as well not have drawn. */
const FURTHEST = 0.5
/** Within a week is NEAR: full ink, no fade. */
const NEAR = 7
/** Past eight weeks the line is down to its faintest ink. */
const FAR = 56
/** How fast the fade rolls off, per natural log of the distance past NEAR. */
const ROLLOFF = 5
/** The least room a silence ever takes, and the most. */
const QUIET_LEAST = 1
const QUIET_MOST = 5
/** The room above the FIRST day, which the line fades in over. */
const LEAD = 1.75
/** The average lengths a month and a year have when nobody says which one.
 *  Only ever divided by: a distance is already an exact count of days. */
const MONTH_DAYS = 30.436875
const YEAR_DAYS = 365.2425

const DAY_TEXT = 10
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const
const LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const
const DAY_SHAPE = /^(\d{4})-(\d{2})-(\d{2})/

interface Day {
  readonly year: number
  readonly month: number
  readonly day: number
}

/** The Gregorian rule, written out. */
const isLeap = (year: number): boolean => year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)

/** A real calendar day, or nothing: `2026-02-30` is day-shaped and is not a
 *  day, and a line that counted from it would say something untrue. */
const parsedDay = (value: string): Day | undefined => {
  const match = DAY_SHAPE.exec(value)
  if (match === null) return undefined
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12) return undefined
  const length = month === 2 && isLeap(year) ? 29 : LENGTHS[month - 1]!
  return day >= 1 && day <= length ? { year, month, day } : undefined
}

/**
 * A day as a plain count of days from a fixed point nobody names — Howard
 * Hinnant's `days_from_civil`, in integers. March is taken as the first month
 * so the leap day is the LAST day of the year, and days are counted in
 * 400-year eras of 146097 days, a cycle whose length is exact.
 *
 * The origin is arbitrary: the only thing anybody may do with two of these is
 * subtract them.
 */
const serialOf = ({ year, month, day }: Day): number => {
  const shifted = year - (month <= 2 ? 1 : 0)
  const era = Math.floor(shifted / 400)
  const yearOfEra = shifted - era * 400
  const dayOfYear = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1
  const dayOfEra = yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear
  return era * 146097 + dayOfEra
}

/** Whole days from one day to another, or nothing where either names no day. */
export const daysBetween = (from: string, to: string): number | undefined => {
  const start = parsedDay(from)
  const end = parsedDay(to)
  return start === undefined || end === undefined ? undefined : serialOf(end) - serialOf(start)
}

/** The day a time falls on: a slice, never a parse. `2026-09-08T14:00` is a
 *  day and a time joined by a `T`, or by the space a host may write instead. */
export const dayOf = (at: string): string => at.slice(0, DAY_TEXT)

/** The TIME a value names, `HH:MM`, or nothing for a plain day. */
export const timeOf = (at: string): string | undefined =>
  at.length > DAY_TEXT && (at[DAY_TEXT] === "T" || at[DAY_TEXT] === " ")
    ? at.slice(DAY_TEXT + 1, DAY_TEXT + 1 + "HH:MM".length)
    : undefined

/** Which weekday a day falls on, counted from Monday — Sakamoto's, which
 *  counts from Sunday, turned round. */
const WEEKDAY_OFFSETS = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4] as const
const weekdayOf = (day: Day): number => {
  const shifted = day.month < 3 ? day.year - 1 : day.year
  const sunday = (shifted + Math.floor(shifted / 4) - Math.floor(shifted / 100) +
    Math.floor(shifted / 400) + WEEKDAY_OFFSETS[day.month - 1]! + day.day) % 7
  return (sunday + 6) % 7
}

/** The day itself, in words: `Mon, Aug 24`. Three letters of each name — the
 *  most a day can spend before it reads as a date rather than as a place on a
 *  line. English, and deliberately not the machine's locale: these words sit
 *  beside ISO dates somebody typed by hand. */
const calendarOf = (date: string): string => {
  const parsed = parsedDay(date)
  if (parsed === undefined) return date
  return `${WEEKDAYS[weekdayOf(parsed)]!}, ${MONTHS[parsed.month - 1]!.slice(0, 3)} ${parsed.day}`
}

/** A magnitude in the largest unit that still reads: how many, of what, and
 *  whether it is one of them. `count` is text because half a month is `2½`. */
interface Span {
  readonly count: string
  readonly unit: "day" | "week" | "month" | "year"
  readonly one: boolean
}

const counted = (count: number, unit: Span["unit"]): Span => ({ count: String(count), unit, one: count === 1 })

/** The same, rounded to the nearest HALF and printed as one — `2½ months`,
 *  which is the resolution a person actually feels at that distance. */
const halved = (value: number, unit: Span["unit"]): Span => {
  const rounded = Math.round(value * 2) / 2
  const whole = Math.floor(rounded)
  return { count: rounded > whole ? `${whole}½` : String(whole), unit, one: rounded === 1 }
}

/** How far, in the unit a person would say it in: days under a fortnight, then
 *  weeks, then months past two of them, then years — so a directory dated in
 *  2019 is not told something is 2470 days away. */
const spanOf = (days: number): Span => {
  const away = Math.abs(days)
  if (away < 14) return counted(away, "day")
  if (away < 60) return counted(Math.round(away / 7), "week")
  if (away < 550) return halved(away / MONTH_DAYS, "month")
  return halved(away / YEAR_DAYS, "year")
}

/** A span, said: `1 day`, `6 days`, `2½ months`. */
const said = (span: Span): string => `${span.count} ${span.unit}${span.one ? "" : "s"}`

/** How far away a day feels, in its own voice. The days either side of now are
 *  NAMED rather than counted: "in 1 day" is a sentence nobody says. */
const distanceOf = (standing: Standing, days: number): string => {
  if (standing === "today") return "Today"
  if (days === 1) return "Tomorrow"
  if (days === -1) return "Yesterday"
  const span = spanOf(days)
  return days > 0 ? `in ${said(span)}` : `${said(span)} ago`
}

/** How faint a day is drawn: full ink out to a week, then a logarithmic
 *  roll-off. Rounded to two places, because a fade is an inline style and
 *  0.7834710 in the markup is noise a reader has to skip. */
const fadeOf = (standing: Standing, days: number): number => {
  if (standing !== "ahead" || days <= NEAR) return 1
  return Math.round(Math.max(1 - Math.log(days / NEAR) / ROLLOFF, FURTHEST) * 100) / 100
}

const shadeOf = (standing: Standing, days: number): Shade => {
  if (standing === "late") return "alarm"
  if (standing === "today") return "accent"
  return days <= NEAR ? "ink" : days <= FAR ? "muted" : "rule"
}

/** A day, felt from today. Total in both arguments. */
export const feltOn = (date: string, today: string): Felt => {
  const day = dayOf(date)
  const now = dayOf(today)
  const standing: Standing = day < now ? "late" : day > now ? "ahead" : "today"
  const days = daysBetween(now, day)
  return {
    standing,
    days,
    calendar: calendarOf(day),
    distance: days === undefined ? undefined : distanceOf(standing, days),
    // A day nobody could count to is drawn at the near end of the ramp: the
    // fade and the ink are how far away a day LOOKS, and looking as though it
    // were at hand is the reading that hides nothing.
    fade: days === undefined ? 1 : fadeOf(standing, days),
    shade: shadeOf(standing, days ?? 0),
  }
}

/** The numbers a silence writes as WORDS: a silence is prose beside the line,
 *  where a distance is a measurement, so the small counts are spelled and
 *  anything past them stays a numeral rather than becoming a paragraph. */
const NUMBERS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"] as const
const spelled = (span: Span): string => NUMBERS[Number(span.count)] ?? span.count

/**
 * A wait's magnitude, or nothing under a fortnight.
 *
 * It differs from {@link spanOf} in exactly ONE BAND and says so by handing
 * every other one back to it: a thirteen-day silence is two quiet weeks, where
 * a day thirteen days out is "in 13 days". A distance is counted from now and
 * somebody is planning against it; a wait is counted between two things and
 * nobody is, so it rounds to weeks sooner.
 */
const quietSpan = (days: number): Span | undefined => {
  const weeks = Math.round(days / 7)
  if (weeks < 2) return undefined
  return days < 60 ? counted(weeks, "week") : spanOf(days)
}

/** What a wait is called, or nothing: "one quiet week" is not a silence
 *  anybody notices, and a label per gap is the chrome this line is without —
 *  a gap that says nothing still says it, in the room it takes. */
const quietLabel = (days: number): string | undefined => {
  const span = quietSpan(days)
  return span === undefined ? undefined : `${spelled(span)} quiet ${span.unit}s`
}

/** How much room a wait takes. Log base two, so every doubling of the wait
 *  costs the same fixed step, clamped at both ends: seven years of silence
 *  reads as longer than two days without costing a screen. */
const spaceFor = (days: number): number =>
  Math.min(Math.max(0.75 + Math.log2(Math.max(days, 1)) * 0.6, QUIET_LEAST), QUIET_MOST)

/** The silence before a day, counted from the one before it. */
export const quietBetween = (from: string, to: string): Quiet => {
  const days = Math.max(daysBetween(dayOf(from), dayOf(to)) ?? 0, 0)
  return { days, label: quietLabel(days), space: spaceFor(days) }
}

/** How late something is, said the way a pill says it: `1 day late`. */
const lateness = (days: number): string => `${said(spanOf(days))} late`

/**
 * What a row's pill still has to say — or NOTHING, which is the answer for
 * most rows on the line.
 *
 * A day says its own date once, so a pill repeating it is a fact nobody asked
 * twice for. Two things the day cannot say survive: HOW LATE a row whose day
 * has gone is, and WHAT TIME a row with an instant on it names.
 *
 * It takes the DAY'S own reading rather than a second date to count from, so
 * the subtraction happens once per day instead of once per row.
 */
export const pillOn = (at: string, felt: Felt): string | undefined =>
  felt.standing === "late"
    ? (felt.days === undefined ? undefined : lateness(felt.days))
    : timeOf(at)

/**
 * The days of the line, in time order, each knowing what came before it.
 *
 * NOW IS ALWAYS ONE OF THEM, inserted between what has gone and what is
 * coming, so the dot is drawn on a day nothing is due on. What it is not drawn
 * on is a line with nothing on it at all: nothing waiting is a sentence the
 * page says in words, not an empty line of time.
 *
 * Items are bucketed by the DAY of their `at`, so a day and an instant on that
 * day are one rung, and read in time order within it.
 */
export const rungsOf = (items: ReadonlyArray<Item>, today: string): ReadonlyArray<Rung> => {
  if (items.length === 0) return []
  const now = dayOf(today)
  const byDay = new Map<string, Array<Item>>([[now, []]])
  for (const item of items) {
    if (item.at === undefined) continue
    const day = dayOf(item.at)
    const held = byDay.get(day)
    if (held === undefined) byDay.set(day, [item])
    else held.push(item)
  }
  const days = [...byDay.keys()].sort()
  // Each day felt ONCE: the ink a rung arrives wearing is the day above's,
  // read back off that day's own reading, which is what makes it the same
  // answer rather than a second chance to disagree with it.
  const felts = days.map((day) => feltOn(day, now))
  return days.map((day, index) => ({
    date: day,
    felt: felts[index]!,
    quiet: index === 0 ? { days: 0, label: undefined, space: LEAD } : quietBetween(days[index - 1]!, day),
    from: felts[index - 1]?.shade,
    items: (byDay.get(day) ?? []).slice().sort(byTime),
  }))
}

/** Time order within a day, the rows with no time of their own last: an
 *  instant says where it goes, and a plain day says only which day. */
const byTime = (one: Item, two: Item): number => {
  const first = timeOf(one.at ?? "") ?? "~"
  const second = timeOf(two.at ?? "") ?? "~"
  return first < second ? -1 : first > second ? 1 : 0
}

/**
 * THE LINE AS IT IS DRAWN: the days in order, each with the run it opens
 * (`Earlier`, `Today`, `Later`) and the rows it draws. Never a split of the
 * host's items into three boxes: a row's own clock, or how far away its day
 * feels, and how late it is are all settled here, so the drawing decides
 * nothing.
 */
export const lineOfTime = (items: ReadonlyArray<Item>, today: string): TimeLine => {
  const rungs = rungsOf(items, today)
  return {
    rungs: rungs.map((rung, index) => {
      const { items: held, ...day } = rung
      const rows = held.map((item): TimeRow => {
        const pill = pillOn(item.at ?? "", rung.felt)
        return { kind: "item", item, when: timeOf(item.at ?? "") ?? rung.felt.distance ?? "", ...(pill === undefined ? {} : { pill }) }
      })
      const band = index === 0 || rungs[index - 1]!.felt.standing !== rung.felt.standing ? BAND[rung.felt.standing] : undefined
      return {
        ...day,
        ...(band === undefined ? {} : { band }),
        rows: rung.felt.standing === "today" ? [{ kind: "now", when: "now" } satisfies TimeRow, ...rows] : rows,
      }
    }),
  }
}

/** A shade as a value a style attribute can hold. Absent is the ink of nothing
 *  at all, which is what the line is above its first day. */
export const inkOf = (shade: Shade | undefined): string => shade === undefined ? "transparent" : SHADES[shade]

const SHADES: Record<Shade, string> = {
  alarm: "var(--wk-alarm, #c0313f)",
  accent: "var(--wk-accent, #2f6f4f)",
  ink: "var(--wk-ink, #1b1b18)",
  muted: "var(--wk-ink-quiet, #5d5f57)",
  rule: "var(--wk-rule, #dbdbd4)",
}

/** The ring that makes NOW a place rather than a louder dot: the page's own
 *  paper first, so the line does not touch the dot, then the accent at a third
 *  of its strength. */
export const NOW_RING = `0 0 0 3px var(--wk-paper, #faf9f5), ` +
  `0 0 0 4px color-mix(in srgb, var(--wk-accent, #2f6f4f) 35%, transparent)`

/**
 * The stretch of line one rung paints: the ink it arrived wearing, becoming
 * its own by the time the day itself starts.
 *
 * The change happens ACROSS THE SILENCE, the one place where a gradient is
 * honest — a tone that shifted alongside a row would be saying something about
 * that row. Below the wait it is flat, so a day whose work runs to twenty rows
 * is one colour from its dot to its last line.
 */
export const lineOf = (rung: Pick<Rung, "from" | "felt" | "quiet">): string =>
  `linear-gradient(to bottom, ${inkOf(rung.from)} 0, ` +
  `${inkOf(rung.felt.shade)} ${rung.quiet.space}rem, ` +
  `${inkOf(rung.felt.shade)} 100%)`

/** The line running out past the last day anybody knows about: time does not
 *  stop where a list stops having anything to say about it. */
export const tailOf = (shade: Shade): string =>
  `linear-gradient(to bottom, ${inkOf(shade)}, transparent)`
