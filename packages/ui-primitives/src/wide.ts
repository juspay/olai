/**
 * IS THIS ELEMENT WIDE ENOUGH FOR A MARGIN?
 *
 * Measured from the element's own box over a ResizeObserver, so a page that
 * is narrowed by a split pane or widened by a bigger window answers for its
 * own width rather than the window's. `false` before the element exists, and
 * the observer is disconnected with the owner that made it.
 */
import { type Accessor, createEffect, createSignal, onCleanup } from "solid-js"

export const createWide = (
  element: Accessor<HTMLElement | undefined>,
  minRem: number,
): Accessor<boolean> => {
  const [wide, setWide] = createSignal(false)
  let observer: ResizeObserver | undefined
  const stop = () => {
    observer?.disconnect()
    observer = undefined
  }
  createEffect(
    () => element(),
    (el) => {
      stop()
      if (el === undefined) {
        setWide(false)
        return
      }
      // Like a CSS media query's rem, the threshold is measured against the
      // browser's 16px baseline rather than a reader's root size preference.
      const min = minRem * 16
      const measure = () => setWide(el.getBoundingClientRect().width >= min)
      measure()
      if (typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(measure)
        observer.observe(el)
      }
    },
  )
  onCleanup(stop)
  return wide
}
