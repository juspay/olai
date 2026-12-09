/**
 * THE RANGE RULE'S COST, as a browser can measure it: a row still streaming
 * wakes no range, and a chat that folds nothing reads no row at all.
 *
 * This is the second command's subject on purpose — under the server build a
 * memo never re-runs, so "no range recomputed" would pass having run nothing.
 */
import { expect, test } from "bun:test"
import { createEffect, createRoot, createSignal, flush } from "solid-js"
import type { ChatEntry } from "olai-plugin-chat/wire"

import { createRangeFacts } from "./range-facts.ts"

const mine = (text: string): ChatEntry =>
  ({ kind: "user", id: "", seq: 0, since: "2020-01-01T00:00:00.000Z", text } as unknown as ChatEntry)
const rang = (text: string): ChatEntry =>
  ({ kind: "user", id: "", seq: 0, since: "2020-01-01T00:00:00.000Z", text, rang: "dashboard" } as unknown as ChatEntry)
const agent = (text: string): ChatEntry =>
  ({ kind: "agent", id: "", seq: 0, since: "2020-01-01T00:00:00.000Z", text } as unknown as ChatEntry)

test("a streamed append recomputes no range", () => {
  const [rows, setRows] = createSignal<ReadonlyArray<string>>(["s1", "a1"])
  const cells = new Map<string, [() => ChatEntry | undefined, (one: ChatEntry | undefined) => void]>()
  const cell = (key: string) => {
    let one = cells.get(key)
    if (one === undefined) {
      const [read, write] = createSignal<ChatEntry | undefined>(undefined)
      one = [read, write]
      cells.set(key, one)
    }
    return one
  }
  cell("s1")[1](rang("Update the Now page: 1 item at 09:00."))
  cell("a1")[1](agent("The worktop is ordered."))

  let runs = 0
  const owned = createRoot((dispose) => {
    const { ranges } = createRangeFacts({
      rows,
      entry: (key) => cell(key)[0],
      keeps: () => "dashboard",
    })
    createEffect(() => ranges(), () => { runs++ })
    flush()
    return { ranges, dispose }
  })
  const { ranges } = owned
  expect(runs).toBe(1)
  const before = ranges()
  expect(before.length).toBe(1)

  // The agent's answer grows below its first line: the same fact, no range.
  cell("a1")[1](agent("The worktop is ordered, and the joiner has the size."))
  flush()
  expect(runs).toBe(1)
  expect(ranges()).toBe(before)

  // A SECOND UPDATE and its answer grow the range, which is a range that moved.
  setRows((was) => [...was, "s2", "a2"])
  cell("s2")[1](rang("Update the Now page: 2 items at 09:10."))
  cell("a2")[1](agent("Two items, one card."))
  flush()
  expect(runs).toBe(2)
  expect(ranges().length).toBe(1)
  expect(ranges()[0]!.earlier).toBe(1)
  owned.dispose()
})

test("a chat that folds nothing answers one empty list and reads each row at most once", () => {
  const [rows, setRows] = createSignal<ReadonlyArray<string>>(["s1"])
  let reads = 0
  const owned = createRoot((dispose) => {
    const { ranges } = createRangeFacts({
      rows,
      entry: () => { reads++; return () => undefined },
      keeps: () => undefined,
    })
    return { ranges, dispose }
  })
  const empty = owned.ranges()
  expect(empty).toEqual([])
  // One row, read once to build its fact; the rule then reads no fact at all.
  const was = reads
  expect(was).toBe(1)
  expect(owned.ranges()).toBe(empty)
  setRows((was) => [...was, "p1"])
  flush()
  expect(owned.ranges()).toBe(empty)
  // ...and a row arriving reads the new row, not the one already known.
  expect(reads).toBe(was + 1)
  owned.dispose()
})
