/**
 * A ROW'S PANE ID WAKES IT ONLY WHEN IT MOVES (`./page.tsx`).
 *
 * Every row of a page reads which pane it is in. Read off the whole list of
 * panes, opening a second pane woke every row of the first for an id that had
 * not changed — six hundred rows of a long outline, one Alt-click
 * (juspay/olai#766).
 *
 * UNDER THE BROWSER CONDITION: the server build never re-runs an effect.
 */

import { expect, test } from "bun:test"
import { createEffect, createRoot, createSignal, flush } from "solid-js"

import { type PaneHere, usePane } from "./context.tsx"
import { PanePage } from "./page.tsx"
import type { Router } from "../routing.tsx"

const READERS = 50
const resolve = (view: unknown): unknown => typeof view === "function" ? resolve(view()) : view
test("opening a second pane wakes no reader of the first pane's id", () => {
  const [panes, setPanes] = createSignal<ReadonlyArray<{ readonly id: string }>>([{ id: "left" }])
  // Only what the page reads of a router: its panes.
  const router = { panes } as unknown as Router
  const runs = Array.from({ length: READERS }, () => 0)
  const seen: string[] = []
  const stop = createRoot((dispose) => {
    // WHAT A ROW IS HANDED: the provider's answer, taken where a row takes it
    // — under the page — and read by N readers, as N rows read it. Drawn, not
    // only made: a provider's children are resolved when what it returns is
    // read, which is what a renderer inserting it would do.
    let here: PaneHere | undefined
    resolve(PanePage({
      router,
      at: () => 0,
      get children() {
        here = usePane()
        return undefined
      },
    }))
    const pane = here
    if (pane === undefined) throw new Error("the page put its children under no pane")
    for (let at = 0; at < READERS; at++) {
      createEffect(() => pane.id, (id) => {
        runs[at]! += 1
        if (at === 0) seen.push(id)
      })
    }
    return dispose
  })
  flush()
  const before = [...runs]
  setPanes([{ id: "left" }, { id: "right" }])
  flush()
  expect(runs).toEqual(before)
  expect(seen).toEqual(["left"])
  stop()
})
