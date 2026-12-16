/**
 * A LIST TAKES A KEY ONLY WHERE THE CARET IS (`./completing.tsx`'s `key`).
 *
 * The caret the lists are armed from is a signal the field keeps from its
 * element's events; a key can arrive before the event that would have told
 * it the caret moved — `Home` moves the caret after its own handlers have
 * run, and a script can move it and press a key in one task. Whether the list
 * may take the key is judged from the field's selection AT THAT MOMENT, so an
 * Enter with the caret outside the trigger is the row's.
 *
 * The date list, because its rows are a pure function of a phrase and a day
 * and need no server; the tag list is the browser scenarios'
 * (`input_completion_lifecycle.feature`).
 */

import { expect, test } from "bun:test"
import type { Clocks } from "@olai/plugin-api"
import { createRoot, createSignal, flush } from "solid-js"

import { holdClient, type Client } from "../../client.ts"
import { holdClocks } from "../clock.ts"
import { createCompletion } from "./completing.tsx"

const TEXT = "call the plumber !tom"

/** The one thing the tag list's asker reads of the outline row's client: a
 *  subscription that never answers (no `#` is typed here). */
const idle = { streams: { tagCompletions: { use: () => Object.assign(() => undefined, { error: () => undefined }) } } } as unknown as Client

/** A field whose element says the caret is at `live`, while the signal the
 *  list was armed from may still say the end of the line. The field opens
 *  with its caret at the start and is then told it is at the end, as a click
 *  there tells it. */
const field = () => {
  const [caret, setCaret] = createSignal(0)
  let live = TEXT.length
  const dated: Array<string> = []
  const completion = createCompletion({
    text: () => TEXT,
    caret,
    readCaret: () => setCaret(live),
    rewrite: () => {},
    dated: (day) => dated.push(day),
    mirrored: () => {},
  })
  return { completion, dated, moveTo: (at: number) => { live = at }, clickAtEnd: () => setCaret(TEXT.length) }
}

const enter = { key: "Enter", altKey: false, ctrlKey: false, metaKey: false, shiftKey: false } as KeyboardEvent

test("an Enter with the caret moved out of the trigger is not the list's", () => {
  const release = holdClocks({ today: () => "2026-12-15" } as unknown as Clocks)
  const releaseClient = holdClient(() => idle)
  const { completion, dated, moveTo, clickAtEnd, dispose } = createRoot((dispose) => ({ ...field(), dispose }))
  try {
    clickAtEnd()
    flush()
    // The caret left for the start of the line; no event has said so yet.
    moveTo(0)
    expect(completion.key(enter)).toBe(false)
    expect(dated).toEqual([])
  } finally { dispose(); release(); releaseClient() }
})

test("an Enter with the caret in the trigger takes the row under the cursor", () => {
  const release = holdClocks({ today: () => "2026-12-15" } as unknown as Clocks)
  const releaseClient = holdClient(() => idle)
  const { completion, dated, clickAtEnd, dispose } = createRoot((dispose) => ({ ...field(), dispose }))
  try {
    clickAtEnd()
    flush()
    expect(completion.key(enter)).toBe(true)
    expect(dated).toHaveLength(1)
  } finally { dispose(); release(); releaseClient() }
})
