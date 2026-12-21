/**
 * What `createDrags` (`./pointer.ts`) does with a gesture still in flight when
 * the part that made it goes: it ends that gesture once, as a cancellation, in
 * the undo its settled step returns — the one place a part's teardown may
 * write (kolu#2489). The callers write in `onEnd` (a sweep clears its band),
 * so a write there is the case, and the development build's preload fails the
 * test on any diagnostic it raises.
 *
 * No DOM in this leg, so the window and document a drag listens on are bare
 * `EventTarget`s, put back after each case.
 */

import { afterEach, beforeEach, expect, test } from "bun:test"
import { createRoot, createSignal, flush } from "solid-js"

import { createDrags } from "./pointer.ts"

const realWindow = globalThis.window
const realDocument = globalThis.document
let windowTarget: EventTarget
let documentTarget: EventTarget & { body: { style: { userSelect: string } } }

beforeEach(() => {
  windowTarget = new EventTarget()
  documentTarget = Object.assign(new EventTarget(), { body: { style: { userSelect: "" } } })
  globalThis.window = windowTarget as unknown as Window & typeof globalThis
  globalThis.document = documentTarget as unknown as Document
})

afterEach(() => {
  globalThis.window = realWindow
  globalThis.document = realDocument
})

/** A press at the origin, which is all `drag` reads of the event it starts on. */
const press = { pageX: 0, pageY: 0, clientX: 0, clientY: 0 } as PointerEvent

test("a part taken down mid-drag ends its gesture once, and its onEnd may write", () => {
  // The band outlives the part, as a sweep's page state does its gesture.
  const [band, setBand] = createSignal<string | null>("sweeping")
  const ends: Array<PointerEvent | null> = []
  const { drags, dispose } = createRoot((dispose) => ({ drags: createDrags(), dispose }))
  flush()
  drags.start(press, {
    onEnd: (event) => {
      ends.push(event)
      setBand(null)
    },
  })
  expect(documentTarget.body.style.userSelect).toBe("none")
  dispose()
  flush()
  expect(ends).toEqual([null])
  expect(band()).toBeNull()
  expect(documentTarget.body.style.userSelect).toBe("")
  // The listeners went with the gesture: a release now reaches nothing.
  windowTarget.dispatchEvent(new Event("pointerup"))
  expect(ends).toEqual([null])
})

test("a gesture that ended on its own is not ended again by the teardown", () => {
  const ends: Array<PointerEvent | null> = []
  const { drags, dispose } = createRoot((dispose) => ({ drags: createDrags(), dispose }))
  flush()
  drags.start(press, { onEnd: (event) => { ends.push(event) } })
  windowTarget.dispatchEvent(new Event("pointercancel"))
  expect(ends).toEqual([null])
  dispose()
  flush()
  expect(ends).toEqual([null])
})
