/**
 * THE RANGE RULE, as a value — which of a conversation's rows become one line,
 * what that line says, and how many updates it stands for.
 *
 * The shape is the real one: a plugin's message (rang by the keeping plugin),
 * the agent's answer to it, then a person's own message, then the next update.
 */
import { expect, test } from "bun:test"

import { rangesOf, type RangeRow } from "./ranges.ts"

const rung = (id: string, first: string): RangeRow => ({ id, person: false, rang: "dashboard", first })
const agent = (id: string): RangeRow => ({ id, person: false })
const mine = (id: string): RangeRow => ({ id, person: true })
const other = (id: string, rang: string): RangeRow => ({ id, person: false, rang, first: "a doorbell" })
const asking = (id: string): RangeRow => ({ id, person: false, asks: true })

test("two updates between two of the person's messages are one line: the newest update's, counting the earlier one", () => {
  const rows = [
    mine("p1"), rung("s1", "Update the Now page: 2 items at 09:00."), agent("a1"),
    rung("s2", "Update the Now page: 3 items at 09:15."), agent("a2"), mine("p2"),
  ]
  expect(rangesOf(rows, "dashboard")).toEqual([
    // The answer to s2 is in the range and folded with it, and is not another
    // update: a person counting what a press will show counts two.
    { first: 1, last: 4, id: "s2", said: "Update the Now page: 3 items at 09:15.", earlier: 1, asking: false },
  ])
})

test("a range runs from the plugin's message to the next person's row, and a lone message is left alone", () => {
  const rows = [rung("s1", "one"), mine("p1"), rung("s2", "two"), rung("s3", "three"), mine("p2")]
  expect(rangesOf(rows, "dashboard")).toEqual([
    { first: 2, last: 3, id: "s3", said: "three", earlier: 1, asking: false },
  ])
})

test("nothing is folded in an ordinary chat, or by a message another plugin rang", () => {
  const rows = [rung("s1", "one"), agent("a1"), other("k1", "kolu"), mine("p1")]
  expect(rangesOf(rows, undefined)).toEqual([])
  // The keeping plugin is the only one whose rows begin a range; another
  // plugin's message inside one is folded with it, but never starts one.
  expect(rangesOf([other("k1", "kolu"), agent("a1"), rung("s1", "one"), agent("a2")], "dashboard")).toEqual([
    { first: 2, last: 3, id: "s1", said: "one", earlier: 0, asking: false },
  ])
})

test("a range holding a question still waiting on the person is a range that asks", () => {
  const rows = [rung("s1", "one"), asking("q1"), agent("a1"), mine("p1")]
  expect(rangesOf(rows, "dashboard")).toEqual([
    { first: 0, last: 2, id: "s1", said: "one", earlier: 0, asking: true },
  ])
})
