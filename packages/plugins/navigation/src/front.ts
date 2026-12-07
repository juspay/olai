/**
 * WHICH PAGE DRAWS A ROUTE, where the answer is the front page's seat
 * (`./index.ts`'s `frontPage`). Arithmetic over values, so it has a unit test
 * (`./front.test.ts`) rather than only a browser to prove it.
 *
 * The seat's occupant draws the bare front page and nothing else: `/` with no
 * filter and nothing to reveal. `/?q=…` is the first outline narrowed and
 * `/#<id>` reveals a row in it, whoever sits here, and with the seat empty
 * every route goes to the content handlers as it always did.
 */
import type { Route } from "./routes.ts"

/** The bare `/`: no address, no filter, nothing to reveal. */
export const isFrontPage = (route: Route): boolean =>
  route.kind === "at" && route.address === null && route.filter === undefined && route.reveal !== true

/** The occupant that draws this route, or `undefined` when the content
 *  handlers do. */
export const frontPageFor = <T>(route: Route, seated: T | undefined): T | undefined =>
  seated !== undefined && isFrontPage(route) ? seated : undefined

/** **Go home**'s hint, true of whichever page `/` draws. */
export const homeHint = (seated: { readonly title: string } | undefined): string =>
  seated === undefined ? "Open the first outline" : `Open ${seated.title}`
