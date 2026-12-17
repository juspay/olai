/**
 * IS THIS ELEMENT WIDE ENOUGH FOR A MARGIN?
 *
 * Measured from the element's own box over a ResizeObserver, so a page that
 * is narrowed by a split pane or widened by a bigger window answers for its
 * own width rather than the window's. `false` before the element exists, and
 * the observer is disconnected with the owner that made it.
 */
import { type Accessor, createContext, createEffect, createSignal, onCleanup, useContext } from "solid-js"

/** Whether the page this is drawn in is wide enough for a margin, provided
 *  by the page that measured itself. */
export const PageWideContext = createContext<Accessor<boolean>>(() => false)
export const usePageWide = (): Accessor<boolean> => useContext(PageWideContext)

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
      // A rem is the reader's root font size, which olai sets at 18px.
      const root = el.ownerDocument?.documentElement
      const read = typeof getComputedStyle === "function" ? getComputedStyle : undefined
      const fontSize = root === undefined || root === null || read === undefined ? NaN : parseFloat(read(root).fontSize)
      const rem = Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 16
      const min = minRem * rem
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
