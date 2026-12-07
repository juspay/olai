/**
 * THE NOW PLUGIN'S BROWSER HALF — the front page, and its door in the sidebar.
 *
 * The page is this plugin's contribution to navigation's front-page seat
 * (`olai-plugin-navigation/contract`'s `frontPage`), and it declares the seat
 * for the agent's part of its line, `now.agent-line`, as its own child: the
 * seat exists exactly while the page does. What is waiting is read off this
 * plugin's own `now` cell, in one root owned by this activation, so a page
 * cannot go on drawing a sibling that has left.
 */
import { clientOf, Clocks, definePlugin, Slots, Wired } from "@olai/plugin-api"
import { frontPage } from "olai-plugin-navigation/contract"
import { configurationPanel } from "olai-plugin-plugin-inspector/contract"
import { rendererSlots } from "olai-plugin-ui-renderer/contract"
import type {} from "olai-plugin-sidebar/slots"
import { Effect } from "effect"
import { createEffect, createRoot, runWithOwner } from "solid-js"

import { NowEntry, NowRail } from "./browser/Entry.tsx"
import { NowPage } from "./browser/Page.tsx"
import { holdPanelDoor } from "./browser/panel-door.ts"
import { agentLine } from "./index.ts"
import { name, NOTHING_READ, surface } from "./wire.ts"

export { name, surface }

export default definePlugin({
  name,
  needs: [Slots, Wired, Clocks, rendererSlots],
  apply: Effect.gen(function*() {
    const wired = yield* Wired
    const clocks = yield* Clocks
    const slots = yield* rendererSlots
    const client = () => clientOf(surface, wired)
    const owned = yield* Effect.acquireRelease(
      Effect.sync(() => runWithOwner(null, () => createRoot((dispose) => {
        const value = client()?.cells.now.use().value
        return { dispose, now: () => value?.() ?? NOTHING_READ }
      }))),
      (held) => Effect.sync(held.dispose),
    )
    const refusedOf = (work: Effect.Effect<{ readonly refused: string | null }, unknown> | undefined): Promise<string | null> =>
      work === undefined ? Promise.resolve("Now is not on this tab's wire.") : Effect.runPromise(Effect.map(work, (answer) => answer.refused))
    yield* slots.contribute(frontPage, {
      title: "Now",
      Page: () => {
        // A PAGE SAYING IT IS OPEN, and on which day: the timer counts a day
        // with no page opened as a pause, and the sources read for this day.
        createEffect(clocks.today, (today) => {
          const opened = client()?.procedures.page.opened({ day: today })
          if (opened !== undefined) void Effect.runPromise(opened).catch(() => undefined)
        })
        return <NowPage
          now={owned.now}
          today={clocks.today}
          seat={() => slots.read(agentLine)[0]?.value}
          pick={(engine) => refusedOf(client()?.procedures.agent.pick({ engine }))}
          refresh={() => refusedOf(client()?.procedures.agent.refresh({}))}
        />
      },
    }, { children: [agentLine] })
    yield* (yield* Slots).register("sidebar.entry", { place: "top", body: NowEntry, rail: NowRail })
  }),
})

export const components = {
  /** THE PLUGINS PANEL'S DOOR, declared: a component of its own so the page
   *  stands with no inspector mounted, and its presses are words then. */
  panel: definePlugin({ name: "panel", needs: [configurationPanel], apply: Effect.gen(function*() {
    const panel = yield* configurationPanel
    yield* Effect.acquireRelease(Effect.sync(() => holdPanelDoor(panel)), (stop) => Effect.sync(stop))
  }) }),
}
