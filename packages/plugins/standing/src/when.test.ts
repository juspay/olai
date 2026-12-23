import { expect, test } from "bun:test"

import { countBetween, latestAtOrBefore, LOCAL, nextAfter, parseWhen, printWhen, type Wall, type When, type Zone } from "./when.ts"

/** A local instant, as the server machine reads its own wall clock. August
 *  and September carry no clock change in any zone a runner sits in. */
const local = (year: number, month: number, day: number, hour = 0, minute = 0): number =>
  new Date(year, month - 1, day, hour, minute).getTime()

const rule = (text: string): When => {
  const parsed = parseWhen(text)
  if (parsed === undefined) throw new Error(`not a rule: ${text}`)
  return parsed
}

test("every accepted spelling reads as its canonical rule", () => {
  const cases: ReadonlyArray<readonly [string, string]> = [
    ["every day at 08:00", "every day at 08:00"],
    ["Every  Day   AT 8", "every day at 08:00"],
    ["  every day at 8:30  ", "every day at 08:30"],
    ["every day at 0", "every day at 00:00"],
    ["every day at 23:59", "every day at 23:59"],
    ["every weekday at 7:05", "every weekday at 07:05"],
    ["EVERY WEEKDAY AT 18:00", "every weekday at 18:00"],
    ["every week on monday at 09:00", "every week on monday at 09:00"],
    ["every week on Mon at 9", "every week on monday at 09:00"],
    ["every week on sun at 21:15", "every week on sunday at 21:15"],
    ["every week on Saturday at 10:00", "every week on saturday at 10:00"],
    ["every month on day 1 at 06:00", "every month on day 1 at 06:00"],
    ["every month on day 31 at 8", "every month on day 31 at 08:00"],
    ["every month on day 07 at 8", "every month on day 7 at 08:00"],
  ]
  for (const [said, canonical] of cases) {
    const parsed = parseWhen(said)
    expect(parsed === undefined ? undefined : printWhen(parsed)).toBe(canonical)
  }
})

test("every refused spelling reads as no rule", () => {
  for (const said of [
    "",
    "every day",
    "every day at",
    "every day 08:00",
    "daily at 08:00",
    "every day at 24:00",
    "every day at 8:60",
    "every day at 8:5",
    "every day at 008:00",
    "every day at 8pm",
    "every day at 8 pm",
    "every 2 days at 08:00",
    "every weekdays at 08:00",
    "every week at 08:00",
    "every week monday at 08:00",
    "every week on monday tuesday at 08:00",
    "every week on mo at 08:00",
    "every week on m at 08:00",
    "every week on funday at 08:00",
    "every month at 08:00",
    "every month on day 0 at 08:00",
    "every month on day 32 at 08:00",
    "every month on day first at 08:00",
    "every month on 1 at 08:00",
    "every year at 08:00",
    "every day at 08:00 and 09:00",
  ]) expect(parseWhen(said)).toBeUndefined()
})

test("the canonical spelling reads back as the same rule", () => {
  for (const text of ["every day at 08:00", "every weekday at 00:30", "every week on friday at 17:45", "every month on day 15 at 12:00"]) {
    expect(printWhen(rule(text))).toBe(text)
    expect(parseWhen(printWhen(rule(text)))).toEqual(rule(text))
  }
})

test("the next time is strictly after the instant it is asked from", () => {
  const daily = rule("every day at 08:00")
  expect(nextAfter(daily, local(2026, 8, 12, 7, 0))).toBe(local(2026, 8, 12, 8, 0))
  expect(nextAfter(daily, local(2026, 8, 12, 8, 0))).toBe(local(2026, 8, 13, 8, 0))
  expect(nextAfter(daily, local(2026, 8, 12, 23, 59))).toBe(local(2026, 8, 13, 8, 0))
})

test("a weekday rule rolls over the weekend, and a week rule waits for its day", () => {
  const weekday = rule("every weekday at 08:00")
  // Friday 14 August after its run, then Saturday and Sunday: Monday 17.
  expect(nextAfter(weekday, local(2026, 8, 14, 9, 0))).toBe(local(2026, 8, 17, 8, 0))
  expect(nextAfter(weekday, local(2026, 8, 15, 12, 0))).toBe(local(2026, 8, 17, 8, 0))
  expect(latestAtOrBefore(weekday, local(2026, 8, 16, 12, 0))).toBe(local(2026, 8, 14, 8, 0))
  const monday = rule("every week on monday at 07:00")
  expect(nextAfter(monday, local(2026, 8, 12, 12, 0))).toBe(local(2026, 8, 17, 7, 0))
  expect(nextAfter(monday, local(2026, 8, 17, 7, 0))).toBe(local(2026, 8, 24, 7, 0))
  expect(latestAtOrBefore(monday, local(2026, 8, 17, 6, 59))).toBe(local(2026, 8, 10, 7, 0))
})

test("a month without the day a rule names runs on its last day", () => {
  const last = rule("every month on day 31 at 08:00")
  expect(nextAfter(last, local(2026, 9, 1))).toBe(local(2026, 9, 30, 8, 0))
  expect(nextAfter(last, local(2026, 9, 30, 8, 0))).toBe(local(2026, 10, 31, 8, 0))
  expect(nextAfter(last, local(2027, 2, 1))).toBe(local(2027, 2, 28, 8, 0))
  expect(nextAfter(rule("every month on day 30 at 08:00"), local(2028, 2, 1))).toBe(local(2028, 2, 29, 8, 0))
  expect(latestAtOrBefore(last, local(2026, 10, 15))).toBe(local(2026, 9, 30, 8, 0))
})

test("the latest time at or before an instant includes that instant", () => {
  const daily = rule("every day at 08:00")
  expect(latestAtOrBefore(daily, local(2026, 8, 12, 8, 0))).toBe(local(2026, 8, 12, 8, 0))
  expect(latestAtOrBefore(daily, local(2026, 8, 12, 7, 59))).toBe(local(2026, 8, 11, 8, 0))
})

test("the times between two instants are counted with neither end", () => {
  const daily = rule("every day at 08:00")
  expect(countBetween(daily, local(2026, 8, 9, 8, 0), local(2026, 8, 12, 8, 0))).toBe(2)
  expect(countBetween(daily, local(2026, 8, 11, 8, 0), local(2026, 8, 12, 8, 0))).toBe(0)
  expect(countBetween(rule("every weekday at 08:00"), local(2026, 8, 14, 8, 0), local(2026, 8, 18, 8, 0))).toBe(1)
})

// ── a zone whose clock moves ───────────────────────────────────────────

/** A zone at UTC until `forward`, an hour ahead of it until `back`, at UTC
 *  again after: on 2026-03-29 its wall clock goes from 01:00 to 02:00, and on
 *  2026-10-25 from 02:00 back to 01:00. */
const forward = Date.UTC(2026, 2, 29, 1, 0)
const back = Date.UTC(2026, 9, 25, 1, 0)
const offset = (instant: number): number => (instant >= forward && instant < back ? 3_600_000 : 0)
const SHIFTING: Zone = {
  wall: (instant) => {
    const at = new Date(instant + offset(instant))
    return { year: at.getUTCFullYear(), month: at.getUTCMonth() + 1, day: at.getUTCDate(), hour: at.getUTCHours(), minute: at.getUTCMinutes() }
  },
  instant: (wall: Wall) => {
    const naive = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute)
    const fits = [naive - 3_600_000, naive].filter((one) => naive - one === offset(one))
    return fits[0] ?? naive
  },
}
const shifted = (day: number, month: number, hour: number, minute: number, ahead: boolean): number =>
  Date.UTC(2026, month - 1, day, hour, minute) - (ahead ? 3_600_000 : 0)

test("a wall time the clock skips runs at the first minute after it that exists", () => {
  const skipped = rule("every day at 01:30")
  // 01:30 does not exist on 29 March: 02:00, the instant the clock moved.
  expect(nextAfter(skipped, shifted(28, 3, 12, 0, false), SHIFTING)).toBe(forward)
  expect(SHIFTING.wall(forward)).toEqual({ year: 2026, month: 3, day: 29, hour: 2, minute: 0 })
  expect(nextAfter(skipped, forward, SHIFTING)).toBe(shifted(30, 3, 1, 30, true))
})

test("a wall time the clock has twice runs once, at the first", () => {
  const twice = rule("every day at 01:30")
  const first = shifted(25, 10, 1, 30, true)
  expect(nextAfter(twice, shifted(24, 10, 12, 0, true), SHIFTING)).toBe(first)
  // From the first 01:30, the second is not another run: the next is the 26th.
  expect(nextAfter(twice, first, SHIFTING)).toBe(shifted(26, 10, 1, 30, false))
  expect(latestAtOrBefore(twice, shifted(25, 10, 1, 45, false), SHIFTING)).toBe(first)
})

test("this machine's zone reads its own wall clock back", () => {
  const at = local(2026, 8, 12, 8, 30)
  expect(LOCAL.wall(at)).toEqual({ year: 2026, month: 8, day: 12, hour: 8, minute: 30 })
  expect(LOCAL.instant(LOCAL.wall(at))).toBe(at)
})
