/** A widget's drawing: its kind and the component that draws its view. */
import type { JSX } from "@solidjs/web"

import type { LinkComponent } from "./Line.tsx"

export interface Drawing {
  readonly kind: string
  readonly Component: (props: { readonly view: never; readonly Link: LinkComponent }) => JSX.Element
}

/** Identity, typed by the view its widget makes. */
export const defineDrawing = <View>(kind: string, Component: (props: { readonly view: View; readonly Link: LinkComponent }) => JSX.Element): Drawing =>
  ({ kind, Component: Component as Drawing["Component"] })
