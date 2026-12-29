import { expect, test } from "bun:test"
import { createRoot, flush } from "solid-js"
import { createLandings } from "@olai/plugin-api/carry"
import { createDragging, type Dragging } from "./dragging.ts"
import { holdLandings } from "../landings.ts"
import { createAir, holdAir } from "./air.ts"
import { holdFields } from "./fields.ts"
import { createUndo, holdUndo } from "../edit/undoing.ts"
import type { Row } from "@olai/format"

/** What a case drives: the controller, the window and document its pointer
 *  listeners are on, and what the page has been asked so far. */
interface Driven {
  readonly drag: Dragging
  readonly win: EventTarget
  readonly doc: EventTarget
  readonly pointer: (type: string, x: number, y: number) => PointerEvent
  readonly row: (id: string) => Row
  /** A box inside the page — a branch — and one outside it. */
  readonly inside: object
  readonly outside: object
  readonly counts: { aims: number; leaves: number; measured: number }
}

/**
 * A deterministic layout driving the real pointer listeners and drag
 * controller: one page with one row at y 100–140, a receiver beside it, and
 * every global the controller reads put back afterwards.
 */
const withDragging = (run: (driven: Driven) => void): void => {
  const globals = ["window", "document", "cancelAnimationFrame"] as const
  const saved = globals.map(key => Object.getOwnPropertyDescriptor(globalThis, key))
  const win = Object.assign(new EventTarget(), { scrollX: 0, scrollY: 0 })
  const doc = Object.assign(new EventTarget(), { body: { style: { userSelect: "" } }, documentElement: { clientHeight: 800 } })
  Object.assign(globalThis, { window: win, document: doc, cancelAnimationFrame: () => {} })
  const pointer = (type: string, x: number, y: number) => Object.assign(new Event(type), { pageX: x, pageY: y, clientX: x, clientY: y, button: 0, pointerType: "mouse" }) as PointerEvent
  const rect = { top: 100, bottom: 140, left: 20, right: 400, width: 380, height: 40 }
  const counts = { aims: 0, leaves: 0, measured: 0 }
  // Neither holds the page: one is in it, one is beside it.
  const inside = { contains: () => false }
  const outside = { contains: () => false }
  const element = {
    closest: () => element,
    contains: (other: unknown) => other === inside,
    getBoundingClientRect: () => rect,
    querySelectorAll: () => {
      counts.measured++
      return [{ getAttribute: () => "/target", getBoundingClientRect: () => rect, closest: () => null }]
    },
  } as unknown as Element
  const row = (id: string): Row => ({ kind: "node", key: `/${id}`, at: { file: "house.olai", line: 1, node: { id, ord: "a0", title: id } }, shows: { file: "house.olai", line: 1, node: { id, ord: "a0", title: id } }, children: [], blocked: [], under: 0 })
  const table = createLandings()
  const releases = [holdLandings(table), holdAir(createAir()), holdFields({ join: () => () => {}, all: () => [{ file: "house.olai", within: [], rows: () => [row("target")], collapsed: () => new Set(), element: () => element }] }), holdUndo(createUndo(async () => { throw new Error("cancelled carries must not write") }))]
  table.register({ lift: () => ({ left: 100, right: 200, top: 100, bottom: 140 }), aim: () => { counts.aims++ }, leave: () => { counts.leaves++ }, drop: async () => null })
  // The four holds above are writes; the controller reads them, so they are
  // landed before it is built.
  flush()
  try {
    // The controller is OWNED by the root; the pointer events are dispatched
    // from outside it, which is where they come from on a page, and each one is
    // landed before what it aimed at is read.
    const made = createRoot(dispose => ({
      dispose,
      drag: createDragging({ selection: { keys: () => new Set(), rows: () => [], clear: () => {}, say: () => {} } }),
    }))
    try {
      run({ drag: made.drag, win, doc, pointer, row, inside, outside, counts })
    } finally { made.dispose() }
  } finally {
    releases.reverse().forEach(release => release())
    globals.forEach((key, index) => { const descriptor = saved[index]; if (descriptor) Object.defineProperty(globalThis, key, descriptor); else Reflect.deleteProperty(globalThis, key) })
  }
}

/** A scroll of a box on the page, as the document's capturing listener hears
 *  it: a bare `EventTarget` has no tree, so the target is said on the event. */
const scrollOf = (target: object): Event => {
  const event = new Event("scroll")
  Object.defineProperty(event, "target", { value: target })
  return event
}

test("createDragging aims at a receiver before the page gap at the same point", () => {
  withDragging(({ drag, win, pointer, row, counts }) => {
    drag.grab(pointer("pointerdown", 25, 110), row("source"))
    win.dispatchEvent(pointer("pointermove", 150, 120))
    flush()
    expect(counts.aims).toBe(1)
    expect(drag.aim()).toBeNull()
    win.dispatchEvent(pointer("pointermove", 50, 120))
    flush()
    expect(counts.leaves).toBe(1)
    expect(drag.aim()?.kind).toBe("drop")
    win.dispatchEvent(pointer("pointermove", 150, 120))
    flush()
    expect(drag.aim()).toBeNull()
  })
})

test("a row in the air is measured again for a box scrolled in its page, and for no other", () => {
  withDragging(({ drag, win, doc, pointer, row, inside, outside, counts }) => {
    drag.grab(pointer("pointerdown", 25, 110), row("source"))
    win.dispatchEvent(pointer("pointermove", 50, 120))
    flush()
    const lifted = counts.measured
    expect(lifted).toBeGreaterThan(0)
    // A conversation streaming beside the outline scrolls every frame: the
    // rows did not move, and nothing is measured.
    doc.dispatchEvent(scrollOf(outside))
    doc.dispatchEvent(scrollOf(outside))
    expect(counts.measured).toBe(lifted)
    // A branch of the page scrolled: the rows moved, and the page is read again.
    doc.dispatchEvent(scrollOf(inside))
    expect(counts.measured).toBe(lifted + 1)
    expect(drag.aim()?.kind).toBe("drop")
    win.dispatchEvent(new Event("pointercancel"))
  })
})
