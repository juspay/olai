import { type Accessor, createEffect, createSignal } from "solid-js"

/**
 * HOW TALL AN ELEMENT IS, as it is drawn now — for a page that pins something
 * and publishes how much room it takes (`olai-plugin-layout/clearance`'s
 * `PAGE_HEAD`).
 *
 * MEASURED, not a constant: a pinned head wraps and grows a strip, so a
 * number written down is wrong the first time its words are longer. The
 * observer is the caller's: started once the element exists, disconnected when
 * it goes or is replaced, and with the owner that called this. `undefined`
 * until the first measure.
 */
export function createHeight(element: Accessor<HTMLElement | undefined>): Accessor<number | undefined> {
  const [height, setHeight] = createSignal<number>()
  createEffect(element, (drawn) => {
    if (drawn === undefined) return
    const seen = new ResizeObserver(() => setHeight(drawn.getBoundingClientRect().height))
    seen.observe(drawn)
    return () => seen.disconnect()
  })
  return height
}
