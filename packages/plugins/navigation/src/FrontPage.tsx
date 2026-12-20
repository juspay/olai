/**
 * THE FRONT PAGE'S HOST — the occupant of `navigation.front-page`
 * (`./index.ts`'s `frontPage`), drawn in the pane chrome every page wears.
 *
 * The chrome is navigation's, as it is for a self-drawn plugin page
 * (`./SelfDrawnPage.tsx`): `data-href`, focus on press, and the title the pane
 * reports, which is the occupant's own. `pending: false` always, for the same
 * reason as there: the occupant owns its loading state and says so in what it
 * draws.
 */
import { onSettled } from "solid-js"
import { Dynamic } from "@solidjs/web"
import type { FrontPage } from "./index.ts"
import { useHere, useHereRoute, useRouter } from "./routing.tsx"
import { TESTID } from "./testids.ts"

export function FrontPageHost(props: { readonly seat: FrontPage }) {
  const router = useRouter(), here = useHere()
  const route = useHereRoute()
  onSettled(router.report(here, () => ({ pending: false, title: props.seat.title })))
  return (
    <main
      class="relative flex min-w-0 flex-1 flex-col"
      data-testid={TESTID.pane}
      data-pane={String(here())}
      data-pane-focused={here() === router.focusIndex() ? "true" : undefined}
      data-href={router.routes.href(route())}
      onPointerDown={() => router.focus(here())}
    >
      <Dynamic component={props.seat.Page} index={here()} />
    </main>
  )
}
