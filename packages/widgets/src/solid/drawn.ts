/** A widget's drawing: its kind and the component that draws its view. */
import type { JSX } from "@solidjs/web"

import type { LinkComponent } from "./Line.tsx"

export interface Drawing {
  readonly kind: string
  readonly Component: (props: {
    readonly view: never
    readonly Link: LinkComponent
    /** The instant now as the host holds it (a local stamp, `2026-08-12T08:40…`), or nothing. */
    readonly now: string | undefined
  }) => JSX.Element
}

/** Identity, typed by the view its widget makes. */
export const defineDrawing = <View>(kind: string, Component: (props: {
  readonly view: View
  readonly Link: LinkComponent
  /** The instant now as the host holds it (a local stamp, `2026-08-12T08:40…`), or nothing. */
  readonly now: string | undefined
}) => JSX.Element): Drawing =>
  ({ kind, Component: Component as Drawing["Component"] })
