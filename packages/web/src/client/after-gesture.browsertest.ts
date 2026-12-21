/**
 * `createAfterGesture` (`./after-gesture.ts`) at the end of its part's life.
 * Its queued tasks write (a blur commits an edit, a menu shuts), so every
 * task here writes a signal that outlives the part, and the development
 * build's preload fails the test on any diagnostic that raises: the last drain
 * is the undo the settled step returns, which is where a teardown may write
 * (kolu#2489).
 *
 * No DOM in this leg, so the window and document it listens on are bare
 * `EventTarget`s, put back after each case.
 */

import { afterEach, beforeEach, expect, test } from "bun:test"
import { createRoot, createSignal, flush } from "solid-js"

import { createAfterGesture } from "./after-gesture.ts"

const realWindow = globalThis.window
const realDocument = globalThis.document
let documentTarget: EventTarget

beforeEach(() => {
  documentTarget = new EventTarget()
  globalThis.window = new EventTarget() as unknown as Window & typeof globalThis
  globalThis.document = documentTarget as unknown as Document
})

afterEach(() => {
  globalThis.window = realWindow
  globalThis.document = realDocument
})

/** One turn of the microtask queue, which is where a task outside a gesture runs. */
const tick = (): Promise<void> => {
  const { promise, resolve } = Promise.withResolvers<void>()
  queueMicrotask(resolve)
  return promise
}

const made = () => createRoot((dispose) => ({ after: createAfterGesture(), dispose }))

test("a part taken down with a task waiting on a gesture runs that task once", async () => {
  const [committed, setCommitted] = createSignal(0)
  const { after, dispose } = made()
  flush()
  // A press is down, so the task waits for the gesture to finish.
  documentTarget.dispatchEvent(new Event("pointerdown"))
  after(() => setCommitted((count) => count + 1))
  await tick()
  flush()
  expect(committed()).toBe(0)
  // The click took the part down before the gesture finished: the undo runs it.
  dispose()
  flush()
  expect(committed()).toBe(1)
  await tick()
  flush()
  expect(committed()).toBe(1)
})

test("a task handed over after the part has gone still runs, once", async () => {
  const [committed, setCommitted] = createSignal(0)
  const { after, dispose } = made()
  flush()
  dispose()
  flush()
  after(() => setCommitted((count) => count + 1))
  await tick()
  flush()
  expect(committed()).toBe(1)
  await tick()
  flush()
  expect(committed()).toBe(1)
})

test("a part dropped before it settled leaves no listener behind", async () => {
  const [committed, setCommitted] = createSignal(0)
  const { after, dispose } = made()
  dispose()
  flush()
  // Had a listener stayed, this press would hold the task back for a gesture
  // nobody is listening to the end of.
  documentTarget.dispatchEvent(new Event("pointerdown"))
  after(() => setCommitted((count) => count + 1))
  await tick()
  flush()
  expect(committed()).toBe(1)
})
