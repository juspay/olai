/**
 * THE NOW PLUGIN'S BROWSER HALF — the front page, and its door in the sidebar.
 *
 * The page is this plugin's contribution to navigation's front-page seat
 * (`olai-plugin-navigation/contract`'s `frontPage`), and the same page answers
 * Now's own address, `/now[/<word>]` (`./route.ts`). It declares its seats as
 * its own children, so each exists exactly while the page does: the agent's
 * part of its line, the chat that updates the page, a source's whole list drawn
 * by its owner, what hangs on a Needs-you line, what is in motion, what quietly
 * waits, and what hangs on Now's entry (`./index.ts`). What is waiting is read
 * off this plugin's own `now` cell, in one root owned by this activation, so a
 * page cannot go on drawing a sibling that has left.
 */
import type { OpFailure } from "@olai/format"
import { clientOf, Clocks, definePlugin, Offers, Slots, Wired } from "@olai/plugin-api"
import { randomUuid } from "@olai/web/client/uuid.ts"
import { nextConnection, throughDoor as throughConnection } from "@olai/web/client/again.ts"
import { connection } from "@olai/web/client/wire.ts"
import { rooms } from "olai-plugin-layout/contract"
import { frontPage } from "olai-plugin-navigation/contract"
import { defineSelfDrawnPage } from "olai-plugin-navigation/routes"
import { useRouter } from "olai-plugin-navigation/routing"
import { configurationPanel } from "olai-plugin-plugin-inspector/contract"
import { rendererSlots } from "olai-plugin-ui-renderer/contract"
import type {} from "olai-plugin-sidebar/slots"
import { Effect, Result } from "effect"
import { createEffect, createRoot, runWithOwner } from "solid-js"

import { NowPage } from "./browser/Page.tsx"
import { holdPanelDoor } from "./browser/panel-door.ts"
import { agentLine, entryMark, nowChat, nowCounts, nowLineAct, nowMotion, nowPart, type NowRunning } from "./index.ts"
import { nowPartRoute, nowRoute } from "./route.ts"
import { name, NOTHING_READ, surface } from "./wire.ts"

export { name, surface }

function NowGlyph() {
  return <svg viewBox="0 0 16 16" class="size-5" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
    <circle cx="8" cy="8" r="5.75" />
    <path d="M8 4.75V8l2.25 1.5" />
  </svg>
}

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
    /** THE WAITS FOR A NEXT CONNECTION, owned by this activation like the
     *  root above: switching Now off disposes every one, so a call cut for a
     *  page that has gone is never made again. */
    const waits = yield* Effect.acquireRelease(
      Effect.sync(() => new Set<() => void>()),
      (all) => Effect.sync(() => {
        for (const dispose of all) dispose()
        all.clear()
      }),
    )
    /** EVERY CALL THIS PAGE MAKES GOES THROUGH THE CLIENT'S ONE DOOR
     *  (`@olai/web/client/run.ts`), and a call cut with its connection is made
     *  again, the same call, once the next connection stands
     *  (`@olai/web/client/again.ts`, the rule this page shares with the edit
     *  door). The waits are this activation's. A pick or a refresh carries
     *  the press it is (`./wire.ts`), and the page saying it is open twice
     *  says it once. `undefined` while this plugin is not on the tab's wire. */
    const throughDoor = <A,>(make: () => Effect.Effect<A, unknown> | undefined): Promise<Result.Result<A, OpFailure> | undefined> =>
      throughConnection(connection, (epoch) => nextConnection(connection, epoch, waits), make)
    /** One press's answer: the server's refusal, else the door's own sentence
     *  for a failure, never a raw error's name. The press id is minted here,
     *  once, and every time the call is made it carries the same one. */
    const pressed = (make: (press: string) => Effect.Effect<{ readonly refused: string | null }, unknown> | undefined): Promise<string | null> => {
      const press = randomUuid()
      return throughDoor(() => make(press)).then((outcome) =>
        outcome === undefined ? "Now is not on this tab's wire." : Result.isSuccess(outcome) ? outcome.success.refused : outcome.failure.reason)
    }
    const mark = () => slots.read(entryMark)[0]?.value
    const parts = () => slots.read(nowPart).map((one) => one.value)
    const acts = () => slots.read(nowLineAct).map((one) => one.value)
    const motion = () => slots.read(nowMotion)[0]?.value
    const counts = () => slots.read(nowCounts).map((one) => one.value)
    /** NOW, DRAWN — the same page at `/` and at `/now[/<word>]`. A part's
     *  filter box writes its filter into that part's own address. */
    const Now = (props: { readonly part?: string; readonly filter: string; readonly narrow?: (filter: string) => void }) => {
      const router = useRouter()
      // A PAGE SAYING IT IS OPEN, and on which day: the timer counts a day
      // with no page opened as a pause, and the sources read for this day.
      createEffect(clocks.today, (today) => { void throughDoor(() => client()?.procedures.page.opened({ day: today })) })
      return <NowPage
        now={owned.now}
        today={clocks.today}
        seat={() => slots.read(agentLine)[0]?.value}
        chat={() => slots.read(nowChat)[0]?.value}
        parts={parts}
        acts={acts}
        motion={motion}
        counts={counts}
        arrived={() => props.part}
        filter={() => props.filter}
        narrow={(word, filter) => word === props.part && props.narrow !== undefined ? props.narrow(filter) : router.replace(nowPartRoute(word, filter))}
        pick={(engine) => pressed((press) => client()?.procedures.agent.pick({ engine, press }))}
        refresh={() => pressed((press) => client()?.procedures.agent.refresh({ press }))}
      />
    }
    yield* slots.contribute(frontPage, {
      title: "Now",
      Page: () => <Now filter="" />,
    }, { children: [agentLine, nowChat, nowPart, nowLineAct, entryMark, nowMotion, nowCounts] })
    const registry = yield* Slots
    yield* registry.register("app.route", defineSelfDrawnPage(nowRoute, (props) =>
      <Now {...(props.value.part === undefined ? {} : { part: props.value.part })} filter={props.filter} narrow={props.narrow} />))
    yield* registry.register("app.palette", {
      id: "nav-now",
      label: "Go to Now",
      hint: "The front page",
      search: "go to now front page home",
      href: "/",
    })
    yield* (yield* Offers).own("running", (): NowRunning => ({}))
    yield* slots.contribute(rooms, {
      id: "now",
      order: 10,
      label: "Now",
      home: "/",
      holds: (href) => href === "/" || href === "/now" || href.startsWith("/now/") || href.startsWith("/now?"),
      Glyph: NowGlyph,
      count: () => mark()?.count() ?? 0,
      said: () => mark()?.said(),
      data: () => mark()?.data() ?? {},
    })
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
