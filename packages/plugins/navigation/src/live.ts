import { randomUuid } from "@olai/web/client/uuid.ts"
import type { Lane, Router } from "./routing.tsx"
import {
createSignal,
createMemo,
createStore,
onCleanup,
untrack
} from "solid-js"

import {
asTheyWere,
landingIn,
landingOf,
type Landings,
landingsOf,
marked,
nowhere,
spent
} from "./landing.ts"
import { createReveal } from "./reveal.ts"
import type { Route } from "./routes.ts"
import { routing } from "./pages.ts"
import {
addressesOf,
closeAt,
closeFocused,
collapseAt,
expandAt,
focusAt,
focusBy,
focusedRoute,
isLone,
type Layout,
type Leaf,
navigateIn,
openRight,
panesOf,
reorder as reorderPanes,
resizeTo,
type Workspace,
} from "./workspace.ts"

import type { PageInfo } from "./index.ts"
import { createPaneState } from "./pane/state.ts"

// A report and the focused-page projection expose the same semantic fields.
const samePageInfo = (a: PageInfo | undefined, b: PageInfo | undefined) =>
  a?.file === b?.file && a?.title === b?.title && a?.history === b?.history && a?.pending === b?.pending && a?.failure === b?.failure

/** One workspace and its reports. Its root belongs to navigation, not to the
 * tab strip or to a particular layout mode. Only the front lane writes history. */
export function createLane(seed: Workspace, shared: Pick<Router, "lane" | "goTo">,
  shown: () => boolean, write: (next: Workspace, how: "push" | "replace", apply: () => void) => void, initialAddress?: string) {
  // WHERE EACH PANE IS is the pane's own, and what it SHOWS is the reading of
  // that address under the claim table as it stands (`./pane/state.ts`). A
  // plugin switched on claims the URL already in the bar — Back into a
  // disabled journal followed by enabling journal — and the pane moves in the
  // same flush as the table, with nothing written back into the workspace the
  // table's readers are drawn from.
  const first = seed
  const { workspace, standing, setWorkspace, panes, ids, focusIndex, split } =
    createPaneState(first, routing, initialAddress === undefined ? undefined : addressesOf(initialAddress))
  const [landings, setLandings] = createSignal<Landings>(landingsOf(first))
  /** The pane's reading as it STANDS, for the imperative half — a verb and an
   *  act both decide from the panes as the last write left them. */
  const readingAt = (index: number): Route | undefined => panesOf(standing())[index]?.route

  // EVERY VERB BELOW DECIDES FROM THE WORKSPACE AS IT STANDS, never from the
  // signal: two of them in one frame (a pane opened and then reordered, a tab
  // store closing one and focusing another) is the second deciding from what
  // the first wrote, and a signal read answers with the frame before it.
  const commit = (next: Workspace, how: "push" | "replace", land: (all: Landings) => Landings, keys?: readonly string[]) => {
    write(next, how, () => { setLandings(land); setWorkspace(next, keys) })
  }
  const [reports, setReports] = createStore<Record<string, (() => PageInfo) | undefined>>({})
  const reported = new Map<string, () => PageInfo>()
  const info = (index: number) => reports[panes()[index]?.id ?? ""]?.()
  const focused = createMemo(() => info(focusIndex()), { equals: samePageInfo })
  // WHICH PANE THE REVEAL LANDS IN is named by identity and resolved here,
  // against the panes as they stand: the landing is applied a flush or more
  // after the press asked for the reading, and by then a pane may have moved.
  // A pushed reveal is the only one that lands here — a reveal address a pane
  // HOLDS is the pane's own reading of it (`./reveal.ts`), not a navigation.
  const resolving = createReveal(panes, (pane, route) => {
    const index = ids().indexOf(pane)
    if (index < 0) return
    if (route) commit(navigateIn(standing(), index, route), "push", all => marked(all, index, route, landingOf(route)))
    else commit(focusAt(standing(), index), "replace", asTheyWere)
  })
  const goIn = (index: number, next: Route): void => {
    if (resolving.follow(index, next)) return
    commit(
      navigateIn(standing(), index, next),
      "push",
      (all) => marked(all, index, next, landingOf(next)),
    )
  }
  const replaceIn = (index: number, next: Route): void => {
    // A REPLACE IS NOT AN ARRIVAL — it is the same page at a different address
    // (a filter narrowed, a focus recorded), and the scroll is deliberately
    // left where it is. So this pane is owed nothing, and no other pane hears.
    commit(
      navigateIn(standing(), index, next),
      "replace",
      (all) => marked(all, index, next, undefined),
    )
  }


  const value: Lane = {
    ...shared, shown, panes, focusIndex, split, info, focused,
    // TWO PHASES: the memo is made in the page's body, which owns it; the entry
    // is written once the page is on screen, by the setup the caller hands to
    // `onSettled`, and removed with the page. Whose entry is in is kept plainly
    // beside the store, because the removal must know at once.
    report(index, reading) {
      const row = createMemo(reading, { equals: samePageInfo })
      return () => {
        const id = ids()[untrack(index)]!
        reported.set(id, row)
        setReports((all) => { all[id] = row })
        return () => {
          if (reported.get(id) !== row) return
          reported.delete(id)
          setReports((all) => { delete all[id] })
        }
      }
    },
    // THE ROSTER-DEPENDENT HALF OF THE GRAMMAR, on the router that holds the
    // routes — one binding over this row's own claim table (`./pages.ts`), so
    // every `<Link>`, every pane label and every consuming row asks one thing.
    routes: routing,
    workspace,
    route: createMemo(() => focusedRoute(workspace()), { name: "lane.route" }),
    // WHAT A PANE IS OWED is read against the page it is SHOWING: the mark on
    // it was made by an act about the page it was showing then, and an address
    // that has come to mean something else since owes the pane what the new
    // reading names (`./landing.ts`'s `Mark`).
    landing: (index) => {
      const route = panes()[index]?.route()
      return route === undefined ? undefined : landingIn(routing, landings(), index, route)
    },
    landed: (index, file, at) => {
      const route = readingAt(index)
      if (route === undefined) return
      setLandings((all) => spent(routing, all, index, route, file, at))
    },
    go: (next) => goIn(standing().focus, next),
    goIn,
    revealState: (index) => panes()[index]?.revealState(),
    replace: (next) => replaceIn(standing().focus, next),
    replaceIn,
    open: (next) => commit(next, "push", () => landingsOf(next)),
    openWorkspaceRight: (from, next, forceNew) => {
        let after = standing(), cursor = from
        const nextIds = [...ids()]
        for (const [offset, pane] of panesOf(next).entries()) {
          const before = nextIds.length
          after = openRight(after, cursor, pane.route, forceNew === true || offset > 0)
          cursor = after.focus
          if (panesOf(after).length > before) nextIds.splice(cursor, 0, randomUuid())
        }
        commit({ ...after, focus: from + 1 }, "push", () => landingsOf(after), nextIds)
    },
    openRight: (from, next, forceNew) => {
      const after = openRight(standing(), from, next, forceNew === true)
      // A PANE IS BORN, so every index at or after it means a different pane
      // than it did a moment ago: only the arrival this verb is about survives.
      const nextIds = [...ids()]
      if (panesOf(after).length > nextIds.length) nextIds.splice(after.focus, 0, randomUuid())
      commit(after, "push", () => marked(nowhere(after), after.focus, next, landingOf(next)), nextIds)
    },
    close: (index) => {
      const here = standing()
      const after = index === undefined ? closeFocused(here) : closeAt(here, index)
      if (after === here) return
      // Closing the second-to-last returns a plain page: push, so Back
      // restores the split. A pane is gone, so the indices moved.
      const nextIds = [...ids()]
      nextIds.splice(index ?? here.focus, 1)
      commit(after, "push", () => nowhere(after), nextIds)
    },
    focus: (index) => {
      const here = standing()
      const after = focusAt(here, index)
      if (after.focus === here.focus) return
      // Focus is part of the address so a reload restores it, but it is
      // not a page you went TO: replace, so Back is not an un-focus. No pane
      // changed page, so no pane's landing changed either.
      commit(after, "replace", asTheyWere)
    },
    stepFocus: (delta) => {
      const here = standing()
      if (isLone(here)) return
      const after = focusBy(here, delta)
      if (after.focus === here.focus) return
      commit(after, "replace", asTheyWere)
    },
    collapse: (index) => {
      commit(collapseAt(standing(), index), "replace", asTheyWere)
    },
    expand: (index) => {
      commit(expandAt(standing(), index), "replace", asTheyWere)
    },
    resize: (widths) => {
      commit(resizeTo(standing(), widths), "replace", asTheyWere)
    },
    reorder: (from, to) => {
      // The panes are permuted, so every mark names the wrong one.
      const here = standing()
      const after = reorderPanes(here, from, to)
      if (after === here) return
      const leaves = (layout: Layout): readonly Leaf[] => layout.kind === "leaf" ? [layout] : layout.children.flatMap(child => leaves(child.layout))
      const before = leaves(here.layout)
      const keys = ids()
      // Reorder moves sibling subtrees, which can contain several leaves.
      const nextIds = leaves(after.layout).map(pane => keys[before.indexOf(pane)]!)
      commit(after, "push", () => nowhere(after), nextIds)
    },

  }
  // `standing` is the workspace as it stands, which is what the ROUTER decides
  // from: a lane brought to the front in the same frame it was navigated in
  // must be written to the bar as it is now, not as the signal last published.
  //
  // A WORKSPACE THE ROUTER PARSED COMES WITH THE ADDRESS IT PARSED, because
  // the panes keep the address rather than the route read out of it: a pane
  // whose plugin is not mounted prints the front page, and re-printing the
  // routes here would move a Back into a disabled plugin's page home.
  return { value, standing, revealVisible: (route: Route) => resolving.visible(standing().focus, route), setWorkspace: (next: Workspace, requested?: string) => setWorkspace(next, undefined, requested === undefined ? undefined : addressesOf(requested)), setLandings }
}
