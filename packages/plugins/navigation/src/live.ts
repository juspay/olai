import { randomUuid } from "@olai/web/client/uuid.ts"
import type { Lane, Router } from "./routing.tsx"
import {
createEffect,
createSignal,
createMemo,
createStore,
onCleanup,
untrack
} from "solid-js"

import {
asTheyWere,
type Landing,
landingOf,
type Landings,
landingsOf,
marked,
NOWHERE,
spent
} from "./landing.ts"
import { createReveal } from "./reveal.ts"
import type { Route } from "./routes.ts"
import { routing } from "./pages.ts"
import {
closeAt,
closeFocused,
collapseAt,
expandAt,
focusAt,
focusBy,
focusedRoute,
hrefOfWorkspace,
isLone,
type Layout,
type Leaf,
navigateIn,
openRight,
panesOf,
reorder as reorderPanes,
resizeTo,
type Workspace,
workspaceOf,
} from "./workspace.ts"

import type { PageInfo } from "./index.ts"
import { createPaneState } from "./pane/state.ts"

// A report and the focused-page projection expose the same semantic fields.
const samePageInfo = (a: PageInfo | undefined, b: PageInfo | undefined) =>
  a?.file === b?.file && a?.title === b?.title && a?.history === b?.history && a?.pending === b?.pending && a?.failure === b?.failure

/** One workspace and its reports. Its root belongs to navigation, not to the
 * tab strip or to a particular layout mode. Only the front lane writes history. */
export function createLane(seed: Workspace, shared: Pick<Router, "lane">,
  shown: () => boolean, write: (next: Workspace, how: "push" | "replace", apply: () => void) => void, initialAddress?: string) {
  // THE ADDRESS THE LANE IS AT, written where the lane moves (`commit`, and
  // the router's own `setWorkspace` below). A signal, so the claim-table check
  // below parses the address as it is when it runs, never one from an earlier
  // frame that a navigation has since replaced.
  const [address, setAddress] = createSignal(initialAddress ?? hrefOfWorkspace(routing, seed))
  const first = seed
  const { workspace, standing, setWorkspace, panes, ids, focusIndex, split } = createPaneState(first, routing)
  const [landings, setLandings] = createSignal<Landings>(landingsOf(first))

  // A newly available plugin can claim the address already in the bar (for
  // example, Back into a disabled journal followed by enabling journal).
  // Reinterpret those routes when the claim table changes without navigating
  // or replacing the route objects that still mean the same thing.
  //
  // THE READING IS ALL THE COMPUTE'S, which is what makes this effect run
  // again at all: parsing the address asks the claim table, and so does
  // telling two addresses apart. What the apply is handed is what CHANGED —
  // the workspace to put up, under the pane owners it already has, and the
  // landing each moved pane is owed — or nothing, which is the ordinary
  // frame. The workspace it reinterprets is the one as it STANDS rather than
  // the signal: this is about the claim table moving, and a workspace this
  // lane has just navigated to is already the reading of its own address.
  createEffect(
    () => {
      const current = standing()
      const previous = panesOf(current)
      const arrivals: Array<readonly [number, Landing | undefined]> = []
      let next = current
      for (const [index, pane] of panesOf(workspaceOf(routing, address())).entries()) {
        const before = previous[index]?.route
        if (before === undefined) continue
        if (before.kind === pane.route.kind && routing.href(before) === routing.href(pane.route)
          && (before.kind !== "plugin" || pane.route.kind !== "plugin"
            || before.source === pane.route.source)) continue
        next = navigateIn(next, index, pane.route)
        arrivals.push([index, landingOf(pane.route)])
      }
      return next === current ? null : { next: { ...next, focus: current.focus }, arrivals, keys: ids() }
    },
    (change) => {
      if (change === null) return
      // As a function of what they were, so the write needs no read of its own.
      setLandings(all => change.arrivals.reduce((marks, [index, land]) => marked(marks, index, land), all))
      // The panes are the panes they were — only their routes were read again
      // — so they are named by key rather than by the addresses just reread.
      setWorkspace(change.next, change.keys)
    },
  )

  // EVERY VERB BELOW DECIDES FROM THE WORKSPACE AS IT STANDS, never from the
  // signal: two of them in one frame (a pane opened and then reordered, a tab
  // store closing one and focusing another) is the second deciding from what
  // the first wrote, and a signal read answers with the frame before it.
  const commit = (next: Workspace, how: "push" | "replace", land: (all: Landings) => Landings, keys?: readonly string[]) => {
    write(next, how, () => { setAddress(hrefOfWorkspace(routing, next)); setLandings(land); setWorkspace(next, keys) })
  }
  const [reports, setReports] = createStore<Record<string, (() => PageInfo) | undefined>>({})
  const reported = new Map<string, () => PageInfo>()
  const info = (index: number) => reports[panes()[index]?.id ?? ""]?.()
  const focused = createMemo(() => info(focusIndex()), { equals: samePageInfo })
  // WHICH PANE THE REVEAL LANDS IN is named by identity and resolved here,
  // against the panes as they stand: the landing is applied a flush or more
  // after the reading was asked for, and by then a pane may have moved.
  const resolving = createReveal(panes, (pane, route, how) => {
    const index = ids().indexOf(pane)
    if (index < 0) return
    if (route) commit(navigateIn(standing(), index, route), how, all => marked(all, index, landingOf(route)))
    else commit(focusAt(standing(), index), "replace", asTheyWere)
  })
  const goIn = (index: number, next: Route): void => {
    if (resolving.follow(index, next)) return
    commit(
      navigateIn(standing(), index, next),
      "push",
      (all) => marked(all, index, landingOf(next)),
    )
  }
  const replaceIn = (index: number, next: Route): void => {
    // A REPLACE IS NOT AN ARRIVAL — it is the same page at a different address
    // (a filter narrowed, a focus recorded), and the scroll is deliberately
    // left where it is. So this pane is owed nothing, and no other pane hears.
    commit(
      navigateIn(standing(), index, next),
      "replace",
      (all) => marked(all, index, undefined),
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
    route: createMemo(() => focusedRoute(workspace())),
    landing: (index) => landings().get(index),
    landed: (index, file, at) =>
      setLandings((all) => spent(all, index, file, at)),
    go: (next) => goIn(standing().focus, next),
    goIn,
    revealState: resolving.status,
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
      commit(after, "push", () => marked(NOWHERE, after.focus, landingOf(next)), nextIds)
    },
    close: (index) => {
      const here = standing()
      const after = index === undefined ? closeFocused(here) : closeAt(here, index)
      if (after === here) return
      // Closing the second-to-last returns a plain page: push, so Back
      // restores the split. A pane is gone, so the indices moved.
      const nextIds = [...ids()]
      nextIds.splice(index ?? here.focus, 1)
      commit(after, "push", () => NOWHERE, nextIds)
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
      commit(after, "push", () => NOWHERE, nextIds)
    },

  }
  // `standing` is the workspace as it stands, which is what the ROUTER decides
  // from: a lane brought to the front in the same frame it was navigated in
  // must be written to the bar as it is now, not as the signal last published.
  return { value, standing, revealVisible: (route: Route) => resolving.visible(standing().focus, route), setWorkspace: (next: Workspace, requested?: string) => { setAddress(requested ?? hrefOfWorkspace(routing, next)); setWorkspace(next) }, setLandings }
}
