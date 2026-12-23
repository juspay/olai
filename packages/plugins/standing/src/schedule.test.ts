import { expect, test } from "bun:test"

import type { Instruction } from "./instructions.ts"
import { scheduleOf } from "./schedule.ts"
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

test("the time arriving makes it due, on time and with nothing missed", () => {
  expect(scheduleOf(on(local(11, 8)), HERE, local(12, 8, 0), local(1))).toEqual({ state: "due", at: local(12, 8), late: false, missed: 0, next: local(13, 8) })
  expect(scheduleOf(on(local(11, 8)), HERE, local(12, 8, 1), local(1))).toMatchObject({ state: "due", late: false })
})

test("more than a minute past its time it is late, and the latest time runs once with the earlier ones missed", () => {
  expect(scheduleOf(on(local(9, 8)), HERE, local(12, 10), local(1))).toEqual({ state: "due", at: local(12, 8), late: true, missed: 2, next: local(13, 8) })
  expect(scheduleOf(on(local(11, 8)), HERE, local(12, 8, 2), local(1))).toMatchObject({ state: "due", late: true, missed: 0 })
})

test("with no cursor it counts from when it was first seen, so nothing is due until the next time", () => {
  expect(scheduleOf(on(undefined), HERE, local(12, 9), local(12, 9))).toEqual({ state: "waiting", next: local(13, 8) })
  expect(scheduleOf(on(undefined), HERE, local(13, 8), local(12, 9))).toMatchObject({ state: "due", at: local(13, 8), missed: 0 })
})

test("with chat absent the chip says so, and the cursor that did not move makes the same time due once it is back", () => {
  const instruction: Instruction = {
    id: "bins", title: "Put the bins out", file: "house.olai", said: "every day at 08:00", rule: daily,
    on: HERE, ran: local(11, 8), chat: { engine: "claude", session: "s1" }, keeps: "standing", first: undefined, runs: [],
  }
  const at = (chatOn: boolean, now: number) => ({ machine: HERE, now, since: () => local(1), chatOn, run: () => null })
  expect(entryOf(instruction, at(false, local(12, 9)))).toEqual({ id: "bins", state: "chat-off", switched: "here", said: "Chat is off" })
  expect(scheduleOf(instruction, HERE, local(12, 9), local(1))).toMatchObject({ state: "due", at: local(12, 8), late: true })
  expect(entryOf(instruction, at(true, local(11, 9)))).toEqual({ id: "bins", state: "on", switched: "here", said: "On · next Wed 08:00" })
})

test("off, on another computer, or with a rule olai does not know, it is never due", () => {
  expect(scheduleOf({ rule: daily, on: undefined, ran: local(1) }, HERE, local(12, 9), local(1))).toEqual({ state: "off" })
  expect(scheduleOf({ rule: daily, on: "study-desktop", ran: local(1) }, HERE, local(12, 9), local(1))).toEqual({ state: "elsewhere", on: "study-desktop" })
  expect(scheduleOf({ rule: undefined, on: HERE, ran: local(1) }, HERE, local(12, 9), local(1))).toEqual({ state: "invalid" })
})
