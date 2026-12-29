/**
 * What `createDrags` (`./pointer.ts`) does with a gesture still in flight when
 * the part that made it goes: it ends that gesture once, as a cancellation, in
 * the undo its settled step returns. The callers write in `onEnd` (a sweep
 * clears its band), so a write there is the case, and the development build's
 * preload fails the test on any diagnostic it raises.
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

/** A scroll of something on the page, as the document's capturing listener
 *  hears it: `target` is the box that scrolled. A bare `EventTarget` has no
 *  tree to dispatch through, so the target is said on the event itself. */
const scrollOf = (target: unknown): Event => {
  const event = new Event("scroll")
  Object.defineProperty(event, "target", { value: target })
  return event
}
const moveTo = (x: number): Event =>
  Object.assign(new Event("pointermove"), { pageX: x, pageY: 0, clientX: x, clientY: 0 })

test("a box scrolled under a travelling gesture is told to it, by name, for as long as the gesture lives", () => {
  const scrolled: Array<string> = []
  const { drags, dispose } = createRoot((dispose) => ({ drags: createDrags(), dispose }))
  flush()
  const box = {}
  const other = {}
  const names = new Map<unknown, string>([[box, "branch"], [other, "conversation"]])
  drags.start(press, { threshold: 4, onScroll: (target) => { scrolled.push(names.get(target) ?? "?") }, onEnd: () => {} })
  // Before the pointer has travelled nothing has been measured: not told.
  documentTarget.dispatchEvent(scrollOf(box))
  expect(scrolled).toEqual([])
  windowTarget.dispatchEvent(moveTo(10))
  // Every box that scrolls is told, and which one it was: the gesture is the
  // one that knows which of them hold what it measured.
  documentTarget.dispatchEvent(scrollOf(box))
  documentTarget.dispatchEvent(scrollOf(other))
  // The document's own scroll is `onPage`'s to answer, not this.
  documentTarget.dispatchEvent(scrollOf(documentTarget))
  expect(scrolled).toEqual(["branch", "conversation"])
  // Cancelled: the listener went with the gesture.
  windowTarget.dispatchEvent(new Event("pointercancel"))
  documentTarget.dispatchEvent(scrollOf(box))
  expect(scrolled).toEqual(["branch", "conversation"])
  // ...and so it does when the part that made the gesture is taken down.
  drags.start(press, { onScroll: () => { scrolled.push("again") }, onEnd: () => {} })
  windowTarget.dispatchEvent(moveTo(10))
  documentTarget.dispatchEvent(scrollOf(box))
  dispose()
  flush()
  documentTarget.dispatchEvent(scrollOf(box))
  expect(scrolled).toEqual(["branch", "conversation", "again"])
})

test("what a gesture listens to is what it says when it starts, and nothing when it says nothing", () => {
  // A lift decides what it is only when it starts (`./lifting.ts`): its
  // `onScroll` is the carrier's, and a carrier that measures nothing has none.
  const added: Array<string> = []
  const listen = documentTarget.addEventListener.bind(documentTarget)
  documentTarget.addEventListener = (type: string, ...rest: [EventListenerOrEventListenerObject, boolean?]) => {
    added.push(type)
    listen(type, ...rest)
  }
  const scrolled: Array<string> = []
  const { drags, dispose } = createRoot((dispose) => ({ drags: createDrags(), dispose }))
  flush()
  let carrier: ((box: Element) => void) | undefined
  drags.start(press, {
    threshold: 4,
    onStart: () => { carrier = () => { scrolled.push("measured") } },
    get onScroll() { return carrier },
    onEnd: () => {},
  })
  // Made, not started: no scroll listener yet.
  expect(added).not.toContain("scroll")
  windowTarget.dispatchEvent(moveTo(10))
  documentTarget.dispatchEvent(scrollOf({}))
  expect(scrolled).toEqual(["measured"])
  windowTarget.dispatchEvent(new Event("pointerup"))
  // A gesture that starts with nothing to say about scrolls listens for none.
  added.length = 0
  drags.start(press, { onEnd: () => {} })
  windowTarget.dispatchEvent(moveTo(10))
  expect(added).not.toContain("scroll")
  dispose()
  flush()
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
