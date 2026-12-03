import { createEffect, createMemo, createRoot, getOwner, mapArray, onCleanup, runWithOwner, until, type Accessor } from "solid-js"
import type { LivePane } from "./routing.tsx"
import { atElement, fileNamed, type Route } from "./routes.ts"
import { nodeTargets } from "./nodes.ts"
import { directory, fileClaims } from "./pages.ts"

export type RevealState = "finding" | "missing" | "unavailable"

/** The node a reveal route asks for, or nothing. */
const revealed = (route: Route): string | undefined =>
  route.kind === "at" && route.reveal && route.address?.kind === "node" ? route.address.id : undefined

/** Whether the vault can be asked what a file is: a home is a file NAME, and
 *  the route it lands at is read out of the claim table. */
const ready = () => !!fileClaims() && directory()?.standing() !== "reading"

/** The route a home lands at — `undefined` where the table cannot name it. */
const landedAt = (id: string, file: string): Route | undefined => {
  const claims = fileClaims()
  if (!claims) return undefined
  const route = atElement(claims, file, id)
  return fileNamed(route) === undefined ? undefined : route
}

/**
 * A PANE'S READING OF A NODE ADDRESS — `/#<id>`, which names a node and no
 * file, so what it MEANS is a question only the outline can answer and only
 * over its wire.
 *
 * It is a DERIVATION of the address, exactly as the claim table's reading of
 * one is (`./pane/state.ts`): the pane went on holding the address and the
 * lane rewrote its route from an effect, so every reader of a pane — the page
 * it draws, its landing, its tab's name — ran once against the unresolved
 * route and once after the write landed (Solid says so: EFFECT_WRITES_OWN_SOURCE,
 * since the effect's own compute read the route it wrote). Derived, the pane
 * moves in the very flush the answer arrives in, and the address bar keeps the
 * permalink that was asked for, which is the string a reload must re-read.
 *
 * The reading belongs to this memo's run, so a pane navigating away or a
 * provider leaving drops the one before it; nothing is retried here, since the
 * provider re-asks on its own wire.
 */
export function createRevealing(parsed: Accessor<Route>) {
  const sought = createMemo(() => {
    const route = parsed(), id = revealed(route), provider = nodeTargets.read()
    return id === undefined || !provider ? undefined : { id, home: provider.home(id) }
  }, { name: "pane.sought" })
  const found = createMemo(() => {
    const it = sought()
    return it === undefined ? undefined : { id: it.id, file: it.home() }
  }, { name: "pane.found" })
  return {
    /** The address's own route until the node's home lands, and the row's from
     *  then on. Read inside the pane's own route memo, which is where the gate
     *  on "the same reading" belongs: `atElement` mints a route per run. */
    reading: (at: Route): Route => {
      const it = found()
      if (it === undefined || typeof it.file !== "string" || !ready()) return at
      return landedAt(it.id, it.file) ?? at
    },
    /** What a pane still showing the reveal route is waiting on, for the face
     *  that draws the wait (`./PageView.tsx`). */
    state: createMemo((): RevealState | undefined => {
      const it = found()
      if (it === undefined) return revealed(parsed()) === undefined ? undefined : "finding"
      if (it.file === null) return "missing"
      if (it.file instanceof Error) return "unavailable"
      return "finding"
    }, { name: "pane.revealState" }),
  }
}

/**
 * THE REVEAL A PRESS ASKS FOR — a followed link whose destination is a node,
 * which the pane keeps its page through and arrives at as a push.
 *
 * The ask is the PRESS's, not the graph's: the reading and the wait live in a
 * root under the lane, and the navigation happens in the continuation of the
 * press that asked for it. A reveal route the pane is left HOLDING — a link
 * followed with no outline mounted, a permalink loaded cold — is not asked for
 * here at all; it is the pane's own reading of its address ({@link createRevealing}).
 *
 * The landing names its pane by ID rather than by position: which pane that is
 * cannot be read where the landing is applied, and the lane turns the identity
 * into a position against the panes as they stand.
 */
export function createReveal(panes: Accessor<readonly LivePane[]>, arrive: (pane: string, route: Route | undefined) => void) {
  const owner = getOwner()
  /** THE ASK IN FLIGHT FOR EACH PANE, as a plain record beside the graph: a
   *  second press in the same pane supersedes the first, and a pane that is
   *  closed takes its unanswered ask with it. */
  const asking = new Map<string, () => void>()
  const spend = (pane: string) => { const stop = asking.get(pane); if (stop) { asking.delete(pane); stop() } }
  const watch = mapArray(panes, pane => { onCleanup(() => spend(pane.id)) })
  // The map is the reason this is watched at all: a pane's ask dies with it.
  createEffect(watch, () => {})
  onCleanup(() => { for (const stop of asking.values()) stop(); asking.clear() })
  /** Select the row in place when this pane already draws it. */
  const visible = (index: number, route: Route): boolean => {
    const pane = panes()[index], id = revealed(route)
    if (!pane || id === undefined || !nodeTargets.read()?.reveal(pane.id, id)) return false
    arrive(pane.id, undefined)
    return true
  }
  return {
    visible,
    /** Follow a reveal from this pane: in place when the pane draws the row,
     *  otherwise asked while the page stays. False when the route must be
     *  committed as it is — with no outline to ask, the reveal address is the
     *  page, and the pane resolves it if one arrives. */
    follow(index: number, route: Route): boolean {
      const pane = panes()[index], id = revealed(route)
      if (!pane || id === undefined) return false
      if (visible(index, route)) return true
      const provider = nodeTargets.read()
      if (!provider || !ready()) return false
      // THE PAGE THE ASK WAS MADE AGAINST, by identity: a pane's route memo
      // answers with the same object while its reading has not moved, so an
      // ask whose pane has gone anywhere at all is spent rather than landed.
      const at = pane.route()
      spend(pane.id)
      runWithOwner(owner, () => createRoot((stop) => {
        asking.set(pane.id, stop)
        const home = provider.home(id)
        void until(() => {
          const file = home()
          // `undefined` is "not answered yet"; `null` and an `Error` are
          // answers, and a followed link that cannot land leaves the page as
          // it was.
          return file === undefined || !ready() ? undefined : { file }
        }).then(({ file }) => {
          if (asking.get(pane.id) !== stop) return
          asking.delete(pane.id)
          stop()
          if (!panes().includes(pane) || pane.route() !== at) return
          const landed = typeof file === "string" ? landedAt(id, file) : undefined
          if (landed) arrive(pane.id, landed)
        }, () => { if (asking.get(pane.id) === stop) { asking.delete(pane.id); stop() } })
      }))
      return true
    },
  }
}
