/**
 * THE TIME RULE: when a standing instruction runs, spelled in the file.
 *
 * A closed grammar in the manner of `@olai/format`'s `repeat.ts`, and four
 * rules long: `every day at HH:MM`, `every weekday at HH:MM` (Monday to
 * Friday), `every week on <weekday> at HH:MM` and `every month on day <1-31>
 * at HH:MM`. Forgiving about spelling (capitals, runs of spaces, `mon` for
 * `monday`, `8` and `8:30` for `08:00` and `08:30`), strict about grammar: an
 * interval, a second weekday or a twelve-hour clock is not this vocabulary and
 * reads as no rule.
 *
 * ## The wall clock is the server machine's
 *
 * A rule names a local wall time, and the counting here is done on calendar
 * days and wall times; the one step from a wall time to an instant goes
 * through a {@link Zone}, which is this machine's own ({@link LOCAL}) except
 * in a test. A month without the day a rule names runs on its last day. A wall
 * time a day skips (the hour clocks go forward) runs at the first minute after
 * it that exists, and a wall time a day has twice (the hour clocks go back)
 * runs once, at the first of them.
 *
 * Pure: nothing here reads a clock or holds a value between calls.
 */
import { WEEKDAYS } from "@olai/format"

/** A wall time, 24-hour. */
export interface At {
  readonly hour: number
  readonly minute: number
}

/** A rule, taken apart. `weekday` counts from Monday (0), as `WEEKDAYS`. */
export type When =
  | { readonly every: "day"; readonly at: At }
  | { readonly every: "weekday"; readonly at: At }
  | { readonly every: "week"; readonly weekday: number; readonly at: At }
  | { readonly every: "month"; readonly day: number; readonly at: At }

/** The grammar in one sentence, for every refusal that names it. */
export const WHEN_GRAMMAR =
  "`every day at 08:00`, `every weekday at 08:00`, `every week on monday at 08:00` or `every month on day 1 at 08:00`"

const pad = (value: number): string => String(value).padStart(2, "0")

/** `HH:MM`. */
export const clockText = (at: At): string => `${pad(at.hour)}:${pad(at.minute)}`

/** The canonical spelling of a rule: the other direction of {@link parseWhen}. */
export const printWhen = (rule: When): string => {
  const at = clockText(rule.at)
  switch (rule.every) {
    case "day":
      return `every day at ${at}`
    case "weekday":
      return `every weekday at ${at}`
    case "week":
      return `every week on ${WEEKDAYS[rule.weekday] ?? WEEKDAYS[0]} at ${at}`
    case "month":
      return `every month on day ${rule.day} at ${at}`
  }
}

/** `8`, `08`, `8:30`, `08:30`; hours 0 to 23, minutes two digits. */
const atOf = (word: string): At | undefined => {
  const said = /^(\d{1,2})(?::(\d{2}))?$/.exec(word)
  if (said === null) return undefined
  const hour = Number(said[1])
  const minute = said[2] === undefined ? 0 : Number(said[2])
  return hour <= 23 && minute <= 59 ? { hour, minute } : undefined
}

/** A weekday's name, or its first three letters. */
const weekdayOf = (word: string): number | undefined => {
  const found = WEEKDAYS.findIndex((name) => name === word || (word.length === 3 && name.startsWith(word)))
  return found === -1 ? undefined : found
}

/** The rule this text names, or `undefined` for text that names none. */
export const parseWhen = (text: string): When | undefined => {
  const words = text.trim().toLowerCase().split(/\s+/)
  if (words[0] !== "every" || words.length < 4 || words[words.length - 2] !== "at") return undefined
  const at = atOf(words[words.length - 1]!)
  if (at === undefined) return undefined
  const middle = words.slice(1, -2)
  if (middle.length === 1 && middle[0] === "day") return { every: "day", at }
  if (middle.length === 1 && middle[0] === "weekday") return { every: "weekday", at }
  if (middle.length === 3 && middle[0] === "week" && middle[1] === "on") {
    const weekday = weekdayOf(middle[2]!)
    return weekday === undefined ? undefined : { every: "week", weekday, at }
  }
  if (middle.length === 4 && middle[0] === "month" && middle[1] === "on" && middle[2] === "day" && /^\d{1,2}$/.test(middle[3]!)) {
    const day = Number(middle[3])
    return day >= 1 && day <= 31 ? { every: "month", day, at } : undefined
  }
  return undefined
}

// ── counting ──────────────────────────────────────────────────────────

/** A local wall time with its day; `month` counts from 1. */
export interface Wall {
  readonly year: number
  readonly month: number
  readonly day: number
  readonly hour: number
  readonly minute: number
}

/** The step between wall times and instants (milliseconds). `instant` of a
 *  wall time a day has twice answers the first; of one a day skips, any
 *  instant whose own wall time is not the one asked. */
export interface Zone {
  readonly instant: (wall: Wall) => number
  readonly wall: (instant: number) => Wall
}

/** This machine's zone. */
export const LOCAL: Zone = {
  instant: (wall) => new Date(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute).getTime(),
  wall: (instant) => {
    const at = new Date(instant)
    return { year: at.getFullYear(), month: at.getMonth() + 1, day: at.getDate(), hour: at.getHours(), minute: at.getMinutes() }
  },
}

const MINUTE = 60_000
const DAY = 86_400_000

const order = (wall: Wall): number =>
  ((((wall.year * 13 + wall.month) * 32 + wall.day) * 24 + wall.hour) * 60) + wall.minute

/** The instant a wall time runs at: itself, the first of two, or the first
 *  minute after a skipped one that exists. */
const resolve = (zone: Zone, wall: Wall): number => {
  let at = zone.instant(wall)
  if (order(zone.wall(at)) === order(wall)) return at
  // SKIPPED: step back to the first instant whose wall time is not before it.
  at = Math.floor(at / MINUTE) * MINUTE
  while (order(zone.wall(at - MINUTE)) >= order(wall)) at -= MINUTE
  while (order(zone.wall(at)) < order(wall)) at += MINUTE
  return at
}

/** A calendar day, counted without any zone. */
interface Day {
  readonly year: number
  readonly month: number
  readonly day: number
}
const dayAt = (serial: number): Day => {
  const at = new Date(serial * DAY)
  return { year: at.getUTCFullYear(), month: at.getUTCMonth() + 1, day: at.getUTCDate() }
}
const serialOf = (day: Day): number => Date.UTC(day.year, day.month - 1, day.day) / DAY
const lastDayOf = (year: number, month: number): number => new Date(Date.UTC(year, month, 0)).getUTCDate()
/** The day's weekday; Monday is 0. */
export const dayOfWeek = (day: Day): number => (new Date(Date.UTC(day.year, day.month - 1, day.day)).getUTCDay() + 6) % 7

/** Whether the rule runs on this day. */
const runsOn = (rule: When, day: Day): boolean => {
  switch (rule.every) {
    case "day":
      return true
    case "weekday":
      return dayOfWeek(day) < 5
    case "week":
      return dayOfWeek(day) === rule.weekday
    case "month":
      return day.day === Math.min(rule.day, lastDayOf(day.year, day.month))
  }
}

/** The days a rule can skip in a row, and then some: a month rule runs at
 *  least once in any 62 days. */
const REACH = 64

const occurrenceOn = (rule: When, day: Day, zone: Zone): number | undefined =>
  runsOn(rule, day) ? resolve(zone, { ...day, ...rule.at }) : undefined

/** The first time the rule runs strictly after `after`. */
export const nextAfter = (rule: When, after: number, zone: Zone = LOCAL): number => {
  const from = serialOf(zone.wall(after)) - 1
  for (let step = 0; step <= REACH; step++) {
    const at = occurrenceOn(rule, dayAt(from + step), zone)
    if (at !== undefined && at > after) return at
  }
  throw new Error(`no time of ${printWhen(rule)} after ${new Date(after).toISOString()}`)
}

/** The last time the rule ran at or before `at`. */
export const latestAtOrBefore = (rule: When, at: number, zone: Zone = LOCAL): number => {
  const from = serialOf(zone.wall(at)) + 1
  for (let step = 0; step <= REACH; step++) {
    const one = occurrenceOn(rule, dayAt(from - step), zone)
    if (one !== undefined && one <= at) return one
  }
  throw new Error(`no time of ${printWhen(rule)} at or before ${new Date(at).toISOString()}`)
}

/** How many times the rule ran strictly between `after` and `before`, counted
 *  up to `cap`: a cursor centuries back costs no more than `cap` steps, and
 *  the caller says "or more". */
export const countBetween = (rule: When, after: number, before: number, zone: Zone = LOCAL, cap = Number.POSITIVE_INFINITY): number => {
  let count = 0
  for (let at = nextAfter(rule, after, zone); at < before && count < cap; at = nextAfter(rule, at, zone)) count++
  return count
}
