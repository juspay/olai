/**
 * THE FOLLOWER, AS A TABLE — the one rule both hosts use (`./follow.ts`):
 * the chat pane and the quick send box's two turns.
 *
 * NOT A BROWSER. This drives a plain object standing in for the scroller, the
 * way `scroll.browsertest.ts` in navigation does, so it holds the RULE and not
 * the layout: `scrollTop`, which the stand-in clamps to what its content allows
 * as a browser does; `scrollHeight`; `clientHeight`; the `scroll` event, which
 * Chromium dispatches at a rendering update rather than inside the write; and
 * the two observers, stubbed, whose callbacks a row calls where the browser
 * would — the `MutationObserver` at the microtask after a change, the
 * `ResizeObserver` after the `scroll` event. The rows' start is a number the
 * row moves, read through the same `getBoundingClientRect` the rule reads.
 * Whether a real browser orders those moments this way is the browser
 * suite's to show (`say_to_a_chat.feature`, `the_agent.feature`).
 */

import { afterAll, beforeAll, expect, test } from "bun:test"
import { createRoot } from "solid-js"

import { createFollower, type Follower } from "./follow.ts"

/** Every observer made, so a row can say "the content changed size" and
 *  "the content changed". */
const resized: Array<() => void> = []
const mutated: Array<() => void> = []
const RealResize = globalThis.ResizeObserver
const RealMutation = globalThis.MutationObserver
const RealDocument = globalThis.document
beforeAll(() => {
  // The rule asks whether its scroller is the document's own; here it never
  // is, so a document with a root of its own is all it needs.
  globalThis.document = { documentElement: {} } as unknown as Document
  globalThis.ResizeObserver = class {
    constructor(callback: () => void) { resized.push(callback) }
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
  globalThis.MutationObserver = class {
    constructor(callback: () => void) { mutated.push(callback) }
    observe() {}
    disconnect() {}
    takeRecords() { return [] }
  } as unknown as typeof MutationObserver
})
afterAll(() => {
  globalThis.ResizeObserver = RealResize
  globalThis.MutationObserver = RealMutation
  globalThis.document = RealDocument
})

/** A scroller 200 px tall over `height` px of content, and the rows inside
 *  it, which begin `head` px down its content. A write to `scrollTop`, and a
 *  change of height that clamps it, schedule one `scroll` event, as the
 *  browser does; `read` lets the queued events run. */
const scroller = (follow: () => Follower) => {
  const client = 200
  let height = 1000
  let top = 0
  let head = 40
  const fire = () => queueMicrotask(() => follow().scrolled())
  const to = (next: number) => {
    const clamped = Math.max(0, Math.min(next, height - client))
    if (clamped === top) return
    top = clamped
    fire()
  }
  const element = {
    clientHeight: client,
    get scrollHeight() { return height },
    get scrollTop() { return top },
    set scrollTop(next: number) { to(next) },
    getBoundingClientRect: () => ({ top: 0 }),
  }
  const rows = { getBoundingClientRect: () => ({ top: head - top }) }
  return {
    element: element as unknown as HTMLElement,
    rows: rows as unknown as HTMLElement,
    /** The content is now this tall; a top past its new end is clamped. */
    content: (next: number) => {
      height = next
      if (top > height - client) to(height - client)
    },
    /** Something above the rows grows or shrinks by `by`, and the browser's
     *  scroll anchoring moves the top by as much, so the row in view stays. */
    headBy: (by: number) => {
      head += by
      height += by
      to(top + by)
    },
    /** A person's own scroll. */
    reader: (next: number) => to(next),
    /** The content's change, heard at the microtask after it. */
    changed: () => { for (const callback of mutated) callback() },
    /** The content's size, heard after the `scroll` event. */
    observed: () => { for (const callback of resized) callback() },
    read: async () => { for (let i = 0; i < 4; i++) await Promise.resolve() },
    get atEnd() { return top === height - client },
  }
}

type Area = ReturnType<typeof scroller>

/** One row: what happens to a view standing at its end, and what it then is. */
const TABLE: ReadonlyArray<{
  readonly name: string
  readonly run: (area: Area) => Promise<void>
  readonly following: boolean
  readonly atEnd: boolean
}> = [
  {
    name: "content grows: the view follows it",
    run: async (area) => {
      area.content(1500)
      area.observed()
      await area.read()
    },
    following: true,
    atEnd: true,
  },
  {
    name: "content gets shorter above and grows again before the scroll event: still following, at the end",
    run: async (area) => {
      // The oldest turn leaves the top: the browser lowers the top to fit
      // and queues a scroll event…
      area.content(600)
      // …and the new words make the content taller before that event runs.
      area.content(900)
      await area.read()
      area.observed()
      await area.read()
    },
    following: true,
    atEnd: true,
  },
  {
    name: "content gets shorter above, then taller than it was, before the scroll event: still following, at the end",
    run: async (area) => {
      area.content(600)
      area.changed()
      area.content(1200)
      await area.read()
      area.observed()
      await area.read()
    },
    following: true,
    atEnd: true,
  },
  {
    name: "something above the rows shrinks and the browser moves the top back by as much: still following, at the end",
    run: async (area) => {
      // The rows' start and the top move together, by exactly the same, and
      // the content is no shorter: only the anchoring half of the rule says
      // this was not a hand. More than the slack a follower is allowed, so
      // "near the end" cannot answer for it.
      area.headBy(-100)
      area.content(1000)
      await area.read()
      area.observed()
      await area.read()
    },
    following: true,
    atEnd: true,
  },
  {
    name: "THE LIMIT: a reader who scrolls up in the very event the content got shorter is pulled to the end once",
    run: async (area) => {
      area.content(600)
      area.reader(100)
      await area.read()
      area.observed()
      await area.read()
    },
    following: true,
    atEnd: true,
  },
  {
    name: "the reader scrolls up: the view stays where they left it",
    run: async (area) => {
      area.reader(100)
      await area.read()
      area.content(1500)
      area.observed()
      await area.read()
    },
    following: false,
    atEnd: false,
  },
  {
    name: "the reader comes back to the end: the view follows again",
    run: async (area) => {
      area.reader(100)
      await area.read()
      area.reader(800)
      await area.read()
      area.content(1500)
      area.observed()
      await area.read()
    },
    following: true,
    atEnd: true,
  },
]

for (const row of TABLE) {
  test(row.name, async () => {
    resized.length = 0
    mutated.length = 0
    let follower: Follower | undefined
    const area = scroller(() => follower!)
    const dispose = createRoot((dispose) => {
      follower = createFollower({ scroller: () => area.element, rows: () => area.rows, shown: () => true })
      return dispose
    })
    try {
      follower!.jump(true)
      await area.read()
      expect(area.atEnd).toBe(true)
      await row.run(area)
      expect({ following: follower!.following(), atEnd: area.atEnd }).toEqual({ following: row.following, atEnd: row.atEnd })
    } finally {
      dispose()
    }
  })
}
