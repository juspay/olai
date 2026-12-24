/**
 * THE FOLLOWER, AS A TABLE — the one rule both hosts use (`./follow.ts`):
 * the chat pane and the quick send box's two turns.
 *
 * NOT A BROWSER. This drives a plain object standing in for the scroller, the
 * way `scroll.browsertest.ts` in navigation does, so it holds the RULE and not
 * the layout: `scrollTop`, which the stand-in clamps to what its content allows
 * as a browser does; `scrollHeight`; `clientHeight`; the `scroll` event, which
 * Chromium dispatches at a rendering update rather than inside the write; and
 * the `ResizeObserver`, stubbed, whose callback a row calls where the browser
 * would, after the `scroll` event. The rows' start is a number the row moves,
 * read through the same `getBoundingClientRect` the rule reads. Whether a real
 * browser orders those moments this way is the browser suite's to show
 * (`say_to_a_chat.feature`, `the_agent.feature`).
 */

import { afterAll, beforeAll, expect, test } from "bun:test"
import { createRoot, flush } from "solid-js"

import { createFollower, type Follower } from "./follow.ts"

/** Every observer made, so a row can say "the content changed size". */
const resized: Array<() => void> = []
const RealResize = globalThis.ResizeObserver
const RealDocument = globalThis.document
const RealWindow = globalThis.window
const RealFrame = globalThis.requestAnimationFrame
const RealCancel = globalThis.cancelAnimationFrame
beforeAll(() => {
  // The rule asks whether its scroller is the document's own; here it never
  // is, so a document with a root of its own is all it needs. The window is
  // where it hears a resize, which no row makes.
  globalThis.document = { documentElement: {} } as unknown as Document
  globalThis.window = { addEventListener() {}, removeEventListener() {}, scrollY: 0 } as unknown as Window & typeof globalThis
  // THE FRAME OF COMING BACK ON SCREEN runs at the next microtask here, so
  // `read` lets it run as it lets the queued scroll events run.
  globalThis.requestAnimationFrame = ((callback: FrameRequestCallback) => { queueMicrotask(() => callback(0)); return 0 }) as typeof requestAnimationFrame
  globalThis.cancelAnimationFrame = (() => {}) as typeof cancelAnimationFrame
  globalThis.ResizeObserver = class {
    constructor(callback: () => void) { resized.push(callback) }
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
})
afterAll(() => {
  globalThis.ResizeObserver = RealResize
  globalThis.document = RealDocument
  globalThis.window = RealWindow
  globalThis.requestAnimationFrame = RealFrame
  globalThis.cancelAnimationFrame = RealCancel
})

/** A scroller 200 px tall over `height` px of content, and the rows inside
 *  it, which begin `head` px down its content; their last row begins `last`
 *  px down it and runs to the end. A write to `scrollTop`, and a change of
 *  height that clamps it, schedule one `scroll` event to whoever listens on
 *  the element, as the browser does; `read` lets the queued events run. */
const scroller = (start = 1000) => {
  let client = 200
  let height = start
  let top = 0
  let head = 40
  let last = start - 40
  /** How many times anything assigned `scrollTop` — the follower's writes,
   *  since a row's reader and the browser move `top` without the setter. */
  let writes = 0
  const listeners: Array<() => void> = []
  const fire = () => queueMicrotask(() => { for (const listener of listeners) listener() })
  const to = (next: number) => {
    const clamped = Math.max(0, Math.min(next, height - client))
    if (clamped === top) return
    top = clamped
    fire()
  }
  const element = {
    get clientHeight() { return client },
    get scrollHeight() { return height },
    get scrollTop() { return top },
    set scrollTop(next: number) { writes++; to(next) },
    getBoundingClientRect: () => ({ top: 0 }),
    addEventListener: (_type: string, listener: () => void) => { listeners.push(listener) },
    removeEventListener: (_type: string, listener: () => void) => { listeners.splice(listeners.indexOf(listener), 1) },
  }
  const lastRow = {
    isConnected: true,
    previousElementSibling: null,
    getBoundingClientRect: () => ({ top: last - top, height: height - last }),
  }
  const rows = { getBoundingClientRect: () => ({ top: head - top }), lastElementChild: lastRow }
  return {
    element: element as unknown as HTMLElement,
    rows: rows as unknown as HTMLElement,
    /** The content is now this tall; a top past its new end is clamped.
     *  Shorter is rows leaving ABOVE the last row, which moves up by as much
     *  (the oldest turn leaving the top); taller is growth at the end. */
    content: (next: number) => {
      if (next < height) last -= height - next
      height = next
      if (top > height - client) to(height - client)
    },
    /** The content is now this tall because the LAST ROW itself changed
     *  height: it begins where it did, and a top past the new end is
     *  clamped. */
    lastRowTo: (next: number) => {
      height = next
      if (top > height - client) to(height - client)
    },
    /** Something above the rows grows or shrinks by `by`, and the browser's
     *  scroll anchoring moves the top by as much, so the row in view stays. */
    headBy: (by: number) => {
      head += by
      height += by
      last += by
      to(top + by)
    },
    /** A person's own scroll. */
    reader: (next: number) => to(next),
    /** The view is now this tall — a browser bar sliding away, a keyboard
     *  going down — and a top past its new end is clamped. */
    viewport: (next: number) => {
      client = next
      if (top > height - client) to(height - client)
    },
    /** The browser reports a top past the end, as Safari does while it
     *  bounces, and says so with a `scroll` event. */
    bounce: (by: number) => {
      top = height - client + by
      fire()
    },
    get writes() { return writes },
    /** The content's size, heard after the `scroll` event. */
    observed: () => { for (const callback of resized) callback() },
    read: async () => { for (let i = 0; i < 4; i++) await Promise.resolve() },
    /** At the end of what it scrolls, or showing all of it. */
    get atEnd() { return top === Math.max(0, height - client) },
    get top() { return top },
  }
}

type Area = ReturnType<typeof scroller>

/** One row: what happens to a view standing at its end, and what it then is.
 *  `height` is the content it starts with, 1000 px when not said; `top` the
 *  place the view must be left at, when the row says one. */
const TABLE: ReadonlyArray<{
  readonly name: string
  readonly height?: number
  readonly run: (area: Area, follower: Follower) => Promise<void>
  readonly following: boolean
  readonly atEnd: boolean
  readonly top?: number
}> = [
  {
    name: "a press that grows a row with the end still in view: still following, and nothing moved",
    height: 120,
    run: async (area, follower) => {
      follower.hold(() => area.content(190))
      area.observed()
      await area.read()
    },
    following: true,
    atEnd: true,
    top: 0,
  },
  {
    name: "a press that pushes the end out of view: the view stays where it was, and it stops following",
    run: async (area, follower) => {
      follower.hold(() => area.content(1300))
      area.observed()
      await area.read()
    },
    following: false,
    atEnd: false,
    top: 800,
  },
  {
    name: "a press that shuts it again brings the end back: following, at the end, and the next growth is followed",
    run: async (area, follower) => {
      follower.hold(() => area.content(1300))
      area.observed()
      await area.read()
      follower.hold(() => area.content(1000))
      area.observed()
      await area.read()
      area.content(1500)
      area.observed()
      await area.read()
    },
    following: true,
    atEnd: true,
    top: 1300,
  },
  {
    name: "a press while already away: the view stays where the reader left it, still away",
    run: async (area, follower) => {
      area.reader(100)
      await area.read()
      follower.hold(() => area.content(1300))
      area.observed()
      await area.read()
    },
    following: false,
    atEnd: false,
    top: 100,
  },
  {
    name: "a press opened and shut again before any change of size is heard: the next words are followed",
    run: async (area, follower) => {
      // Two presses in one drawn frame: the size ends where it began, so the
      // observer hears nothing of them.
      follower.hold(() => area.content(1300))
      follower.hold(() => area.content(1000))
      await area.read()
      area.content(1500)
      area.observed()
      await area.read()
    },
    following: true,
    atEnd: true,
    top: 1300,
  },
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
    name: "a turn leaves the top, then the reply makes the content taller than it was, before the scroll event: still following, at the end",
    run: async (area) => {
      // The last row seen goes up with what left above it, and the top fell
      // by no more than that row did.
      area.content(600)
      area.content(1200)
      await area.read()
      area.observed()
      await area.read()
    },
    following: true,
    atEnd: true,
    top: 1000,
  },
  {
    name: "a turn leaves the top and a reader goes further up in the same event: a hand, and following ends",
    run: async (area) => {
      // The top fell a hundred pixels further than the last row seen did.
      area.content(600)
      area.reader(300)
      area.content(1200)
      await area.read()
      area.observed()
      await area.read()
    },
    following: false,
    atEnd: false,
    top: 300,
  },
  {
    name: "THE SECOND LIMIT: the last row itself gets shorter, then the content taller than it was, before the scroll event: read as a reader, and the follow is lost",
    run: async (area) => {
      area.lastRowTo(980)
      area.content(1200)
      await area.read()
      area.observed()
      await area.read()
    },
    following: false,
    atEnd: false,
    top: 780,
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
    name: "a reader's ten pixels up end following at once, and growth after it moves nothing",
    run: async (area) => {
      // Well inside the slack that counts as coming back: being near the end
      // is how a reader returns, never how one stays.
      area.reader(790)
      await area.read()
      area.content(1500)
      area.observed()
      await area.read()
    },
    following: false,
    atEnd: false,
  },
  {
    name: "the view grows taller at the end and the browser lowers the top: still following, at the end",
    run: async (area) => {
      // A browser bar sliding away: the top falls to the new end, which is
      // still the end — a hand's move up never leaves it there.
      area.viewport(280)
      await area.read()
      area.content(1500)
      area.observed()
      await area.read()
    },
    following: true,
    atEnd: true,
  },
  {
    name: "the reader goes up, then back down within reach of the end: following again",
    run: async (area) => {
      area.reader(700)
      await area.read()
      area.reader(760)
      await area.read()
      area.content(1500)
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

test("a scroll event past the end writes nothing, and the view is still following", async () => {
  resized.length = 0
  let follower: Follower | undefined
  const area = scroller()
  const dispose = createRoot((dispose) => {
    follower = createFollower({ scroller: () => area.element, rows: () => area.rows, content: () => area.rows, shown: () => true })
    return dispose
  })
  try {
    flush()
    await area.read()
    follower!.arrive()
    await area.read()
    const before = area.writes
    area.bounce(30)
    await area.read()
    area.bounce(0)
    await area.read()
    flush()
    expect({ writes: area.writes - before, following: follower!.following() }).toEqual({ writes: 0, following: true })
  } finally {
    dispose()
  }
})

for (const row of TABLE) {
  test(row.name, async () => {
    resized.length = 0
    let follower: Follower | undefined
    const area = scroller(row.height)
    const dispose = createRoot((dispose) => {
      follower = createFollower({ scroller: () => area.element, rows: () => area.rows, content: () => area.rows, shown: () => true })
      return dispose
    })
    try {
      flush()
      await area.read()
      follower!.arrive()
      await area.read()
      expect(area.atEnd).toBe(true)
      await row.run(area, follower!)
      flush()
      expect({ following: follower!.following(), atEnd: area.atEnd }).toEqual({ following: row.following, atEnd: row.atEnd })
      if (row.top !== undefined) expect(area.top).toBe(row.top)
    } finally {
      dispose()
    }
  })
}
