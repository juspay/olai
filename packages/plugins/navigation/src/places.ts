/**
 * GOING TO A PLACE — where a page lands when somebody goes to it, rather than
 * reads on into it.
 *
 * Navigation knows two kinds of gesture, and this file is the second.
 *
 * - **Reading on** is a link pressed inside a pane: the next page of what is
 *   being read. It lands in that pane, or beside it for a pane that keeps
 *   what it draws (`./elsewhere.ts`). {@link follow} keeps it.
 * - **Going to a place** is a press in the sidebar or its folded strip, a page
 *   taken in the palette, a page a key or a command opens, a chat's row. It
 *   lands in place ({@link goToPlace}): a page goes into the pane with the
 *   caret, a wider opening becomes the window's own workspace, and an opening
 *   already drawn beside the caret focuses that pane instead of drawing it
 *   twice.
 *
 * ### Why one place decides
 *
 * Because the answer is the part that moves, and the askers move for other
 * reasons on other days. A region of the sidebar, a palette row and a
 * plugin's key each could spell "the pane with the caret" for themselves, and
 * a chat's row could spell the workspace it opens with four of the router's
 * verbs in its hands. Each spelling had to be found and changed when the
 * answer did. Now an asker says only WHAT it goes to, and navigation — which
 * owns panes, presses and the window's history — says where that lands.
 *
 * ### Found by one thing, opened as another
 *
 * A place is found by a page or by a whole layout, and opened as a workspace.
 * A page is found and opened as itself. A layout is found by its whole address
 * and opened as it. A chat is found by its own page and opened as the
 * pair of its subject and itself. That is one verb with two arguments
 * ({@link Finding} and the workspace to open), not three verbs.
 *
 * ### Which presses go to a place, and which replace the whole window
 *
 * A face marks a subtree for the gesture its links perform: {@link GOES_TO_PLACES}
 * for a press that goes to a place, and {@link OPENS_THE_WINDOW} for one that
 * replaces the whole window, even from a split. The window mark wins where both
 * are present. A face that wears no mark is read on, as it always was, and
 * `Alt` and `Alt` + `Shift` open beside under either mark.
 */
import type { Intent } from "@olai/surface"

import type { Router } from "./routing.tsx"
import type { Route } from "./routes.ts"
import { isLone, layoutHref, lone, panesOf, type Workspace } from "./workspace.ts"

/** The attribute a face marks a subtree with, when a plain press on a link in
 *  it goes to a place. An ATTRIBUTE for `./elsewhere.ts`'s reason: the reader
 *  is a document-level press handler holding an `<a>` and nothing else. */
export const GOES_TO_PLACES = "data-goes-to-places"

/** ...and the attribute as a selector, for the one `closest` that reads it. */
export const PLACES_SELECTOR = `[${GOES_TO_PLACES}]`

/** ...and the mark itself, as a face spreads it on the element whose
 *  subtree it marks (`{...PRESSES_GO_TO_PLACES}`): the sidebar's column, its
 *  folded strip, the palette's box. One spelling, so no face makes its own. */
export const PRESSES_GO_TO_PLACES = { [GOES_TO_PLACES]: "" } as const

/** ...and the mark for a press that replaces the whole window, even from a
 * split: the room words spread it on their links. */
export const OPENS_THE_WINDOW = "data-opens-the-window"

/** ...and the attribute as a selector, for the one `closest` that reads it. */
export const WINDOW_SELECTOR = `[${OPENS_THE_WINDOW}]`

/** ...and the mark itself, as a face spreads it (`{...PRESSES_OPEN_THE_WINDOW}`). */
export const PRESSES_OPEN_THE_WINDOW = { [OPENS_THE_WINDOW]: "" } as const

/** WHAT A PLACE IS FOUND BY: one page, wherever a pane shows it — alone or
 *  beside others — or a whole layout, whose pages in their order are the
 *  place. */
export type Finding =
  | { readonly page: Route }
  | { readonly whole: Workspace }

/** What a place opens as when nothing shows it: the page alone, or the layout
 *  itself. A caller with a different opening — a chat's pair — names it. */
export const openingOf = (found: Finding): Workspace => "page" in found ? lone(found.page) : found.whole

/** TWO READINGS OF "THE SAME PAGE", named where "already shows it" is read.
 *  Pass one to {@link shownIn}:
 *
 *   - {@link sameAddress}: the same address, so a pane narrowed by a filter is
 *     another page. Going to a place reads this one;
 *   - the router's own `routes.samePage`: the same page whatever its filter,
 *     for a face that means the page itself (a chat's subject door). */
export type SamePage = (a: Route, b: Route) => boolean
export const sameAddress = (href: (route: Route) => string): SamePage => (a, b) => href(a) === href(b)

/** WHERE `workspace` SHOWS WHAT `found` NAMES, by the reading `same`: the
 *  pane that shows the page; for a layout that is the same pages in the same
 *  order — what a saved layout is, widths and focus left out — the pane it has
 *  focused already, so bringing it forward moves nothing in it. `-1` where it
 *  does not show it. The one reading of "already shows it" for navigation's
 *  place rule and for a face that asks it of the page whatever its filter. */
export const shownIn = (same: SamePage, workspace: Workspace, found: Finding): number => {
  if ("whole" in found) return layoutHref(workspace) === layoutHref(found.whole) ? workspace.focus : -1
  return panesOf(workspace).findIndex((pane) => same(pane.route, found.page))
}

/** THE SCREEN AS A WRITE FOUND IT: read before a write that will make a page,
 *  and asked after it — `true` while the workspace is still the one the write
 *  started on. A write that makes a page goes to it only then: if a navigation
 *  or a pane gesture has moved the screen meanwhile, the person is elsewhere
 *  now and the made page is not pushed in front of them. The one spelling of
 *  that guard, for every door that mints a page (a new document, a new
 *  outline). */
export const screenStill = (router: Pick<Router, "workspace">): (() => boolean) => {
  const started = router.workspace()
  return () => router.workspace() === started
}

/** How a gesture landed — the answer {@link goToPlace} gives so that its
 *  table (`./places.test.ts`) can be held to it, and FOR THE TABLE ONLY: no
 *  caller branches on it, because where a place landed is the rule's
 *  business and not the asker's. The router drops it. */
export type Arrival = "in place"

/** The doors the rule spends: the window's own panes. */
export interface PlaceDoors {
  readonly here: Pick<Router, "workspace" | "focusIndex" | "focus" | "goIn" | "open" | "routes">
}

/**
 * THE ONE RULE: a page into the pane with the caret; a wider opening as the
 * window's own workspace — unless a pane in front already shows the page it is
 * found by, which is then focused rather than drawn twice.
 */
export const goToPlace = (doors: PlaceDoors, found: Finding, open: Workspace = openingOf(found)): Arrival => {
  const here = doors.here
  if (isLone(open)) {
    here.goIn(here.focusIndex(), panesOf(open)[0]!.route)
    return "in place"
  }
  const shown = "page" in found ? shownIn(sameAddress(here.routes.href), here.workspace(), found) : -1
  if (shown >= 0) here.focus(shown)
  else here.open(open)
  return "in place"
}

/** WHICH KIND OF GESTURE A PRESS ON A LINK IS: a plain press under the place
 *  mark goes to a place; under the window mark it replaces the whole window; a
 *  plain press anywhere else reads on; `Alt` and `Alt` + `Shift` open beside
 *  wherever they are pressed (`Ctrl`, `Cmd`, a plain `Shift` and the middle
 *  button never reach here: `intentOf` leaves them to the browser). */
export type Gesture = "go to a place" | "the whole window" | "read on" | "beside"
export const gestureOf = (intent: Intent, mark: "place" | "window" | undefined): Gesture =>
  intent !== "go" ? "beside" : mark === "window" ? "the whole window" : mark === "place" ? "go to a place" : "read on"
