/**
 * Layout occupies the renderer's root. Geometry observers are resources of that
 * entry's integration, so removing either the entry or renderer drains them.
 * They start before the face is published and reread storage on reactivation;
 * no resize or cross-tab listener is left in the permanent browser entry point.
 *
 * The frame consumes navigation and content contributions. Each content
 * provider owns its own models and editor state.
 */
import { slotContracts as navigationSlots } from "olai-plugin-navigation/slots"
import { slotContracts } from "./slots.ts"
import { definePlugin,Faces,Offers,Slots } from "@olai/plugin-api"
import { holdFaces } from "./faces.ts"
import { holdRouting } from "./routing.ts"
import { Fault } from "./Fault.tsx"
import { publishLayoutCss } from "olai-plugin-layout/layout/css.ts"
import { trackVisibleViewport } from "olai-plugin-layout/viewport.ts"
import { Effect } from "effect"
import { content,navigation,paletteAdapters } from "olai-plugin-navigation/contract"
import { rendererSlots,root } from "olai-plugin-ui-renderer/contract"
import { createEffect,createRoot,createSignal,Errored,runWithOwner,Show } from "solid-js"
import Frame from "./Frame.tsx"
import { contentStatus,name,overlays,rooms,type Shell,thumbs,tools } from "./index.ts"
import { trackDesktop } from "./layout/media-owner.ts"
import { trackThumb, trackTyping } from "./layout/thumb-owner.ts"
import {
  createLayoutState, holdLayoutState, desktop, thumb, withoutThumbsClaim, roomMemory,
} from "./layout/live.ts"
import { followRooms, paneHrefs } from "./rooms-owner.ts"
import { besideOf, frontOf, hrefOf, stepped } from "./rooms.ts"
import { workspaceFor } from "olai-plugin-navigation/workspace"

export default definePlugin({
  name,
  needs: [rendererSlots, Offers, navigation, Faces, Slots],
  apply: Effect.gen(function*() {
    yield* Effect.acquireRelease(Effect.sync(() => holdLayoutState(createLayoutState())), stop => Effect.sync(stop))
    // WHAT OTHER PLUGINS HUNG, held for this activation — `./faces.ts` on why
    // the shell holds it rather than threading it through every seat.
    yield* holdFaces(yield* Faces)
    const slots = yield* rendererSlots
    const registry = yield* Slots
    const router = yield* navigation
    const revealList = (): void => {
      const all = slots.read(rooms).map((one) => one.value)
      const panes = paneHrefs(router)
      if (desktop() && besideOf(frontOf(all, panes), panes) !== undefined) return
      const room = all.find((one) => one.holds === undefined)
      if (room === undefined || room.List === undefined) return
      const target = router.routes.destinationIn(room.home)
      if (target !== null) router.open(workspaceFor(target))
    }
    const stepRoom = (delta: 1 | -1): void => {
      const all = slots.read(rooms).map((one) => one.value)
      const front = frontOf(all, paneHrefs(router))
      const next = stepped(all, front, delta)
      if (next === undefined) return
      const live = (href: string): boolean => router.routes.routeIn(href) !== null
      const target = router.routes.destinationIn(hrefOf(next, front, roomMemory(), live))
      if (target !== null) router.open(workspaceFor(target))
    }
    yield* registry.register("app.keys", {
      key: ".", shift: true, whileEditing: true, said: "Next of Now, Files and Chats", press: () => stepRoom(1),
    })
    yield* registry.register("app.keys", {
      key: ",", shift: true, whileEditing: true, said: "Previous of Now, Files and Chats", press: () => stepRoom(-1),
    })
    // The app's URL grammar, for the label a pane wears (`./routing.ts`).
    yield* Effect.acquireRelease(Effect.sync(() => holdRouting(router.routes)), stop => Effect.sync(stop))
    // Offers publishes in the outer plugin activation. Location activations
    // run in their own Cordis host; publishing there would make the bar
    // invisible to the plugins that consume it. This provider needs the
    // renderer, so either row leaving revokes the service.
    yield* (yield* Offers).own("bar", () => bar)
    // THE SHELL'S GEOMETRY, offered rather than left in module signals six
    // other rows read across the wall (`./index.ts`'s `Shell`,
    // `./layout/live.ts`). The readings are installed by the root
    // contribution's `activate` below, on this same activation.
    yield* (yield* Offers).own("shell", (): Shell => ({
      desktop, revealList, withoutThumbs: withoutThumbsClaim, thumb,
    }))
    // THE SHELL'S FAULT IS LATCHED, and the latch is the point.
    //
    // `Errored` HEALS: when the computation that threw runs again and
    // succeeds, Solid 2 swaps the fallback back out for the content (what
    // 1.x needed `resetErrorBoundaries` for). For a page's own data that is
    // right. For THIS boundary it is not: a bug in the render is not a
    // transient, the subtree it threw in has no state left worth resuming,
    // and the two ways out this card offers are a reload and a different
    // page — never a retry in place (`./Fault.tsx`, and the same ruling
    // `@kolu/surface-app`'s own boundary makes by offering no `reset`).
    // Unlatched, a fault thrown while the bar wrote its attributes was
    // replaced by the shell again the moment anything in that binding moved,
    // leaving a reader with a half-written page and a card they never saw.
    //
    // The verdict is written from the fallback's own EFFECT — the fallback
    // body is a render scope, and the record belongs where the fault is
    // MET rather than where it is drawn — and it is this ACTIVATION's: a
    // withdrawn layout takes it with it, and the row that comes back starts
    // with no fault.
    const [faulted, setFaulted] = createSignal<string>()
    yield* slots.contribute(root, () => <Show when={faulted()} fallback={
      <Errored fallback={(error) => {
        createEffect(error, (fault) => {
          console.error(fault)
          setFaulted(String(fault))
        })
        return <Fault text={String(error())} />
      }}><Frame slots={slots} router={router} /></Errored>
    }>{(text) => <Fault text={text()} />}</Show>, {
      children: [tools, contentStatus, overlays, thumbs, rooms, content, paletteAdapters, ...Object.values(slotContracts), ...Object.values(navigationSlots)],
      activate: Effect.gen(function*() {
        for (const start of [trackVisibleViewport, trackDesktop, trackThumb, trackTyping]) {
          yield* Effect.acquireRelease(Effect.sync(start), (stop) => Effect.sync(stop))
        }
        yield* Effect.acquireRelease(Effect.sync(() => runWithOwner(null, () => createRoot((dispose) => {
          publishLayoutCss(() => slots.read(rooms).length > 0 || slots.read(thumbs).length > 0)
          followRooms(() => slots.read(rooms).map((one) => one.value), router)
          return dispose
        }))), (dispose) => Effect.sync(dispose))
      }),
    })
  }),
})

import { bar } from "./bar.tsx"

import { calledApp,followName,startedAt } from "./named.ts"
import { runAsync } from "@olai/web/client/run.ts"
import { connectionReadout,olai } from "@olai/web/client/wire.ts"
export const components = {
  deployment: definePlugin({name: "deployment", needs: [Offers, navigation], apply: Effect.gen(function*() {
    const router = yield* navigation
    yield* Effect.acquireRelease(Effect.sync(() => followName({
      readout: connectionReadout, ask: () => runAsync(olai.procedures.app.get()),
    })), stop => Effect.sync(stop))
    const pageTitle = () => router.focused()?.title ?? router.routes.label(router.route())
    yield* (yield* Offers).own("deployment", () => ({called: calledApp, started: startedAt, pageTitle}))
  })}),
}
