import { expect, test } from "bun:test"
import { Effect } from "effect"

import type { Instruction } from "./instructions.ts"
import { listedOf, listTool } from "./tools.ts"
import { parseWhen } from "./when.ts"

const BINS: Instruction = {
  id: "bins", title: "Put the bins out", rule: parseWhen("every week on mon at 7")!,
  on: "kitchen-laptop", ran: undefined, chat: { engine: "claude", session: "s1" }, keeps: "standing", first: "run2",
  runs: [{ id: "run2", state: "failed" }, { id: "run1", state: "done" }],
}

test("standing_list teaches what an agent needs to write one: the property, the four rules, and that only a person turns it on", () => {
  const tool = listTool(() => [])
  expect(tool.description).toContain("`standing-when`")
  for (const rule of ["every day at 08:00", "every weekday at 08:00", "every week on monday at 08:00", "every month on day 1 at 08:00"]) {
    expect(tool.description).toContain(rule)
  }
  expect(tool.description).toContain("Turn on")
  expect(tool.description).toContain("no agent can")
})

test("standing_list changes nothing and answers each instruction's id, title, rule, chip and newest run", async () => {
  const tool = listTool(() => [listedOf(BINS, "On · next Mon 07:00 · last run failed"), listedOf({ ...BINS, id: "plants", runs: [] }, "Off")])
  if (tool.kind !== "surface") throw new Error("standing_list is a surface tool")
  expect(tool.mutates).toBe(false)
  const answer = await Effect.runPromise(tool.call(undefined as never, {} as never, null))
  expect(answer).toEqual({
    instructions: [
      { id: "bins", title: "Put the bins out", rule: "every week on monday at 07:00", chip: "On · next Mon 07:00 · last run failed", lastRun: "failed" },
      { id: "plants", title: "Put the bins out", rule: "every week on monday at 07:00", chip: "Off", lastRun: null },
    ],
  })
})
