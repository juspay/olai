/**
 * THE NOW PLUGIN'S BROWSER HALF — the front page, and its door in the sidebar.
 *
 * The page is this plugin's contribution to navigation's front-page seat
 * (`olai-plugin-navigation/contract`'s `frontPage`), and the same page answers
 * Now's own address, `/now[/<word>]` (`./route.ts`). It declares its four
 * seats as its own children, so each exists exactly while the page does: the
 * agent's part of its line, the chat that updates the page, a source's whole list
 * drawn by its owner, and what hangs on Now's sidebar entry (`./index.ts`).
 * What is waiting is read off this
 * plugin's own `now` cell, in one root owned by this activation, so a page
 * cannot go on drawing a sibling that has left.
 */
import type { OpFailure } from "@olai/format"
import { clientOf, Clocks, definePlugin, Offers, Slots, Wired } from "@olai/plugin-api"
import { cutWithConnection, runAsync } from "@olai/web/client/run.ts"
import { randomUuid } from "@olai/web/client/uuid.ts"
import { connectionEpoch, connectionReachable } from "@olai/web/client/wire.ts"
import { thumbs } from "olai-plugin-layout/contract"
import { frontPage } from "olai-plugin-navigation/contract"
import { defineSelfDrawnPage } from "olai-plugin-navigation/routes"
import { useRouter } from "olai-plugin-navigation/routing"
import { configurationPanel } from "olai-plugin-plugin-inspector/contract"
import { rendererSlots } from "olai-plugin-ui-renderer/contract"
import type {} from "olai-plugin-sidebar/slots"
import { Effect, Result } from "effect"
import { createEffect, createRoot, runWithOwner, untrack } from "solid-js"

import { NowEntry, NowRail, NowThumb } from "./browser/Entry.tsx"
import { NowPage } from "./browser/Page.tsx"
import { holdPanelDoor } from "./browser/panel-door.ts"
import { agentLine, entryMark, nowChat, nowPart, type NowRunning } from "./index.ts"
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
    /** Settles once a connection newer than `epoch` stands and a question can
     *  reach the server; never, if this activation ends first. */
    const nextConnection = (epoch: number): Promise<void> => {
      const { promise, resolve } = Promise.withResolvers<void>()
      runWithOwner(null, () => createRoot((dispose) => {
        waits.add(dispose)
        createEffect(() => connectionEpoch() !== epoch && connectionReachable(), (ready) => {
          if (!ready) return
          waits.delete(dispose)
          queueMicrotask(dispose)
          resolve()
        })
      }))
      return promise
    }
    /** EVERY CALL THIS PAGE MAKES GOES THROUGH THE CLIENT'S ONE DOOR
     *  (`@olai/web/client/run.ts`). A call cut with its connection
     *  (`cutWithConnection`: a redial, or the socket closing under it) is made
     *  again, the same call, once the next connection stands: the wire's
     *  clock, not a timer. Every other failure is said in the door's words. A
     *  call made again must say it is the same one: a pick or a refresh carries
     *  the press it is (`./wire.ts`), and the page saying it is open twice says
     *  it once. `undefined` while this plugin is not on the tab's wire. */
    const throughDoor = <A,>(make: () => Effect.Effect<A, unknown> | undefined): Promise<Result.Result<A, OpFailure> | undefined> => {
      const work = make()
      if (work === undefined) return Promise.resolve(undefined)
      // The connection the call goes out on, read without subscribing: a call
      // is made from an effect's callback as often as from a press.
      const epoch = untrack(connectionEpoch)
      return runAsync(work).then((outcome) =>
        Result.isFailure(outcome) && cutWithConnection(outcome.failure)
          ? nextConnection(epoch).then(() => throughDoor(make))
          : outcome)
    }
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
    }, { children: [agentLine, nowChat, nowPart, entryMark] })
    const registry = yield* Slots
    yield* registry.register("app.route", defineSelfDrawnPage(nowRoute, (props) =>
      <Now {...(props.value.part === undefined ? {} : { part: props.value.part })} filter={props.filter} narrow={props.narrow} />))
    yield* (yield* Offers).own("running", (): NowRunning => ({}))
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
