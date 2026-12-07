/**
 * THE NOW PLUGIN'S BROWSER HALF — the front page, and its door in the sidebar.
 *
 * The page is this plugin's contribution to navigation's front-page seat
 * (`olai-plugin-navigation/contract`'s `frontPage`), and it declares the seat
 * for the agent's part of its line, `now.agent-line`, as its own child: the
 * seat exists exactly while the page does. What is waiting is read off this
 * plugin's own `waiting` cell, in one root owned by this activation, so a page
 * cannot go on drawing a sibling that has left.
 */
import { clientOf, Clocks, definePlugin, Slots, Wired } from "@olai/plugin-api"
import { frontPage } from "olai-plugin-navigation/contract"
import { rendererSlots } from "olai-plugin-ui-renderer/contract"
import type {} from "olai-plugin-sidebar/slots"
import { Effect } from "effect"
import { createRoot, runWithOwner } from "solid-js"

import { NowEntry, NowRail } from "./browser/Entry.tsx"
import { NowPage } from "./browser/Page.tsx"
import { agentLine } from "./index.ts"
import { name, NOTHING_READ, surface } from "./wire.ts"

export { name, surface }

export default definePlugin({
  name,
  needs: [Slots, Wired, Clocks, rendererSlots],
  apply: Effect.gen(function*() {
    const wired = yield* Wired
    const clocks = yield* Clocks
    const owned = yield* Effect.acquireRelease(
      Effect.sync(() => runWithOwner(null, () => createRoot((dispose) => {
        const value = clientOf(surface, wired)?.cells.waiting.use().value
        return { dispose, waiting: () => value?.() ?? NOTHING_READ }
      }))),
      (held) => Effect.sync(held.dispose),
    )
    yield* (yield* rendererSlots).contribute(frontPage, {
      title: "Now",
      Page: () => <NowPage waiting={owned.waiting} today={clocks.today} />,
    }, { children: [agentLine] })
    yield* (yield* Slots).register("sidebar.entry", { place: "top", body: NowEntry, rail: NowRail })
  }),
})
