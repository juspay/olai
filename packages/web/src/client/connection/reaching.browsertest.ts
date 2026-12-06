/**
 * THE CONNECTION'S READERS SHARE ONE YES/NO (`./reaching.ts`'s `reachableOf`).
 *
 * A reconnect publishes a readout per attempt. A reader that asked
 * `reachable(readout())` itself re-ran for every one of them — the attempt
 * count moving under an answer that stayed "no" — and the outline has a
 * reader of it per row (juspay/olai#766). Shared through one memo, a reader
 * runs when the answer changes.
 *
 * UNDER THE BROWSER CONDITION: the server build never re-runs an effect.
 */

import { expect, test } from "bun:test"
import { type Accessor, createEffect, createRoot, createSignal, flush } from "solid-js"

import { reachable, reachableOf } from "./reaching.ts"
import type { SurfaceReadout } from "./status.ts"

const READERS = 30

const readoutOf = (status: SurfaceReadout["status"], attempt?: number): SurfaceReadout =>
  ({ status, ...(attempt === undefined ? {} : { attempt }) }) as unknown as SurfaceReadout

/** N effects asking `ask`; how many times each asked, while the readout goes
 *  live → reconnecting (attempt 1) → reconnecting (attempt 2) → live. */
const runsOver = (ask: (readout: Accessor<SurfaceReadout>) => Accessor<boolean>): ReadonlyArray<number> => {
  const [readout, setReadout] = createSignal<SurfaceReadout>(readoutOf("live"))
  const runs = Array.from({ length: READERS }, () => 0)
  const stop = createRoot((dispose) => {
    const answer = ask(readout)
    for (let at = 0; at < READERS; at++) {
      createEffect(() => { runs[at]! += 1; return answer() }, () => {})
    }
    return dispose
  })
  flush()
  const first = [...runs]
  for (const next of [readoutOf("reconnecting", 1), readoutOf("reconnecting", 2), readoutOf("live")]) {
    setReadout(next)
    flush()
  }
  stop()
  return runs.map((one, at) => one - first[at]!)
}

test("a reader of the shared answer runs when it changes, not per attempt", () => {
  expect(runsOver((readout) => reachableOf(readout))).toEqual(Array.from({ length: READERS }, () => 2))
})

test("a reader asking the readout itself runs for every readout", () => {
  expect(runsOver((readout) => () => reachable(readout()))).toEqual(Array.from({ length: READERS }, () => 3))
})
