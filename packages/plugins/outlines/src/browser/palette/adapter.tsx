/** Outline palette commands consume outline state; navigation only dispatches
 * their opaque requests. A missing outline retracts both commands and writes. */
import type {} from "olai-plugin-layout/slots"
import { createMemo, createRoot, createEffect, runWithOwner } from "solid-js"
import { Effect, Schema } from "effect"
import { Edit } from "@olai/surface"
import { definePlugin, Slots } from "@olai/plugin-api"
import { rendererSlots } from "olai-plugin-ui-renderer/contract"
import { navigation, paletteAdapters } from "olai-plugin-navigation/contract"
import { browserState } from "../../index.ts"
import { UndoSaid } from "@olai/edit-history/UndoSaid.tsx"
import { opItems } from "./ops.ts"
import { applying } from "../writes.ts"
import { only } from "@olai/web/client/narrow.ts"
import { fileNamed } from "olai-plugin-navigation/routes"
import { fileOf } from "../page.ts"
import { doneHiddenOn, setDoneFor, pageFileOf } from "../settings/done.ts"

export const palette = definePlugin({ name: "palette", needs: [browserState, rendererSlots, navigation], apply: Effect.gen(function*() {
  const nav = yield* navigation
  // The activation's own undo stack and readings, from the service that
  // carries them: an `apply` runs under no component, so it has no context
  // to read them from.
  const { undo, readings } = yield* browserState
  const focused = () => readings.at(nav.panes()[nav.focusIndex()]!.id)?.shows
  const slots = yield* rendererSlots
  yield* Effect.acquireRelease(Effect.sync(() => runWithOwner(null, () => createRoot(dispose => {
    const file = createMemo(() => { const named = fileNamed(nav.route()); if (named !== undefined) return named; const shows = focused(); return shows === undefined ? undefined : fileOf(shows) })
    createEffect(() => file(), () => { undo.clear() }, { defer: true })
    return dispose
  }))), dispose => Effect.sync(dispose))
  yield* slots.contribute(paletteAdapters, {
    available: () => nav.focused()?.pending !== true,
    items: () => {
      const shows = focused()
      const zoomed = shows === undefined ? undefined : only(shows, "node")?.zoomed
      const node = zoomed?.kind === "node" ? zoomed : undefined
      return opItems(nav.routes, node, node?.under).map((item) => ({ ...item, section: "Commands" }))
    },
    accepts: request => Schema.is(Edit)(request) && !["doc", "docNew", "capture"].includes(request.verb),
    write: request => applying(Schema.decodeUnknownSync(Edit)(request), undo.record),
    key: action => {
      if (action === "undo") undo.undo()
      else if (action === "redo") undo.redo()
      else if (action === "done") { const file = pageFileOf(focused()); if (file !== undefined) setDoneFor(file, doneHiddenOn(file) ? "shown" : "hidden") }
    },
  })
}) })
export const messages = definePlugin({ name: "messages", needs: [browserState, Slots, navigation], apply: Effect.gen(function*() {
  const { undo } = yield* browserState
  const nav = yield* navigation
  yield* (yield* Slots).register("app.banner", () => <UndoSaid said={nav.focused()?.history === undo ? undo.said() : null} />)
}) })
