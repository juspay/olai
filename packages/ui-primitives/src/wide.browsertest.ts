/**
 * WHEN A PAGE HAS ENOUGH ROOM FOR A MARGIN — measured from its own box, once,
 * over a ResizeObserver and released with the owner that made it.
 */
import { expect, test } from "bun:test"
import { createRoot, createSignal, flush } from "solid-js"

import { createWide } from "./wide.ts"

type Callback = (entries: ReadonlyArray<ResizeObserverEntry>, observer: ResizeObserver) => void

class FakeResizeObserver {
  static made: Array<FakeResizeObserver> = []
  readonly observed: Array<Element> = []
  disconnected = false
  constructor(readonly callback: Callback) {
    FakeResizeObserver.made.push(this)
  }
  observe(element: Element): void {
    this.observed.push(element)
  }
  unobserve(): void {}
  disconnect(): void {
    this.disconnected = true
  }
  fire(): void {
    this.callback([], this as unknown as ResizeObserver)
  }
}

const withBrowser = <A>(body: () => A): A => {
  const global = globalThis as unknown as {
    ResizeObserver?: typeof ResizeObserver
    getComputedStyle?: typeof getComputedStyle
  }
  const original = global.ResizeObserver
  const originalStyle = global.getComputedStyle
  FakeResizeObserver.made = []
  global.ResizeObserver = FakeResizeObserver as unknown as typeof ResizeObserver
  global.getComputedStyle = (() => ({ fontSize: "18px" })) as unknown as typeof getComputedStyle
  try {
    return body()
  } finally {
    if (original === undefined) delete global.ResizeObserver
    else global.ResizeObserver = original
    if (originalStyle === undefined) delete global.getComputedStyle
    else global.getComputedStyle = originalStyle
  }
}

test("createWide answers false until the element exists, follows its box, and stops observing on cleanup", () => {
  withBrowser(() => {
    const [element, setElement] = createSignal<HTMLElement | undefined>(undefined)
    let width = 1100
    const box = {
      getBoundingClientRect: () => ({ width, height: 800, x: 0, y: 0, top: 0, left: 0, right: width, bottom: 800, toJSON: () => ({}) }),
      ownerDocument: { documentElement: {} },
    } as unknown as HTMLElement
    const { wide, dispose } = createRoot((dispose) => ({ wide: createWide(element, 56), dispose }))
    expect(wide()).toBe(false)
    setElement(box)
    flush()
    expect(wide()).toBe(true)
    const observer = FakeResizeObserver.made[0]!
    expect(observer.observed).toContain(box)
    width = 1000
    observer.fire()
    flush()
    expect(wide()).toBe(false)
    width = 1020
    observer.fire()
    flush()
    expect(wide()).toBe(true)
    dispose()
    expect(observer.disconnected).toBe(true)
  })
})
