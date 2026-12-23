import { expect, test } from "bun:test"

import type { Instruction } from "./instructions.ts"
import { entryOf, type ViewOf } from "./view.ts"
import { parseWhen } from "./when.ts"

const local = (day: number, hour = 0, minute = 0): number => new Date(2026, 7, day, hour, minute).getTime()
const HERE = "kitchen-laptop"
const BINS: Instruction = {
  id: "bins", title: "Put the bins out", file: "house.olai", said: "every day at 08:00", rule: parseWhen("every day at 08:00")!,
  on: HERE, ran: local(12, 8), chat: { engine: "claude", session: "s1" }, keeps: "standing", first: undefined, runs: [],
}
const at = (over: Partial<ViewOf> = {}): ViewOf => ({
  machine: HERE, now: local(12, 9), since: () => local(1), chatOn: true,
  run: () => null, waitingFor: () => null, unrecorded: () => null, ...over,
})

test("an instruction held behind another's run names it", () => {
  expect(entryOf(BINS, at({ waitingFor: () => "Water the plants" }))).toEqual({ id: "bins", state: "waiting", switched: "here", said: "Waiting for “Water the plants”" })
})

test("a write the directory refused is said until one lands, before anything the run in hand would say", () => {
  expect(entryOf(BINS, at({ unrecorded: () => "house.olai is not a valid outline", run: () => "sent" }))).toEqual({
    id: "bins", state: "unrecorded", switched: "here", said: "Could not record its run: house.olai is not a valid outline",
  })
})

test("starting, running, off, another computer and next time, each in its words, and a failed last run says so", () => {
  expect(entryOf(BINS, at({ run: () => "sent" })).said).toBe("Starting…")
  expect(entryOf(BINS, at({ run: () => "running" })).said).toBe("Running…")
  expect(entryOf({ ...BINS, on: undefined }, at()).said).toBe("Off")
  expect(entryOf({ ...BINS, on: "study-desktop" }, at()).said).toBe("On study-desktop")
  expect(entryOf(BINS, at()).said).toBe("On · next Thu 08:00")
  expect(entryOf({ ...BINS, runs: [{ id: "r1", state: "failed" }] }, at()).said).toBe("On · next Thu 08:00 · last run failed")
})
