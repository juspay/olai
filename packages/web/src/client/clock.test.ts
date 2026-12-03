/** An instant built from LOCAL parts, which is what these two functions read.
 *  A UTC literal would make the suite pass or fail by the runner's time zone,
 *  which is the very confusion this module exists to keep out of the app.
 *
 *  The arithmetic only. Coming back to a page that slept through midnight is
 *  the module's other half and is an effect — the listener goes on in
 *  `onSettled` — so it is held where an effect runs, in `./clock.browsertest.ts`. */
import { expect, test } from "bun:test"
import { stampOf } from "@olai/format"
import { inZone } from "@olai/format/testlib"

import { instantOf, isoDayOf, untilMidnight } from "./clock.ts"
const at = (
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
): Date => new Date(year, month - 1, day, hour, minute)

// Local, and zero-padded: the day a person wrote in a file is the day where
// they are, and `toISOString` would put a reader west of Greenwich on
// tomorrow's date all evening.
test("today is the local calendar day, as ISO text", () => {
  expect(isoDayOf(at(2026, 8, 9, 23, 59))).toBe("2026-08-09")
  expect(isoDayOf(at(2026, 8, 10, 0, 0))).toBe("2026-08-10")
  expect(isoDayOf(at(2026, 1, 5, 12, 0))).toBe("2026-01-05")
})

// Two functions in two packages turn an instant into date text, and they have
// to agree about where a local day ENDS: this one says which day `/today` is,
// and `@olai/format`'s `stampOf` says which day a mark that was just written
// lands on. Marking something done and not finding it on today's page is what
// a disagreement would look like, in a scenario neither file mentions — so the
// agreement is asserted rather than assumed.
// In NAMED zones, not the runner's: under a UTC lane local is UTC, so a writer
// that had dropped local time would agree with this clock about every day and
// the assertion would pass while promising nothing (`@olai/format`'s
// `fixtures.testlib`). One zone on each side of Greenwich, at the two ends of a
// day, is where the two can disagree — a minute before local midnight is
// already tomorrow in UTC for the west, and yesterday for the east.
test("today is the day a stamp written at that instant falls on", () => {
  for (const zone of ["America/New_York", "Asia/Kolkata"]) {
    inZone(zone, () => {
      for (const instant of [at(2026, 8, 9), at(2026, 8, 9, 23, 59), at(2026, 1, 5, 12)]) {
        // A day is the first ten characters of a date value (website/docs/format.md),
        // so "the stamp is on this day" is the stamp starting with it.
        expect(stampOf(instant).startsWith(isoDayOf(instant))).toBe(true)
      }
    })
  }
})

test("the wait is until the next local midnight, and lands past it", () => {
  const noon = at(2026, 8, 9, 12)
  expect(untilMidnight(noon)).toBe(12 * 60 * 60 * 1000 + 1)
  // Exactly midnight is a whole day's wait, not none: the day it is has just
  // been read, and the next one is 24 hours off.
  expect(untilMidnight(at(2026, 8, 9))).toBe(24 * 60 * 60 * 1000 + 1)
})

// The wait always crosses into a new day — never zero, never the same day
// back — which is what stops a timer that fires a hair early from spinning.
test("waiting that long always lands on the next day", () => {
  for (const hour of [0, 1, 12, 22, 23]) {
    const now = at(2026, 2, 28, hour, 30)
    const woken = new Date(now.getTime() + untilMidnight(now))
    expect(untilMidnight(now)).toBeGreaterThan(0)
    expect(isoDayOf(woken)).toBe("2026-03-01")
  }
})

// A `started` carries its offset for a reason: the RUNNING chip is arithmetic
// on that instant now-minus-then, in epochs, so two browsers in two zones
// reading the one stamp must count the same span — a reading through the day
// TEXT (the wrong two doors together: a day written where the work started,
// re-zoned midnight-local where someone reads it) would be half a day out,
// which is why it is refused (a day-only `started` is somehow worse than
// malformed). One stamp, two zones, one answer: the lane assertion.
test("one stamp, two zones, one instant — the chip's arithmetic has no zone", () => {
  const stamp = "2026-08-29T17:47:00-04:00"
  const instant = Date.parse(stamp)
  inZone("America/New_York", () => {
    expect(instantOf(stamp)).toBe(instant)
  })
  inZone("Asia/Kolkata", () => {
    expect(instantOf(stamp)).toBe(instant)
  })
})

// ...and the same instant carried the OTHER encoding, which is what the fourth
// readout hands over: odu stamps a running CI node with `Date.now()` rather
// than ISO text (`ci/CiChip.tsx`). The alternative was for the chip to spell
// the number into a string so this could parse it back — a value laundered
// through text on every read, to satisfy a signature. The identity case is the
// answer instead, with the same refusal on both sides of it.
test("an instant that is already a number is the identity case, and a non-number is not one", () => {
  const stamp = "2026-08-29T17:47:00-04:00"
  const instant = Date.parse(stamp)
  expect(instantOf(instant)).toBe(instant)
  // `0` is an instant (the epoch), and the guard must not read it as absence —
  // the falsy-zero trap `TookChip` already names one register over.
  expect(instantOf(0)).toBe(0)
  expect(instantOf(-1_000)).toBe(-1_000)
  // The refusal, on the numeric arm: `NaN` and the infinities are not times,
  // and `new Date(NaN)` would draw as an invalid date rather than as nothing.
  expect(instantOf(Number.NaN)).toBeNull()
  expect(instantOf(Number.POSITIVE_INFINITY)).toBeNull()
  // ...and the two absences answer as they always did, on either arm.
  expect(instantOf(null)).toBeNull()
  expect(instantOf(undefined)).toBeNull()
  expect(instantOf("not a time")).toBeNull()
})
