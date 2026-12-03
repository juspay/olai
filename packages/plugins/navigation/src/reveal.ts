import { createEffect, createMemo, createStore, mapArray, onCleanup, snapshot, type Accessor } from "solid-js"
import type { LivePane } from "./routing.tsx"
import { atElement, fileNamed, type Route } from "./routes.ts"
import { nodeTargets } from "./nodes.ts"
import { directory, fileClaims } from "./pages.ts"

export type RevealState = "finding" | "missing" | "unavailable"
type How = "push" | "replace"

/** The node a reveal route asks for, or nothing. */
const revealed = (route: Route): string | undefined =>
  route.kind === "at" && route.reveal && route.address?.kind === "node" ? route.address.id : undefined

/** A lane resolves each pane's reveal reactively: one reading of the node's
 *  home per node and provider, landing once the claim table names the file.
 *  A followed link is ASKED while the pane keeps its page and lands as a push;
 *  a reveal route already in the pane (first paint, a split) resolves in place
 *  of its own entry. Nothing is retried here; the provider re-asks on its wire.
 *
 *  The landing names its pane by ID rather than by position: which pane that
 *  is cannot be read where the landing is applied, and the lane turns the
 *  identity into a position against the panes as they stand. */
export function createReveal(panes: Accessor<readonly LivePane[]>, arrive: (pane: string, route: Route | undefined, how: How) => void) {
  const [status, setStatus] = createStore<Record<string, RevealState | undefined>>({})
  const [asked, setAsked] = createStore<Record<string, { readonly id: string; readonly at: Route } | undefined>>({})
  const ready = createMemo(() => !!fileClaims() && directory()?.standing() !== "reading")
  const watch = mapArray(panes, pane => {
    /** WHAT THIS PANE IS LOOKING FOR, and how it will land. An ask carries the
     *  route it was made against, so it is spent the moment the pane's page
     *  moves on and the pane is back to resolving the reveal route it holds. */
    const want = createMemo(() => {
      const route = pane.route(), ask = asked[pane.id]
      // THE ROUTE THE ASK WAS MADE AGAINST, taken RAW. A store wraps every
      // object it holds in a proxy of its own, so the `at` read back out of
      // one is never the route object the pane handed over — and identity is
      // the whole of this comparison. Without `snapshot` the ask is spent on
      // the frame it is made, `sought` below never asks the provider, and a
      // followed link never lands.
      return ask !== undefined && snapshot(ask).at === route
        ? { id: ask.id, how: "push" as How }
        : { id: revealed(route), how: "replace" as How }
    }, { equals: (a, b) => a.id === b.id && a.how === b.how })
    createEffect(want, ({ id, how }) => {
      setStatus((all) => { if (id === undefined || how === "push") delete all[pane.id]; else all[pane.id] = "finding" })
    })
    /** The node's home, read while there is a provider and a claim table to
     *  read it against. The reading belongs to this memo's run, so a new ask
     *  or a provider leaving drops the one before it. */
    const sought = createMemo(() => {
      const { id, how } = want(), provider = nodeTargets.read()
      return id === undefined || !provider || !ready() ? undefined : { id, how, home: provider.home(id) }
    })
    createEffect(
      () => {
        const it = sought()
        return it === undefined ? undefined : { id: it.id, how: it.how, file: it.home(), claims: fileClaims() }
      },
      (found) => {
        if (found === undefined) return
        const { id, how, file, claims } = found
        if (file === null || file instanceof Error) {
          // A followed link that cannot land leaves the page as it was.
          if (how === "push") { setAsked((all) => { delete all[pane.id] }); return }
          setStatus((all) => { all[pane.id] = file === null ? "missing" : "unavailable" })
          return
        }
        const route = file === undefined || !claims ? undefined : atElement(claims, file, id)
        if (route && fileNamed(route) !== undefined) arrive(pane.id, route, how)
      },
    )
    onCleanup(() => {
      setStatus((all) => { delete all[pane.id] })
      setAsked((all) => { delete all[pane.id] })
    })
  })
  createEffect(watch, () => {})
  /** Select the row in place when this pane already draws it. */
  const visible = (index: number, route: Route): boolean => {
    const pane = panes()[index], id = revealed(route)
    if (!pane || id === undefined || !nodeTargets.read()?.reveal(pane.id, id)) return false
    arrive(pane.id, undefined, "replace")
    return true
  }
  return {
    visible,
    /** Follow a reveal from this pane: in place when the pane draws the row,
     *  otherwise asked while the page stays. False when the route must be
     *  committed as it is. */
    follow(index: number, route: Route): boolean {
      if (visible(index, route)) return true
      const pane = panes()[index], id = revealed(route)
      if (!pane || id === undefined || !nodeTargets.read() || !ready()) return false
      setAsked((all) => { all[pane.id] = { id, at: pane.route() } })
      return true
    },
    status(index: number) { const id = panes()[index]?.id; return id ? status[id] : undefined },
  }
}
