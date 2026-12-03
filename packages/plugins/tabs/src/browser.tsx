/**
 * THE TABS ROW — the set of open tabs, per browser, and the lane the router
 * walks history in for the tab in front.
 *
 * THE ROW activates with navigation and nothing that draws: the set, its
 * stored copy, the lane and the chords are all it holds. What DRAWS is on
 * components, each waiting for what it needs — the strip for the layout's
 * shell and a renderer, the link menu for a renderer, and the dots a tab wears
 * for the chat row.
 *
 * ACQUIRED in this order and released in the reverse: the state's root, the
 * service, the lane (`switchLane(id)` … `switchLane(null)`), following the
 * router and writing the stored set, and the chords. So on release the chords
 * go first, then the store stops following, then the window gets its history
 * back, and only then is the service withdrawn and the root disposed.
 */
import { Effect } from "effect"
import { createRoot, runWithOwner } from "solid-js"

import { chatState } from "olai-plugin-chat/attention"

import { definePlugin, Offers, Slots } from "@olai/plugin-api"
import { overlays, shell, strip } from "olai-plugin-layout/contract"
import { navigation } from "olai-plugin-navigation/contract"
import type {} from "olai-plugin-navigation/slots"
import { rendererSlots } from "olai-plugin-ui-renderer/contract"

import { marksOver } from "./attention.ts"
import { desksOver } from "./desks.ts"
import { chordsOf } from "./chords.ts"
import type { TabsState } from "./contract.ts"
import { name, tabsState } from "./index.ts"
import { LinkMenu } from "./Links.tsx"
import { createTabs } from "./store.ts"
import { Strip } from "./Strip.tsx"

export default definePlugin({
  name,
  needs: [navigation, Offers, Slots],
  apply: Effect.gen(function* () {
    const router = yield* navigation
    const state = yield* Effect.acquireRelease(
      Effect.sync(() => runWithOwner(null, () => createRoot((dispose) => ({ value: createTabs(router), dispose })))),
      ({ dispose }) => Effect.sync(dispose),
    )
    yield* (yield* Offers).own("state", (): TabsState => state.value)
    yield* Effect.acquireRelease(Effect.sync(() => state.value.takeLane()), (release) => Effect.sync(release))
    yield* Effect.acquireRelease(Effect.sync(() => state.value.follow()), (stop) => Effect.sync(stop))
    // THE DOORS A PAGE MAY ASK OF THE SET without naming this row: a new tab,
    // and the tab already showing a page brought forward. Lent after the lane
    // is taken and withdrawn before it is given back.
    yield* Effect.acquireRelease(Effect.sync(() => router.offerTabs(state.value.owner)), release => Effect.sync(release))
    const slots = yield* Slots
    for (const chord of chordsOf(state.value)) yield* slots.register("app.keys", chord)
  }),
})

export const components = {
  /** The strip, in layout's seat in the header. It names `layout.shell` —
   *  never the row, which activates under any layout or none — and tells the
   *  set whether it is drawn on a desktop. */
  strip: definePlugin({
    name: "strip",
    needs: [tabsState, navigation, shell, rendererSlots],
    apply: Effect.gen(function* () {
      const tabs = yield* tabsState
      const router = yield* navigation
      const geometry = yield* shell
      // THE SEAT FIRST. `layout.strip` holds one occupant, and a refused claim
      // must leave nothing behind — telling the set it is drawn takes the lane,
      // which rewrites the history entry, so that waits until the seat is ours.
      yield* (yield* rendererSlots).contribute(strip, () => <Strip tabs={tabs} router={router} />)
      yield* Effect.acquireRelease(Effect.sync(() => tabs.draw(geometry.desktop)), (release) => Effect.sync(release))
    }),
  }),
  /** The dots a tab can wear, over chat's roster (`./attention.ts`): the
   *  needs-you mark and the quieter one for a conversation nobody has read.
   *  Two readings rather than one — the set keeps one mark per tab and ranks
   *  them (`./contract.ts`'s `Dots.rank`). */
  attention: definePlugin({
    name: "attention",
    needs: [tabsState, chatState, navigation],
    apply: Effect.gen(function* () {
      const tabs = yield* tabsState
      const chat = yield* chatState
      const router = yield* navigation
      yield* Effect.acquireRelease(
        // The readings are made in a root of their own and lent outside it: a
        // dot is a write, and a root's body is an owned scope.
        Effect.sync(() => {
          const made = runWithOwner(null, () => createRoot((dispose) => ({
            dispose, readings: marksOver(chat, router.routes, tabs.tabs),
          })))
          const releases = made.readings.map((reading) => tabs.dot(reading))
          return () => {
            // Released in reverse, like every other list of acquisitions here:
            // the second reading's row goes before the first's.
            for (const release of releases.reverse()) release()
            made.dispose()
          }
        }),
        (stop) => Effect.sync(stop),
      )
    }),
  }),
  /** Which tabs to draw before they are shown (`./desks.ts`): those showing a
   *  chat whose agent is awake. Without the chat row nothing is drawn ahead,
   *  and a restored tab is an address until it is pressed. */
  desks: definePlugin({
    name: "desks",
    needs: [tabsState, chatState, navigation],
    apply: Effect.gen(function* () {
      const tabs = yield* tabsState
      const chat = yield* chatState
      const router = yield* navigation
      yield* Effect.acquireRelease(
        Effect.sync(() => {
          const made = runWithOwner(null, () => createRoot((dispose) => ({
            dispose, ids: desksOver(chat, router.routes, tabs.tabs),
          })))
          const release = tabs.warm(made.ids)
          return () => {
            release()
            made.dispose()
          }
        }),
        (stop) => Effect.sync(stop),
      )
    }),
  }),
  /** Open in new tab, on any in-app link (`./Links.tsx`). */
  links: definePlugin({
    name: "links",
    needs: [tabsState, navigation, rendererSlots],
    apply: Effect.gen(function* () {
      const tabs = yield* tabsState
      const router = yield* navigation
      yield* (yield* rendererSlots).contribute(overlays, () => <LinkMenu tabs={tabs} router={router} />)
    }),
  }),
}
