import { expect, test } from "bun:test"
import { createRoot, flush } from "solid-js"
import { createWatchings, type Watching } from "./watching.ts"

/**
 * THE TWO ANSWERS, and the difference between them is the whole of what an
 * acknowledgement may be gated on: a beat from another window is a reason not
 * to chime and no reason at all to say a line has been read.
 */
test("a roster shares one channel and three visibility listeners, all released", () => {
  const saved = Object.fromEntries(["window", "document", "BroadcastChannel"].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  let listeners = 0
  let channels = 0
  let made: Channel | undefined
  class Target extends EventTarget {
    override addEventListener(...args: Parameters<EventTarget["addEventListener"]>) { listeners++; super.addEventListener(...args) }
    override removeEventListener(...args: Parameters<EventTarget["removeEventListener"]>) { listeners--; super.removeEventListener(...args) }
  }
  class Channel extends EventTarget {
    constructor(_name: string) { super(); channels++; made = this }
    postMessage(_value: unknown) {}
    close() { channels-- }
  }
  let stop: (() => void) | undefined
  try {
    for (const [key, value] of Object.entries({ window: new Target(), document: Object.assign(new Target(), { visibilityState: "hidden", hasFocus: () => false }), BroadcastChannel: Channel })) {
      Object.defineProperty(globalThis, key, { value, configurable: true })
    }
    const watched = createRoot(dispose => {
      stop = dispose
      const watch = createWatchings()
      const first = watch(() => true, "node-0")
      const rest: Array<Watching> = []
      for (let i = 1; i < 200; i++) rest.push(watch(() => false, `node-${i}`))
      return { first, rest }
    })
    flush()
    for (const other of watched.rest) expect(other.watched()).toBe(false)
    // THIS DOCUMENT is hidden, so it is not the one looking — however loudly
    // another window says that it is. `watched` takes a sibling's word for it
    // (the chime it exists to stop is the point), and `here` does not: an
    // acknowledgement gated on that would write a line down as read on the
    // strength of a beat from a window that may have looked away a moment
    // ago, which is exactly the window `WATCHED_LAPSE` covers.
    expect(watched.first.here()).toBe(false)
    made!.dispatchEvent(new MessageEvent("message", { data: "node-0" }))
    flush()
    expect(watched.first.watched()).toBe(true)
    expect(watched.first.here()).toBe(false)
    expect(channels).toBe(1)
    expect(listeners).toBe(3)
    stop?.()
    stop = undefined
    expect(channels).toBe(0)
    expect(listeners).toBe(0)
  } finally {
    stop?.()
    for (const [key, descriptor] of Object.entries(saved)) {
      if (descriptor === undefined) Reflect.deleteProperty(globalThis, key)
      else Object.defineProperty(globalThis, key, descriptor)
    }
  }
})
