/** A widget's drawing: its kind, where it stands, and the component that draws
 *  its view. */
import type { JSX } from "@solidjs/web"

import type { LinkComponent } from "./Line.tsx"

/** What a drawing is handed. */
export interface DrawingProps<View> {
  readonly view: View
  readonly Link: LinkComponent
  /** The instant now as the host holds it (a local stamp, `2026-08-12T08:40…`), or nothing. */
  readonly now: string | undefined
  /** Which of its kind this is on the page, from 1. */
  readonly nth: number
}

export interface Drawing {
  readonly kind: string
  /** Where it stands on the board: across the top, or down the side where the
   *  board has one. Absent, it is in the main column, at the width it was sent. */
  readonly seat?: "top" | "side"
  readonly Component: (props: DrawingProps<never>) => JSX.Element
}

/** Identity, typed by the view its widget makes, and by where it stands. */
export const defineDrawing = <View>(
  kind: string,
  Component: (props: DrawingProps<View>) => JSX.Element,
  seat?: "top" | "side",
): Drawing =>
  ({ kind, Component: Component as Drawing["Component"], ...(seat === undefined ? {} : { seat }) })
