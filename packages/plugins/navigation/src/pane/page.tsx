/**
 * ONE PANE'S PAGE, under the router it navigates and the pane it is drawn in —
 * what the `state` service's `page` hands a layout for each pane.
 *
 * THE PANE'S ID IS READ ONCE, in one memo, and the provider is handed that
 * answer. A row reads its pane's id through the provider; read straight off
 * `router.panes()`, every such read subscribed to the whole list of panes, so
 * opening a pane beside a long outline woke every row of it for an id that
 * had not moved (juspay/olai#766). The memo moves only when this pane's own
 * id does.
 */
import { createMemo, type Accessor } from "solid-js"
import type { JSX } from "@solidjs/web"

import { PaneProvider } from "./context.tsx"
import { RouterProvider, type Router } from "../routing.tsx"

export function PanePage(props: {
  readonly router: Router
  readonly at: Accessor<number>
  readonly children: JSX.Element
}) {
  const id = createMemo(() => props.router.panes()[props.at()]?.id)
  return (
    <RouterProvider router={props.router}>
      <PaneProvider index={props.at()} id={id()}>{props.children}</PaneProvider>
    </RouterProvider>
  )
}
