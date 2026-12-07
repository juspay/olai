/**
 * THE NOW PLUGIN'S BROWSER HALF — the front page, and its door in the sidebar.
 *
 * The page is this plugin's contribution to navigation's front-page seat
 * (`olai-plugin-navigation/contract`'s `frontPage`), and the same page answers
 * Now's own address, `/now[/<word>]` (`./route.ts`). It declares its three
 * seats as its own children, so each exists exactly while the page does: the
 * agent's part of its line, a source's whole list drawn by its owner, and what
 * hangs on Now's sidebar entry (`./index.ts`). What is waiting is read off this
 * plugin's own `now` cell, in one root owned by this activation, so a page
 * cannot go on drawing a sibling that has left.
 */
import { clientOf, Clocks, definePlugin, Offers, Slots, Wired } from "@olai/plugin-api"
import { thumbs } from "olai-plugin-layout/contract"
import { frontPage } from "olai-plugin-navigation/contract"
import { defineSelfDrawnPage } from "olai-plugin-navigation/routes"
import { useRouter } from "olai-plugin-navigation/routing"
import { configurationPanel } from "olai-plugin-plugin-inspector/contract"
import { rendererSlots } from "olai-plugin-ui-renderer/contract"
import type {} from "olai-plugin-sidebar/slots"
import { Effect } from "effect"
import { createEffect, createRoot, runWithOwner } from "solid-js"

import { NowEntry, NowRail, NowThumb } from "./browser/Entry.tsx"
import { NowPage } from "./browser/Page.tsx"
import { holdPanelDoor } from "./browser/panel-door.ts"
import { agentLine, entryMark, nowPart, type NowRunning } from "./index.ts"
import { nowPartRoute, nowRoute } from "./route.ts"
import { name, NOTHING_READ, surface } from "./wire.ts"

export { name, surface }

export default definePlugin({
  name,
  needs: [Slots, Wired, Clocks, Offers, rendererSlots],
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
    const mark = () => slots.read(entryMark)[0]?.value
    const parts = () => slots.read(nowPart).map((one) => one.value)
    /** NOW, DRAWN — the same page at `/` and at `/now[/<word>]`. A part's
     *  filter box writes its filter into that part's own address. */
    const Now = (props: { readonly part?: string; readonly filter: string; readonly narrow?: (filter: string) => void }) => {
      const router = useRouter()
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
        parts={parts}
        arrived={() => props.part}
        filter={() => props.filter}
        narrow={(word, filter) => word === props.part && props.narrow !== undefined ? props.narrow(filter) : router.replace(nowPartRoute(word, filter))}
        pick={(engine) => refusedOf(client()?.procedures.agent.pick({ engine }))}
        refresh={() => refusedOf(client()?.procedures.agent.refresh({}))}
      />
    }
    yield* slots.contribute(frontPage, {
      title: "Now",
      Page: () => <Now filter="" />,
    }, { children: [agentLine, nowPart, entryMark] })
    const registry = yield* Slots
    yield* registry.register("app.route", defineSelfDrawnPage(nowRoute, (props) =>
      <Now {...(props.value.part === undefined ? {} : { part: props.value.part })} filter={props.filter} narrow={props.narrow} />))
    yield* (yield* Offers).own("running", (): NowRunning => ({ opens: (word) => `/now/${word}` }))
    yield* registry.register("sidebar.entry", { place: "top", body: () => <NowEntry mark={mark} />, rail: () => <NowRail mark={mark} /> })
    yield* slots.contribute(thumbs, { order: 20, body: () => <NowThumb mark={mark} /> })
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
