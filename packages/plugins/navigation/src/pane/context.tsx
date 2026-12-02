/**
 * Which pane a component is drawn in.
 *
 * A `<Link>` inside a pane navigates THAT pane; one in the sidebar or the
 * palette navigates the focused pane. The difference is this context: it is
 * set around each pane's page and nowhere else, so a caller that is not
 * under a pane does not have to be told it is not.
 */

import { createContext, useContext } from "solid-js"
import type { JSX } from "@solidjs/web"
import { randomUuid } from "@olai/web/client/uuid.ts"

export interface PaneHere {
  readonly id: string
  readonly element?: HTMLElement
  readonly index: number
}

const PaneContext = createContext<PaneHere | null>(null)

export function PaneProvider(props: {
  readonly id?: string
  readonly element?: HTMLElement
  readonly index: number
  readonly children: JSX.Element
}) {
  // A STABLE value with a getter, not `{ index: props.index }` minted
  // each render. `useHere` captures the context object once; a new
  // object per focus change would leave it holding the index the pane
  // was born with, so a narrow-screen tab tap would light the tab and
  // leave the page, and a close would read a slot that is gone.
  const parent = useContext(PaneContext)
  const fallbackId = parent?.id ?? randomUuid()
  const here: PaneHere = {
    get id() { return props.id ?? fallbackId },
    get element() { return props.element ?? parent?.element },
    get index() {
      return props.index
    },
  }
  return (
    <PaneContext value={here}>
      {props.children}
    </PaneContext>
  )
}

/** The pane this component is drawn in, or `undefined` for chrome that
 *  sits outside every pane (the sidebar, the palette, the header). */
export const usePane = (): PaneHere | undefined => useContext(PaneContext) ?? undefined
