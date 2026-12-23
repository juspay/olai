import { expect, test } from "bun:test"

import type { Instruction } from "./instructions.ts"
import { MISSED_CAP, scheduleOf, timingOf } from "./schedule.ts"
import { runMessageOf } from "./message.ts"
import { entryOf } from "./view.ts"
import { parseWhen } from "./when.ts"

const local = (day: number, hour = 0, minute = 0): number => new Date(2026, 7, day, hour, minute).getTime()
const daily = parseWhen("every day at 08:00")!
const HERE = "kitchen-laptop"
const on = (ran: number | undefined, rule = daily) => ({ rule, on: HERE, ran })

test("a cursor before the next time waits for it", () => {
  expect(scheduleOf(on(local(12, 8)), HERE, local(12, 9), local(1))).toEqual({ state: "waiting", next: local(13, 8) })
})

test("a cursor in the future waits for the time after it", () => {
  expect(scheduleOf(on(local(20, 8)), HERE, local(12, 9), local(1))).toEqual({ state: "waiting", next: local(21, 8) })
})

test("the time arriving makes it due, and the latest time is the one that runs", () => {
  expect(scheduleOf(on(local(11, 8)), HERE, local(12, 8, 0), local(1))).toEqual({ state: "due", at: local(12, 8), next: local(13, 8) })
  expect(scheduleOf(on(local(9, 8)), HERE, local(12, 10), local(1))).toEqual({ state: "due", at: local(12, 8), next: local(13, 8) })
})

const words = (cursor: number, due: number, started: number): string =>
  runMessageOf({ ...timingOf(daily, cursor, due, started), id: "bins", title: "Put the bins out", token: "t1", started }, started).split("\n")[0]!

test("a run a minute past its time is not late; more than a minute is, by how much, with the times it missed", () => {
  expect(timingOf(daily, local(11, 8), local(12, 8), local(12, 8, 1))).toEqual({ due: local(12, 8), lateBy: 60_000, missed: 0, capped: false })
  expect(words(local(11, 8), local(12, 8), local(12, 8, 1))).toBe("Standing run of “Put the bins out”: due Wed 2026-08-12 08:00, now 08:01.")
  expect(words(local(11, 8), local(12, 8), local(12, 8, 2))).toBe("Standing run of “Put the bins out”: due Wed 2026-08-12 08:00, now 08:02. Late by 2 min.")
  expect(words(local(10, 8), local(12, 8), local(12, 10, 5))).toBe("Standing run of “Put the bins out”: due Wed 2026-08-12 08:00, now 10:05. Late by 2 h 5 min. 1 earlier time was missed.")
  expect(words(local(9, 8), local(12, 8), local(12, 8))).toContain("now 08:00. 2 earlier times were missed.")
})

test("a cursor centuries back counts at most so many missed times, and says so", () => {
  const timing = timingOf(daily, new Date(1726, 7, 12, 8).getTime(), local(12, 8), local(12, 9))
  expect(timing).toMatchObject({ missed: MISSED_CAP, capped: true })
  expect(words(new Date(1726, 7, 12, 8).getTime(), local(12, 8), local(12, 9))).toContain(`${MISSED_CAP} or more earlier times were missed.`)
})

test("with no cursor it counts from when it was first seen, so nothing is due until the next time", () => {
  expect(scheduleOf(on(undefined), HERE, local(12, 9), local(12, 9))).toEqual({ state: "waiting", next: local(13, 8) })
  expect(scheduleOf(on(undefined), HERE, local(13, 8), local(12, 9))).toMatchObject({ state: "due", at: local(13, 8) })
})

test("with chat absent the chip says so, and the cursor that did not move makes the same time due once it is back", () => {
  const instruction: Instruction = {
    id: "bins", title: "Put the bins out", file: "house.olai", said: "every day at 08:00", rule: daily,
    on: HERE, ran: local(11, 8), chat: { engine: "claude", session: "s1" }, keeps: "standing", first: undefined, runs: [],
  }
  const at = (chatOn: boolean, now: number) => ({ machine: HERE, now, since: () => local(1), chatOn, run: () => null, waitingFor: () => null, unrecorded: () => null })
  expect(entryOf(instruction, at(false, local(12, 9)))).toEqual({ id: "bins", state: "chat-off", switched: "here", said: "Chat is off" })
  expect(scheduleOf(instruction, HERE, local(12, 9), local(1))).toMatchObject({ state: "due", at: local(12, 8) })
  expect(entryOf(instruction, at(true, local(11, 9)))).toEqual({ id: "bins", state: "on", switched: "here", said: "On · next Wed 08:00" })
})

test("off, on another computer, or with a rule olai does not know, it is never due", () => {
  expect(scheduleOf({ rule: daily, on: undefined, ran: local(1) }, HERE, local(12, 9), local(1))).toEqual({ state: "off" })
  expect(scheduleOf({ rule: daily, on: "study-desktop", ran: local(1) }, HERE, local(12, 9), local(1))).toEqual({ state: "elsewhere", on: "study-desktop" })
  expect(scheduleOf({ rule: undefined, on: HERE, ran: local(1) }, HERE, local(12, 9), local(1))).toEqual({ state: "invalid" })
})
