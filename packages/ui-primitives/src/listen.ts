/**
 * A NATIVE LISTENER ON THE ELEMENT A COMPONENT DRAWS, put on from its `ref`:
 * `ref={listen("olai-navigated", go)}`, or with options,
 * `ref={listen("click", stop, { capture: true })}`.
 *
 * Solid's own `onX` props are delegated to the document and take no listener
 * options, and Solid 2 has no `on:` for the rest: a ref callback is how Solid 2
 * spells a native listener (its CHEATSHEET, "Attributes").
 *
 * The listener belongs to the element and goes with it. Nothing outlives the
 * element, so there is nothing to clean up and no owner to hold it — which is
 * why a static contract may draw one, where it may not acquire a resource.
 */
export function listen<K extends keyof HTMLElementEventMap>(
  type: K,
  handler: (event: HTMLElementEventMap[K]) => void,
  options?: AddEventListenerOptions,
): (element: HTMLElement) => void
export function listen(type: string, handler: (event: Event) => void, options?: AddEventListenerOptions): (element: HTMLElement) => void
export function listen(type: string, handler: (event: Event) => void, options?: AddEventListenerOptions): (element: HTMLElement) => void {
  return (element) => element.addEventListener(type, handler, options)
}
