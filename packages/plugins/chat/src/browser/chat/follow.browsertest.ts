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
/** What each observer watches, so a page's body alone can be said to resize. */
const observed: Array<{ readonly target: unknown; readonly callback: () => void }> = []
/** Tell the followers watching `target` that it changed size. */
const resizedOn = (target: unknown): void => {
  for (const one of observed) if (one.target === target) one.callback()
}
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
    private readonly callback: () => void
    constructor(callback: () => void) {
      this.callback = callback
      resized.push(callback)
    }
    observe(target: Element) { observed.push({ target, callback: this.callback }) }
    unobserve(target: Element) {
      for (let at = observed.length - 1; at >= 0; at--) {
        if (observed[at]!.target === target && observed[at]!.callback === this.callback) observed.splice(at, 1)
      }
    }
    disconnect() {
      for (let at = observed.length - 1; at >= 0; at--) {
        if (observed[at]!.callback === this.callback) observed.splice(at, 1)
      }
    }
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
 *  it, which begin `head` px down its content. A write to `scrollTop`, and a
 *  change of height that clamps it, schedule one `scroll` event to whoever
 *  listens on the element, as the browser does; `read` lets the queued
 *  events run. */
const scroller = () => {
  let client = 200
  let height = 1000
  let top = 0
  let head = 40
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
    name: "THE SECOND LIMIT: content gets shorter above, then taller than it was, before the scroll event: read as a reader, and the follow is lost",
    run: async (area) => {
      area.content(600)
      area.content(1200)
      await area.read()
      area.observed()
      await area.read()
    },
    following: false,
    atEnd: false,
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

test("on a page, a taller body moves the end even though the root's own box does not resize", async () => {
  resized.length = 0
  observed.length = 0
  const area = scroller()
  const before = globalThis.document
  globalThis.document = { documentElement: area.element, body: area.rows } as unknown as Document
  let follower: Follower | undefined
  const dispose = createRoot((dispose) => {
    follower = createFollower({
      scroller: () => area.element,
      rows: () => area.element,
      content: () => undefined,
      shown: () => true,
    })
    return dispose
  })
  try {
    flush()
    await area.read()
    follower!.arrive()
    await area.read()
    expect(area.atEnd).toBe(true)
    // The page's content grows. In a browser the root's box is the viewport,
    // so its observer does not fire; the body's content box does.
    area.content(1500)
    resizedOn(area.rows)
    await area.read()
    flush()
    expect(area.atEnd).toBe(true)
  } finally {
    dispose()
    globalThis.document = before
  }
})

test("a scroll event past the end writes nothing, and the view is still following", async () => {
  resized.length = 0
  observed.length = 0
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
    observed.length = 0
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
      expect(area.atEnd).toBe(true)
      await row.run(area)
      flush()
      expect({ following: follower!.following(), atEnd: area.atEnd }).toEqual({ following: row.following, atEnd: row.atEnd })
    } finally {
      dispose()
    }
  })
}
