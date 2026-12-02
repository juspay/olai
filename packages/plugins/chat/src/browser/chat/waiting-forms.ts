/** Waiting forms register with their own transcript, including hidden copies
 * of the same conversation. A reveal never searches another page's DOM. */
import { createContext, createSignal, onCleanup, useContext } from "solid-js"

export const createWaitingForms = () => {
  const [forms, setForms] = createSignal<ReadonlyArray<{ element: () => HTMLElement | undefined; waiting: () => boolean }>>([])
  return {
    first: () => forms()
      .flatMap(form => {
        const element = form.element()
        return form.waiting() && element?.isConnected === true ? [element] : []
      })
      .sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)[0],
    // THE ELEMENT COMES AS AN ACCESSOR: a `ref` callback has no owner in Solid
    // 2, and this registration is cleaned up with the form that made it, so it
    // is made in the component body and the ref only keeps the element.
    register: (element: () => HTMLElement | undefined, waiting: () => boolean) => {
      const form = { element, waiting }
      setForms(all => [...all, form])
      onCleanup(() => setForms(all => all.filter(one => one !== form)))
    },
  }
}
const context = createContext<ReturnType<typeof createWaitingForms>>()
export const WaitingFormsProvider = context
export const useWaitingForms = () => useContext(context)
