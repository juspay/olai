/**
 * The line's own arithmetic: which days are on it, in what order, what is
 * between them, and what each one says about itself.
 *
 * What is tested here is the ASSEMBLY — that now is always a place on the
 * line, that a rung knows the ink the line arrives wearing, that the gradient
 * a rung paints changes across the silence rather than across the rows — and
 * the WORDS, which are the page's own sentences and not something that moves
 * with a machine's locale.
 */
import { expect, test } from "bun:test"

import type { Item } from "../kit.ts"
import { feltOn, inkOf, lineOf, lineOfTime, pillOn, quietBetween, rungsOf } from "./spine.ts"

const TODAY = "2026-08-18"

/** One thing on a day. What the row IS is nobody's business here — the line is
 *  about days. */
const on = (at: string, id = at): Item => ({ id, label: "a thing", source: "Agenda", at })

test("now is always a place on the line, between what has gone and what is coming", () => {
  const rungs = rungsOf([on("2026-08-17"), on("2026-08-24")], TODAY)
  expect(rungs.map((rung) => rung.date)).toEqual(["2026-08-17", TODAY, "2026-08-24"])
  expect(rungs.map((rung) => rung.felt.standing)).toEqual(["late", "today", "ahead"])
})

test("today is on the line with nothing on it, which is the whole ruling", () => {
  // "Now is a place on the line, not a section that vanishes." One late thing
  // and a clear day still draws the dot.
  const rungs = rungsOf([on("2026-08-17")], TODAY)
  expect(rungs.map((rung) => rung.date)).toEqual(["2026-08-17", TODAY])
  expect(rungs.at(-1)!.items).toEqual([])
})

test("nothing waiting at all is no line, which the page says in words instead", () => {
  expect(rungsOf([], TODAY)).toEqual([])
})

test("each rung knows the ink the line arrives wearing, and the first wears none", () => {
  const rungs = rungsOf([on("2026-08-17"), on("2026-10-30")], TODAY)
  expect(rungs.map((rung) => rung.from)).toEqual([undefined, "alarm", "accent"])
  expect(rungs.map((rung) => rung.felt.shade)).toEqual(["alarm", "accent", "rule"])
})

test("the first rung is a lead-in and never a silence", () => {
  // There is no earlier day for it to be between, so it carries no label
  // however far back the oldest slipped thing is.
  const [first] = rungsOf([on("2019-11-05")], TODAY)
  expect(first!.quiet.label).toBeUndefined()
  expect(first!.quiet.days).toBe(0)
  expect(first!.quiet.space).toBeGreaterThan(0)
})

test("the silence before a day is the wait since the day above it", () => {
  const rungs = rungsOf([on("2026-08-24"), on("2026-09-06")], TODAY)
  // today → the 24th is six days and says nothing; the 24th → the 6th is
  // thirteen, which is two quiet weeks.
  expect(rungs[1]!.quiet).toMatchObject({ days: 6, label: undefined })
  expect(rungs[2]!.quiet).toMatchObject({ days: 13, label: "two quiet weeks" })
})

test("a rung's stretch of line changes across the SILENCE, then holds", () => {
  const [, , far] = rungsOf([on("2026-08-24"), on("2026-10-30")], TODAY)
  const painted = lineOf(far!)
  // From the day above's ink, to its own by the time the wait is over, and
  // flat from there — so a day with twenty rows on it is one colour all the
  // way down rather than a row-by-row fade.
  expect(painted).toContain(`${inkOf("ink")} 0`)
  expect(painted).toContain(`${inkOf("rule")} ${far!.quiet.space}rem`)
  expect(painted).toContain(`${inkOf("rule")} 100%`)
})

test("a day and an instant on that day are one rung, read in time order", () => {
  const [rung] = rungsOf([on(`${TODAY}T14:00`, "afternoon"), on(TODAY, "whenever"), on(`${TODAY}T09:30`, "morning")], TODAY)
  expect(rung!.items.map((item) => item.id)).toEqual(["morning", "afternoon", "whenever"])
})

test("the line as drawn opens each run of days once, and heads today with the mark for now", () => {
  const line = lineOfTime([on("2026-08-17"), on("2026-08-24"), on("2026-09-06")], TODAY)
  // Earlier, Today, Later: one band per run, never one per day.
  expect(line.rungs.map((rung) => rung.band)).toEqual(["Earlier", "Today", "Later", undefined])
  const today = line.rungs[1]!
  expect(today.rows.map((row) => row.kind === "now" ? "now" : row.item.id)).toEqual(["now"])
  expect(today.rows[0]).toEqual({ kind: "now", when: "now" })
})

test("a day with nothing due today still has a today rung holding only the mark for now", () => {
  const line = lineOfTime([on("2026-08-17")], TODAY)
  expect(line.rungs.map((rung) => rung.date)).toEqual(["2026-08-17", TODAY])
  expect(line.rungs.at(-1)!.rows).toEqual([{ kind: "now", when: "now" }])
})

test("a late row says how late, a timed row says its clock, and an untimed row says how far away its day is", () => {
  const line = lineOfTime([on("2026-08-17"), on(`${TODAY}T09:00`, "timed"), on(TODAY, "bare")], TODAY)
  const [late, today] = line.rungs
  expect(late!.rows).toEqual([{ kind: "item", item: on("2026-08-17"), when: "Yesterday", pill: "1 day late" }])
  expect(today!.rows.slice(1)).toEqual([
    { kind: "item", item: on(`${TODAY}T09:00`, "timed"), when: "09:00", pill: "09:00" },
    { kind: "item", item: on(TODAY, "bare"), when: "Today" },
  ])
})

test("nothing waiting at all is no line of time", () => {
  expect(lineOfTime([], TODAY)).toEqual({ rungs: [] })
})

test("a day says how far away it feels, in the unit a person would use", () => {
  const distance = (date: string): string | undefined => feltOn(date, TODAY).distance
  expect(distance(TODAY)).toBe("Today")
  expect(distance("2026-08-19")).toBe("Tomorrow")
  expect(distance("2026-08-17")).toBe("Yesterday")
  expect(distance("2026-08-24")).toBe("in 6 days")
  expect(distance("2026-09-08")).toBe("in 3 weeks")
  expect(distance("2026-10-30")).toBe("in 2½ months")
  expect(distance("2019-11-05")).toBe("7 years ago")
  // Text naming no calendar day can be compared but not counted, and saying
  // nothing is the only honest answer to "how far away".
  expect(distance("2026-02-30")).toBeUndefined()
})

test("a day says itself in words, never as the date it was stored as", () => {
  expect(feltOn("2026-08-24", TODAY).calendar).toBe("Mon, Aug 24")
  expect(feltOn("2026-10-30", TODAY).calendar).toBe("Fri, Oct 30")
  expect(feltOn("2019-11-05", TODAY).calendar).toBe("Tue, Nov 5")
  expect(feltOn(`${TODAY}T09:00`, TODAY).calendar).toBe("Tue, Aug 18")
})

test("the future recedes, and stops short of unreadable", () => {
  expect(feltOn("2026-08-24", TODAY).fade).toBe(1)
  expect(feltOn("2026-10-30", TODAY).fade).toBeLessThan(1)
  expect(feltOn("2030-10-30", TODAY).fade).toBe(0.5)
  expect(feltOn("2019-11-05", TODAY).fade).toBe(1)
})

test("a wait is named in weeks sooner than a distance is counted in them", () => {
  expect(quietBetween("2026-08-18", "2026-08-24").label).toBeUndefined()
  expect(quietBetween("2026-08-24", "2026-09-06").label).toBe("two quiet weeks")
  expect(quietBetween("2026-09-08", "2026-10-30").label).toBe("seven quiet weeks")
  expect(quietBetween("2026-01-01", "2026-05-01").label).toBe("four quiet months")
  expect(quietBetween("2019-11-05", "2026-08-18").label).toBe("seven quiet years")
  // A longer wait takes more room, and neither end of the ramp runs away.
  expect(quietBetween("2026-08-18", "2026-08-19").space).toBeLessThan(quietBetween("2026-08-18", "2026-09-19").space)
  expect(quietBetween("2019-11-05", "2026-08-18").space).toBeLessThanOrEqual(5)
})

test("the pill says HOW late a row is, or at what time it is, and otherwise nothing", () => {
  expect(pillOn("2026-08-17", feltOn("2026-08-17", TODAY))).toBe("1 day late")
  expect(pillOn("2026-07-28", feltOn("2026-07-28", TODAY))).toBe("3 weeks late")
  expect(pillOn(`${TODAY}T14:00`, feltOn(TODAY, TODAY))).toBe("14:00")
  expect(pillOn("2026-08-24", feltOn("2026-08-24", TODAY))).toBeUndefined()
  // A day the heading has already said, on a row the day cannot date: silence.
  expect(pillOn(TODAY, feltOn(TODAY, TODAY))).toBeUndefined()
})

test("a day says which side of now it is on, whatever shape its value is", () => {
  expect(feltOn("2026-08-16", TODAY).standing).toBe("late")
  expect(feltOn(TODAY, TODAY).standing).toBe("today")
  expect(feltOn("2026-08-20", TODAY).standing).toBe("ahead")
  // A datetime counts for its DAY at either end of it: the standing compares
  // days, never instants.
  expect(feltOn(`${TODAY}T09:00`, TODAY).standing).toBe("today")
  expect(feltOn("2026-08-17T23:50", TODAY).standing).toBe("late")
})

test("the distance is counted in whole days, and negative behind us", () => {
  expect(feltOn("2026-08-20", TODAY).days).toBe(2)
  expect(feltOn("2026-08-09", TODAY).days).toBe(-9)
  // Across a month, a year and a leap day, because a subtraction that walked
  // month lengths is exactly where those go wrong.
  expect(feltOn("2026-09-01", "2026-08-12").days).toBe(20)
  expect(feltOn("2028-03-01", "2028-02-28").days).toBe(2)
  expect(feltOn("2027-08-12", "2026-08-12").days).toBe(365)
})

test("a day behind us is said in the same magnitudes, in the past tense", () => {
  const distance = (date: string): string | undefined => feltOn(date, TODAY).distance
  expect(distance("2026-08-15")).toBe("3 days ago")
  expect(distance("2026-06-18")).toBe("2 months ago")
  // Halves carry all the way out, which is what keeps the last band from
  // flattening seven years and six and a half into one word.
  expect(distance("2020-02-18")).toBe("6½ years ago")
})

test("the ink ramps with the distance, from alarm above now out to rule", () => {
  // Everything behind now and everything inside a week is at full strength: a
  // week is the horizon a person plans against.
  expect(feltOn("2026-08-17", TODAY)).toMatchObject({ fade: 1, shade: "alarm" })
  expect(feltOn(TODAY, TODAY)).toMatchObject({ fade: 1, shade: "accent" })
  expect(feltOn("2026-08-24", TODAY)).toMatchObject({ fade: 1, shade: "ink" })
  // Then it rolls off, and the far future goes to the faintest ink there is.
  expect(feltOn("2026-09-06", TODAY)).toMatchObject({ fade: 0.8, shade: "muted" })
  expect(feltOn("2026-09-08", TODAY)).toMatchObject({ fade: 0.78, shade: "muted" })
  expect(feltOn("2026-10-30", TODAY)).toMatchObject({ fade: 0.53, shade: "rule" })
})

test("a value that names no calendar day is COMPARED, and never counted", () => {
  // `2026-02-30` is day-SHAPED and is not a day. What the shape promises is
  // that this stays total: the standing is still answerable by comparison, and
  // the distance says NOTHING rather than the "0 days ago" a zero would print
  // under a heading that had just said the day was late.
  const felt = feltOn("2026-02-30", TODAY)
  expect(felt.standing).toBe("late")
  expect(felt.days).toBeUndefined()
  expect(felt.distance).toBeUndefined()
  expect(felt.calendar).toBe("2026-02-30")
  // And it is drawn at the near end of the ramp rather than faded out of sight.
  expect(felt.fade).toBe(1)
  expect(felt.shade).toBe("alarm")
})

test("a silence under a fortnight says nothing, and the room one takes is clamped", () => {
  expect(quietBetween(TODAY, "2026-08-20").label).toBeUndefined()
  expect(quietBetween("2020-02-18", TODAY).label).toBe("6½ quiet years")
  const space = (from: string, to: string): number => quietBetween(from, to).space
  // Never linear: fifty days is not twenty-five times two days.
  expect(space(TODAY, "2026-10-07")).toBeLessThan(space(TODAY, "2026-08-20") * 4)
  // A day either way is the floor, and seven years is the ceiling — a silence
  // has to read as longer without costing a screen.
  expect(space(TODAY, TODAY)).toBe(1)
  expect(space("2019-11-05", TODAY)).toBe(5)
})

test("a thirteen-day silence is two weeks where a thirteen-day distance is days", () => {
  // The one place the two bandings differ, and it is deliberate: a distance is
  // counted from now and somebody is planning against it, a wait is counted
  // between two things and nobody is.
  expect(quietBetween(TODAY, "2026-08-31").label).toBe("two quiet weeks")
  expect(feltOn("2026-08-31", TODAY).distance).toBe("in 13 days")
})

test("a pill counts the day's own lateness, and prints a time without its seconds", () => {
  expect(pillOn("2019-11-05", feltOn("2019-11-05", TODAY))).toBe("7 years late")
  expect(pillOn("2026-08-15", feltOn("2026-08-15", TODAY))).toBe("3 days late")
  // Seconds and an offset are past the time of day and are not printed.
  expect(pillOn("2026-09-08T14:00:00-04:00", feltOn("2026-09-08", TODAY))).toBe("14:00")
})
