/**
 * WHICH PANE DRAWS EACH CHAT, kept for the page and told to each reader only
 * when its own answer moves (juspay/olai#766).
 *
 * Every row that might draw a conversation asks whether a pane already does
 * (`./ChatBeside.tsx`'s `useBeside`). Asked of the panes directly, each row
 * read every pane's route, so opening a pane — any pane, for anything —
 * woke every such row of a long outline. Here the rule is worked out for every
 * key at once (`./beside.ts`'s `drawnByKey`) into one store per router, keyed
 * by chat key, and an entry is written only when its pane changed: a reader
 * of one key wakes when that key's pane does.
 *
 * ONE STORE PER ROUTER, because "which pane" is a question about one layout:
 * each tab is a lane with panes of its own, and a row is drawn in one of them.
 * A lane's store is made the first time a row in it asks, and let go when the
 * lane leaves the list of lanes; the navigation's own router (what a page
 * drawn outside every lane asks) lives as long as this does. Everything is
 * under the root made here, which the chat row's activation disposes.
 */
import { type Accessor, createEffect, createProjection, createRoot, getOwner, runWithOwner } from "solid-js"
import type { Router } from "olai-plugin-navigation/routing"

import { drawnByKey } from "./beside.ts"

/** The leftmost pane drawing each chat, by its item's key. */
export type Drawn = Readonly<Record<string, number>>

/** What this reads of the page's router: its own panes, and its lanes. */
export type Laned = Router & { readonly lanes: Accessor<ReadonlyArray<Router>> }

export interface DrawnChats {
  /** The store for the layout `router` draws. */
  readonly of: (router: Router) => Drawn
  readonly dispose: () => void
}

export const drawnChats = (nav: Laned): DrawnChats =>
  runWithOwner(null, () => createRoot((dispose) => {
    const owner = getOwner()
    const kept = new Map<Router, { readonly drawn: Drawn; readonly dispose: () => void }>()
    const make = (router: Router) => runWithOwner(owner, () => createRoot((release) => {
      const drawn = createProjection<Record<string, number>>((draft) => {
        const now = drawnByKey(router.panes().map((pane) => pane.route()))
        for (const key of Object.keys(draft)) if (!now.has(key)) delete draft[key]
        for (const [key, at] of now) if (draft[key] !== at) draft[key] = at
      }, {})
      return { drawn, dispose: release }
    }))
    // A LANE THAT LEFT takes its store with it.
    createEffect(() => nav.lanes(), (lanes) => {
      for (const [router, one] of kept) {
        if (router === nav || lanes.includes(router)) continue
        one.dispose()
        kept.delete(router)
      }
    })
    const of = (router: Router): Drawn => {
      let found = kept.get(router)
      if (found === undefined) {
        found = make(router)
        kept.set(router, found)
      }
      return found.drawn
    }
    return { of, dispose }
  }))
