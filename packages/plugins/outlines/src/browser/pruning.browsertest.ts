/**
 * A LONG PAGE IS PRUNED WITHOUT ONE MEMO READING EVERY ROW (`./pruning.ts`).
 *
 * Each row decides in a memo of its own whether it is shown, and the list of
 * the shown is gathered from those. Gathered by one memo, that memo read every
 * row's decision: three hundred rows were three hundred sources, which Solid's
 * development build reports (`WIDE_SCOPE_DEPS`) and which re-ran the whole
 * gathering for one row's change. Gathered in blocks, no memo reads more than
 * a block, and the answer is the same list.
 *
 * UNDER THE BROWSER CONDITION, where the suite fails a test on any Solid
 * diagnostic (`scripts/solid-diagnostics-preload.ts`).
 */

import { expect, test } from "bun:test"
import { createEffect, createRoot, createSignal, flush } from "solid-js"
import type { Row } from "@olai/format"

import { createDoneRows, createMatchedRows } from "./pruning.ts"
import { row } from "./frame.testlib.ts"

const ROWS = 700

test("a page of hundreds of rows is pruned, and one row revealed, through blocks", () => {
  // Every third row is done, and done rows are hidden on this page.
  const rows: ReadonlyArray<Row> = Array.from({ length: ROWS }, (_, at) => {
    const one = row(`/r${at}`, `r${at}`, `row ${at}`)
    return at % 3 === 0 ? { ...one, status: "done" } as Row : one
  })
  const [kept, setKept] = createSignal<ReadonlySet<string> | undefined>(undefined)
  let shown: ReadonlyArray<string> = []
  const stop = createRoot((dispose) => {
    const done = createDoneRows(() => rows, () => true, kept)
    const matched = createMatchedRows(done, () => null)
    createEffect(() => matched().map((one) => one.key), (keys) => { shown = keys })
    return dispose
  })
  flush()
  const undone = rows.filter((_, at) => at % 3 !== 0).map((one) => one.key)
  expect(shown).toEqual(undone)
  // ONE ROW'S ANSWER MOVES — a landing reveals a done row in the fifth block —
  // and the list gains it in its place.
  setKept(new Set(["/r300"]))
  flush()
  expect(shown).toEqual(rows.filter((_, at) => at % 3 !== 0 || at === 300).map((one) => one.key))
  stop()
})
