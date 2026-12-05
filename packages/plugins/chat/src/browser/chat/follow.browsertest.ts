/**
 * THE FOLLOWER, AS A TABLE — the one rule both hosts use (`./follow.ts`):
 * the chat pane and the quick send box's two turns.
 *
 * Over a fake scroller rather than a browser, the way `scroll.browsertest.ts`
 * next door does it: the four things the rule reads — `scrollTop`, which the
 * browser clamps to what the content allows; `scrollHeight`; `clientHeight`;
 * and the `scroll` event, which Chromium dispatches at a rendering update
 * rather than inside the write — and a `ResizeObserver` whose callback the
 * table calls where the browser would.
 */

import { afterAll, beforeAll, expect, test } from "bun:test"
import { createRoot } from "solid-js"

import { createFollower, type Follower } from "./follow.ts"

/** Every observer made, so a row can say "the content changed size". */
const observers: Array<() => void> = []
const RealObserver = globalThis.ResizeObserver
beforeAll(() => {
  globalThis.ResizeObserver = class {
    constructor(callback: () => void) { observers.push(callback) }
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
})
afterAll(() => { globalThis.ResizeObserver = RealObserver })

/** A scroller 200 px tall over `height` px of content. A write to
 *  `scrollTop`, and a change of height that clamps it, schedule one `scroll`
 *  event, as the browser does; `read` lets the queued events run. */
const scroller = (follow: () => Follower) => {
  const client = 200
  let height = 1000
  let top = 0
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
  }
  return {
    element: element as unknown as HTMLElement,
    /** The content is now this tall; a top past its new end is clamped. */
    content: (next: number) => {
      height = next
      if (top > height - client) to(height - client)
    },
    /** A person's own scroll. */
    reader: (next: number) => to(next),
    /** The content's observer, called where the browser calls it. */
    observed: () => { for (const callback of observers) callback() },
    read: async () => { for (let i = 0; i < 4; i++) await Promise.resolve() },
    get atEnd() { return top === height - client },
    get top() { return top },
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
    observers.length = 0
    let follower: Follower | undefined
    const area = scroller(() => follower!)
    const dispose = createRoot((dispose) => {
      follower = createFollower({ scroller: () => area.element, rows: () => undefined, shown: () => true })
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
