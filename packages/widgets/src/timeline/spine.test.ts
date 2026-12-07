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
import { feltOn, inkOf, lineOf, pillOn, quietBetween, rungsOf, splitAt } from "./spine.ts"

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

test("now stands among today's rows where the host holds the clock, and above them otherwise", () => {
  const rows = [on(`${TODAY}T08:40`, "quote"), on(`${TODAY}T14:00`, "tiler"), on(TODAY, "whenever")]
  const [gone, coming] = splitAt(rows, `${TODAY}T09:14`)
  expect([gone.map((item) => item.id), coming.map((item) => item.id)]).toEqual([["quote"], ["tiler", "whenever"]])
  // A host with no clock knows only the day, so the mark heads the day rather
  // than claiming a place inside it.
  expect(splitAt(rows, TODAY)[0]).toEqual([])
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
