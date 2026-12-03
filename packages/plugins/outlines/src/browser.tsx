import { linkPreviews } from "olai-plugin-navigation/contract"
import { OutlineLinkPreview } from "./browser/LinkPreview.tsx"
import { createDoneReveals, holdDoneReveals } from "./browser/settings/done.ts"
import { createFocusState, holdFocusState } from "./browser/focus.ts"
import { createRowElements, rowElements } from "./browser/row-elements.ts"
import { Landings } from "@olai/plugin-api"
import { holdLandings } from "./browser/landings.ts"
/** Outlines owns editor history, selection/drag registers, page readings and
 * browser preferences. These resources live in the provider activation, before
 * and independently of any layout. Content and settings are separate consumers. */
import type {} from "olai-plugin-chat/slots"
import { fileOf, story } from "./browser/replyFace.tsx"

import { fileKindKey } from "@olai/plugin-api/file-kinds"
import { fileKinds } from "olai-plugin-files/contract"
import { pages } from "olai-plugin-navigation/contract"
import { KindGlyph } from "./glyph.tsx"
import { TESTID as KIND_IDS } from "./testids.ts"
import { holdServed } from "./browser/vault.ts"
import { Edits, Wired, Slots, editApply } from "@olai/plugin-api"
import { holdClient, type Client } from "./client.ts"
import { dispatch } from "./surface.ts"
import { holdEdits, writeEdit } from "./browser/writes.ts"
import { slotContracts } from "./slots.ts"
import { fileKind } from "@olai/format"
import {Clocks} from "@olai/plugin-api"
import { definePlugin, Faces, Offers } from "@olai/plugin-api"
import { holdFaces } from "./browser/faces.ts"
import { holdLocations } from "./browser/locations.ts"
import { holdRouting } from "./browser/routing.ts"
import { holdClocks } from "./browser/clock.ts"
import { holdGestures } from "./browser/gestures.ts"
import { readings } from "olai-plugin-search/reading"
import { holdReading } from "./browser/search.ts"
import { pinnedShelf } from "olai-plugin-pins/contract"
import { holdPins } from "./browser/pins.ts"
import { shell as appShell } from "olai-plugin-layout/contract"
import { holdShell } from "./browser/shell.ts"
import { Effect } from "effect"
import { createRoot, runWithOwner } from "solid-js"
import { rendererSlots } from "olai-plugin-ui-renderer/contract"
import { navigation, content, gestures } from "olai-plugin-navigation/contract"
import {fileAccess} from "olai-plugin-vault/contract"
import { fileTypes, fileState } from "olai-plugin-files/contract"
import { holdFileControls } from "./browser/files.tsx"
import { NewOutline, outlineMaking } from "./browser/outline/NewOutline.tsx"
import { sections } from "olai-plugin-preferences/contract"
import { referrerMemory } from "olai-plugin-markdown/contract"
import { backlinksMemory } from "./browser/backlinks/memory.ts"
import { name, browserState, datedRows, pageView, titles, propertyRoutes, type OutlinesBrowser } from "./index.ts"
import type { References } from "./contracts/references.ts"
import { openOverlaySocket, overlayRoot } from "./browser/overlay.ts"
import { createDeclared, declaringFailure, createDeclarations, holdDeclarations } from "./browser/declared.ts"
import { clearNode, focusedNode, revealNode } from "./browser/focus.ts"
import { nodeHome } from "./browser/home.ts"
import { createUndo, holdUndo } from "./browser/edit/undoing.ts"
import { createReadings, holdReadings } from "./browser/reading.tsx"
import { createAir, holdAir } from "./browser/drag/air.ts"
import { createFields, holdFields } from "./browser/drag/fields.ts"

import { followDensity } from "./browser/settings/density.ts"
import { followDonePrefs } from "./browser/settings/done.ts"
import { followFolds } from "./browser/fold/memory.ts"
import { createRefiling } from "./browser/fold/refiling.ts"
import { NodeTitle } from "./browser/NodeTitle.tsx"
import { atFile } from "olai-plugin-navigation/routes"
import { DatedRow } from "./browser/DatedRow.tsx"
import { OutlinePageView } from "./browser/PageView.tsx"

import { clearEditorMemory } from "./browser/edit/memory.ts"
import { PreferenceRows } from "./browser/PreferenceRows.tsx"
import { runAsync } from "@olai/web/client/run.ts"
import { connectionReadout } from "@olai/web/client/wire.ts"
import { client } from "./client.ts"
import { reachable } from "@olai/web/client/connection/reaching.ts"

/**
 * WHAT THIS ROW OWNS IN A TAB, built once and OFFERED — not announced.
 *
 * `browser-state` used to be `Offers.own("browser-state", () => ({}))`: a
 * service carrying nothing at all, while every value it is named after went
 * into a module variable beside it. Cordis saw the announcement and none of the
 * consumers, which is the audit's §2 in one line.
 *
 * The values are on the service now — the sibling client, the undo stack, the
 * page readings, the two drag registers, this row's own naming of a node and
 * the overlay socket — so a consumer that named `outlines.browser-state` is
 * handed the state rather than a permission to go and find it.
 *
 * THE PRIVATE HOLDERS STAY, and they are the same activation's. A face three
 * levels inside a row cannot be handed an `apply`'s value, and each of those
 * holders installs exactly what is offered here and clears it by identity when
 * this scope closes — which is what makes them helpers rather than a second
 * ownership. What they are NOT is a door: none of them is exported through this
 * package's contracts, so no other package can reach one, and
 * `@olai/bundle`'s fence holds that.
 *
 * `outlines.references` is offered BESIDE it rather than folded into it,
 * because its consumer is a different package with a different lifetime: the
 * chat panel wants the naming of a node and must not be taken away when this
 * row stops (`./contracts/references.ts`).
 */
export default definePlugin({ name, needs: [Landings, Wired, Offers, Edits, Slots], apply: Effect.gen(function*() {
    const landingTable = yield* Landings
    yield* Effect.acquireRelease(Effect.sync(() => holdLandings(landingTable)), stop => Effect.sync(stop))
  const ownWire = yield* Wired
  yield* Effect.acquireRelease(Effect.sync(() => holdClient(() => ownWire.client() as Client)), stop => Effect.sync(stop))
  // WHICH VERBS THIS ROW WRITES, on the app's own table — declared through
  // `Edits` rather than pushed into a module-scope map in a general package
  // (`@olai/plugin-api`'s `Edits` carries the whole of why). The hold
  // beside it is how this row's faces spend the same table (`./browser/writes.ts`).
  const edits = yield* Edits
  yield* edits.register(dispatch["edit.apply"], edit => editApply(ownWire.client() as Client, edit))
  yield* Effect.acquireRelease(Effect.sync(() => holdEdits(edits)), stop => Effect.sync(stop))

  for (const start of [followDensity, followDonePrefs, followFolds]) {
    yield* Effect.acquireRelease(Effect.sync(start), stop => Effect.sync(stop))
  }
  // Made in a detached root, held outside it: a hold is a write, and a root's
  // body is an owned scope.
  const state = yield* Effect.acquireRelease(Effect.sync(() => {
    const made = runWithOwner(null, () => createRoot(dispose => {
      const owned = {
        dispose,
        undo: createUndo(edit => runAsync(writeEdit(edit))),
        readings: createReadings(),
        fields: createFields(),
        air: createAir(),
        doneReveals: createDoneReveals(),
        declarations: createDeclarations(),
        focusState: createFocusState(),
        rowElements: createRowElements(),
      }
      createRefiling({ ask: request => runAsync(client().procedures.nodes.homes(request)),
        reachable: () => reachable(connectionReadout()) })
      return owned
    }))
    const references: References = { reveal: revealNode, home: nodeHome, focused: focusedNode, declare: createDeclared, failure: declaringFailure }
    const stops = [holdDoneReveals(made.doneReveals), holdDeclarations(made.declarations), holdFocusState(made.focusState), rowElements.hold(made.rowElements), holdUndo(made.undo), holdReadings(made.readings), holdFields(made.fields), holdAir(made.air), openOverlaySocket()]
    return {
      value: { client, undo: made.undo, readings: made.readings, fields: made.fields, air: made.air, references, overlay: overlayRoot } satisfies OutlinesBrowser,
      dispose: () => { for (const stop of stops) stop(); made.dispose(); clearEditorMemory(); clearNode() },
    }
  }), state => Effect.sync(state.dispose))
  const offers = yield* Offers
  yield* offers.own("browser-state", () => state.value)
  yield* offers.own("references", () => state.value.references)
  yield* (yield* Slots).register("tool.reply", { fileOf, story })
}) })

import { documentProperties } from "./browser/document-properties.tsx"
import { palette, messages } from "./browser/palette/adapter.tsx"
export const components = {
  glyph: definePlugin({ name: "glyph", needs: [rendererSlots], apply: Effect.gen(function*() {
    const by = { holds: "nodes" } as const
    yield* (yield* rendererSlots).contribute(fileKinds, { by, glyph: KindGlyph, noun: "outline", article: "an", testid: KIND_IDS.outlineLink }, { key: fileKindKey(by) })
  }) }),
  palette, messages, "document-properties": documentProperties,
  /** The shell's geometry, DECLARED — a component of its own because content
   *  runs under another layout entirely (`olai-plugin-test-layout`), so a row
   *  that waited for this one could not (`./browser/shell.ts`). */
  shell: definePlugin({ name: "shell", needs: [appShell], apply: Effect.gen(function*() {
    const geometry = yield* appShell
    yield* Effect.acquireRelease(Effect.sync(() => holdShell(geometry)), stop => Effect.sync(stop))
  }) }),
  content: definePlugin({ name: "content", needs: [browserState, rendererSlots, navigation, fileAccess, Clocks, Faces, gestures], apply: Effect.gen(function*() {
    // The row doors, row verbs and kind dressings other plugins hang — held for
    // this activation, which is the one that draws every page they appear on
    // (`./browser/faces.ts`).
    yield* holdFaces(yield* Faces)
    // The app's URL grammar, for the routes this page prints and parses
    // (`./browser/routing.ts`).
    const served = yield* fileAccess
    yield* Effect.acquireRelease(Effect.sync(() => holdServed(served)), stop => Effect.sync(stop))
    const router = yield* navigation
    yield* Effect.acquireRelease(Effect.sync(() => holdRouting(router.routes)), stop => Effect.sync(stop))
    // ...and the clock a date badge is drawn against (`./browser/clock.ts`).
    const clock = yield* Clocks
    yield* Effect.acquireRelease(Effect.sync(() => holdClocks(clock)), stop => Effect.sync(stop))
    // ...and the arbiter that eats the ghost click a long press leaves behind
    // (`./browser/gestures.ts`).
    const touch = yield* gestures
    yield* Effect.acquireRelease(Effect.sync(() => holdGestures(touch)), stop => Effect.sync(stop))
    const slots = yield* rendererSlots
    // ...and the walks over the locations this page draws, from the same
    // renderer (`./browser/locations.ts`).
    yield* Effect.acquireRelease(Effect.sync(() => holdLocations(slots.read)), stop => Effect.sync(stop))
    const Page = () => <OutlinePageView />
    yield* slots.contribute(pages, { by: { holds: "nodes" }, edits: true, page: Page }, { key: fileKindKey({ holds: "nodes" }) })
    yield* slots.contribute(content, {
      matches: route => (route.kind === "plugin" && route.source.kind === "node") || (route.kind === "at" && (route.address === null || route.address.kind === "node" || (served.kindOf(route.address.path) === null || served.claims().byKind.get(served.kindOf(route.address.path)!)?.holds === "nodes"))),
      Page,
    }, { children: [...Object.values(slotContracts), datedRows, pageView, titles, propertyRoutes] })
    yield* slots.contribute(linkPreviews, {
      priority: 0,
      matches: route => route.kind === "at" && route.address !== null &&
        (route.address.kind === "node" || route.address.kind === "row" ||
          (route.address.kind === "document" && served.claims().byKind.get(served.kindOf(route.address.path) ?? "")?.holds === "nodes")),
      Preview: OutlineLinkPreview,
    })
    yield* slots.contribute(datedRows, DatedRow)
    yield* slots.contribute(pageView, OutlinePageView)
    yield* slots.contribute(titles, NodeTitle)
    yield* slots.contribute(propertyRoutes, meaning => meaning.kind === "document" && served.claims().byKind.get(served.kindOf(meaning.file) ?? "")?.holds === "nodes" ? atFile(meaning.file) : undefined)
  }) }),
  /** The file controls this row draws, DECLARED — a component of its own so a
   *  page with no files row mounted is a whole page (`./browser/files.tsx`). */
  "file-controls": definePlugin({ name: "file-controls", needs: [fileState], apply: Effect.gen(function*() {
    const controls = yield* fileState
    yield* Effect.acquireRelease(Effect.sync(() => holdFileControls(controls)), stop => Effect.sync(stop))
  }) }),
  /** The pinned shelf, DECLARED — a component of its own so an outline with no
   *  pins row mounted is a whole outline, with no glyph on a row
   *  (`./browser/pins.ts`). */
  shelf: definePlugin({ name: "shelf", needs: [pinnedShelf], apply: Effect.gen(function*() {
    const shelf = yield* pinnedShelf
    yield* Effect.acquireRelease(Effect.sync(() => holdPins(shelf)), stop => Effect.sync(stop))
  }) }),
  /** The matcher, DECLARED — a component of its own so the outline keeps
   *  editing and navigating when the row leaves, and its completions and
   *  shortlists say *no matcher* rather than disappearing
   *  (`./browser/search.ts`). */
  matcher: definePlugin({ name: "matcher", needs: [readings], apply: Effect.gen(function*() {
    const reading = yield* readings
    yield* Effect.acquireRelease(Effect.sync(() => holdReading(reading)), stop => Effect.sync(stop))
  }) }),
  files: definePlugin({ name: "files", needs: [browserState, rendererSlots], apply: Effect.gen(function*() {
    yield* (yield* rendererSlots).contribute(fileTypes, { making: outlineMaking, Create: NewOutline })
  }) }),
  /** The backlinks section's open-state memory, DECLARED — a component of its
   *  own so the outline keeps editing and navigating when the markdown row
   *  leaves: this component sits `waiting`, and the backlinks section reads
   *  the empty answer (collapsed) rather than this row turning off with it
   *  (`./browser/backlinks/memory.ts`, the `document-properties` pattern). */
  backlinks: definePlugin({ name: "backlinks", needs: [referrerMemory], apply: Effect.gen(function*() {
    const memory = yield* referrerMemory
    yield* Effect.acquireRelease(Effect.sync(() => backlinksMemory.hold(memory)), stop => Effect.sync(stop))
  }) }),
  preferences: definePlugin({ name: "preferences", needs: [browserState, rendererSlots], apply: Effect.gen(function*() {
    yield* (yield* rendererSlots).contribute(sections, { heading: "outlines" as const, order: 0, scope: "browser" as const, body: PreferenceRows })
  }) }),
}

export { surface } from "./surface.ts"
