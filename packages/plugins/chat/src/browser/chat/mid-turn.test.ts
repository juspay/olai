import { expect, test } from "bun:test"

import { sayMeaning } from "../agents/say-line.ts"
import { midTurnOf } from "./mid-turn.ts"

/** THE FOUR COMBINATIONS OF THE HANDSHAKE, with what each reader answered
 *  before the facts were read in one place: the composer promised where a
 *  queue was advertised and offered to interrupt where steering was, and the
 *  box's line said kept before taken. */
test.each([
  [false, false, { kept: false, taken: false }, "unsaid"],
  [true, false, { kept: true, taken: false }, "kept"],
  [false, true, { kept: false, taken: true }, "taken"],
  [true, true, { kept: true, taken: true }, "kept"],
] as const)("queues %p, steers %p", (queues, steers, facts, meaning) => {
  const said = { queues, steers }
  expect(midTurnOf(said)).toEqual({ ...facts, word: undefined })
  expect(sayMeaning("working", said)).toBe(meaning)
})

test("the plugin's word is carried, and nothing said is no fact", () => {
  expect(midTurnOf({ queues: false, steers: false, midTurn: "ends" }).word).toBe("ends")
  expect(midTurnOf(null)).toEqual({ kept: false, taken: false, word: undefined })
})
