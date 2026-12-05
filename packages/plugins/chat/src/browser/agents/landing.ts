/**
 * WHERE A DOOR LANDS ON THE CHATS LIST — the place the phone's Chats thumb
 * (`./ChatsThumb.tsx`) and a "needs you" press with nothing waiting
 * (`../chat/attention/reveal.ts`) put the caret. The list registers itself
 * (`./Agents.tsx`); a door focuses whichever registered list is drawn, so
 * the column scrolls it into view wherever it stands. Made and held by chat's
 * activation as the readings are (`./reading.ts`).
 */
import { createEffect } from "solid-js"
import { heldService } from "@olai/ui-primitives/held.ts"

type Surface = { readonly element: () => HTMLElement | undefined; readonly shown: () => boolean }

export const createChatsLanding = () => {
  const surfaces = new Set<Surface>()
  return {
    // THE ELEMENT COMES AS AN ACCESSOR, not as the element: a `ref` callback
    // runs with no owner in Solid 2, so the registration — which is cleaned up
    // with the component that made it — is done in the body and the ref only
    // keeps the element (`./Agents.tsx`).
    //
    // ...AND THE ANSWER IS THE WITHDRAWAL, not an `onCleanup` of this
    // activation's: the component reads WHICH landing is held in an effect's
    // compute ({@link surfaceOf}), so a withdrawn activation's registration
    // leaves with the effect's own cleanup and the replacement's is made
    // against the landing that replaced it.
    surface: (element: () => HTMLElement | undefined, shown: () => boolean) => {
      const row = { element, shown }
      surfaces.add(row)
      return () => { surfaces.delete(row) }
    },
    /** The Chats list, as a door lands on it. */
    focus: (): void => {
      [...surfaces].find((row) => row.shown() && row.element()?.isConnected === true)?.element()?.focus()
    },
  }
}
export type ChatsLanding = ReturnType<typeof createChatsLanding>
const held = heldService<ChatsLanding>()
export const holdChatsLanding = held.hold
export const chatsLanding = held.read

/**
 * THE CHATS LIST REGISTERED WITH WHICHEVER LANDING IS HELD, as a tracked read
 * rather than a value taken once in a component body. The compute is the
 * whole of the reactive read, so an activation that leaves takes its
 * registration with it and one that arrives gets the surface the component is
 * still drawing.
 */
export const surfaceOf = (
  element: () => HTMLElement | undefined,
  shown: () => boolean,
): void => {
  createEffect(() => held.read(), landing => {
    if (landing === undefined) return
    const withdraw = landing.surface(element, shown)
    return withdraw
  }, { name: "chats.surface" })
}
