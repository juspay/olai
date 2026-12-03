/** Waiting forms register with their own transcript, including hidden copies
 * of the same conversation. A reveal never searches another page's DOM. */
import { createContext, onSettled, useContext } from "solid-js"

/** The one thing the reveal is looking for, spelled off the panel's own
 *  declared handle: `./AskForm.tsx` writes `data-asking` on the row it draws,
 *  and a question still waiting on somebody is the row whose flag is still on. */
const ASKING = "true"

export const createWaitingForms = () => {
  /** THE FORMS THIS TRANSCRIPT HAS DRAWN, as a plain list beside the
   *  registration rather than a signal.
   *
   *  A list of forms is not state anybody paints. It was one, and the cost was
   *  a tear: a row landing drew its form, the form's registration wrote the
   *  signal, and the reveal effect — which reads the row list — ran a second
   *  time in the same frame for one row arriving (Solid's EFFECT_RELAY_TEAR).
   *  What the reveal actually asks of this list is a MEASUREMENT — is the form
   *  on screen, and is it still waiting — so the list is read in the effect's
   *  apply, off the DOM, and nothing here wakes anything. */
  const forms: Array<() => HTMLElement | undefined> = []
  return {
    /** The first form still waiting on somebody, in the order a reader meets
     *  them. Measured, not tracked: `isConnected` and `data-asking` are the
     *  page's own answer at the moment the apply asks. */
    first: (): HTMLElement | undefined => forms
      .flatMap(form => {
        const element = form()
        return element?.isConnected === true && element.dataset.asking === ASKING ? [element] : []
      })
      .sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)[0],
    // THE ELEMENT COMES AS AN ACCESSOR: a `ref` callback has no owner in Solid
    // 2, and this registration is cleaned up with the form that made it, so it
    // is made in the component body and the ref only keeps the element. The
    // list is a plain array, so the registration lands with the form's own
    // first frame — which is the frame the reveal is waiting for — and the
    // cleanup takes it back out with the form's owner.
    register: (element: () => HTMLElement | undefined) => {
      forms.push(element)
      onSettled(() => {
        return () => {
          const at = forms.indexOf(element)
          if (at !== -1) forms.splice(at, 1)
        }
      })
    },
  }
}
const context = createContext<ReturnType<typeof createWaitingForms>>()
export const WaitingFormsProvider = context
export const useWaitingForms = () => useContext(context)
