import { linkPreviews } from "olai-plugin-navigation/contract"
import { MarkdownLinkPreview } from "./browser/LinkPreview.tsx"
/** Markdown owns body subscriptions, document drafts and edit history. Its
 * provider is independent of outlines and of presentation; content and file
 * creation integrations wait only for the actual locations they consume. */
import { fileKindKey } from "@olai/plugin-api/file-kinds"
import { fileKinds } from "olai-plugin-files/contract"
import { pages } from "olai-plugin-navigation/contract"
import { KindGlyph } from "./glyph.tsx"
import { TESTID as KIND_IDS } from "./testids.ts"
import { Edits, Wired, editApply } from "@olai/plugin-api"
import { holdClient, type Client } from "./client.ts"
import { dispatch } from "./surface.ts"
import { holdEdits, writeEdit } from "./browser/writes.ts"
import type {} from "olai-plugin-layout/slots"
import { UndoSaid } from "@olai/edit-history/UndoSaid.tsx"
import {Clocks} from "@olai/plugin-api"
import { definePlugin, Faces, Offers, Slots } from "@olai/plugin-api"
import { holdNoteFaces } from "./browser/faces.ts"
import { slotContracts } from "./slots.ts"
import { Effect } from "effect"
import { createRoot, createMemo, createEffect, onCleanup, runWithOwner } from "solid-js"
import { rendererSlots } from "olai-plugin-ui-renderer/contract"
import { navigation, content, paletteControl } from "olai-plugin-navigation/contract"
import { holdPalette } from "./browser/tags.ts"
import {fileAccess} from "olai-plugin-vault/contract"
import { fileTypes, fileState } from "olai-plugin-files/contract"
import { holdFileControls } from "./browser/files.tsx"
import { createUndo } from "@olai/edit-history/undoing.ts"
import { createDocuments, holdDocuments } from "./browser/document/documents.tsx"
import { holdHistory, useHistory } from "./browser/history.ts"
import { holdLocations } from "./browser/locations.ts"
import { holdServed } from "./browser/vault.ts"
import { holdClocks } from "./browser/clock.ts"
import { holdRouting } from "./browser/routing.ts"
import { shell as appShell } from "olai-plugin-layout/contract"
import { holdShell } from "./browser/shell.ts"
import { EmbeddedDocument } from "./browser/EmbeddedDocument.tsx"
import { createReferrerMemory } from "@olai/ui-primitives/referrer-memory.ts"
import { referrersMemory } from "./browser/memory.ts"
import { openCreated, clearMinted, makeDocument } from "./browser/document/minted.ts"
import { documentFile } from "./browser/document-route.ts"
import { MarkdownPageView } from "./browser/PageView.tsx"
import { atFile } from "olai-plugin-navigation/routes"
import { name, browserState, documentBodies, noteLine, properties, type MarkdownBrowser } from "./index.ts"
import { client } from "./client.ts"
import { runAsync } from "@olai/web/client/run.ts"
import { documentMaking, NewDocument } from "./browser/document/NewDocument.tsx"
import { propertyRoutes } from "olai-plugin-outlines/contract"

export default definePlugin({ name, needs: [Wired, Offers, Edits], apply: Effect.gen(function*() {
  const ownWire = yield* Wired
  yield* Effect.acquireRelease(Effect.sync(() => holdClient(() => ownWire.client() as Client)), stop => Effect.sync(stop))
  // WHICH VERBS THIS ROW WRITES, on the app's own table — declared through
  // `Edits` rather than pushed into a module-scope map in a general package
  // (`@olai/plugin-api`'s `Edits` carries the whole of why). The hold
  // beside it is how this row's faces spend the same table (`./browser/writes.ts`).
  const edits = yield* Edits
  yield* edits.register(dispatch["edit.apply"], edit => editApply(ownWire.client() as Client, edit))
  yield* Effect.acquireRelease(Effect.sync(() => holdEdits(edits)), stop => Effect.sync(stop))

  // Made in a detached root, held outside it: a hold is a write, and a root's
  // body is an owned scope.
  const state = yield* Effect.acquireRelease(Effect.sync(() => {
    const made = runWithOwner(null, () => createRoot(dispose => ({
      dispose,
      documents: createDocuments(),
      history: createUndo(edit => runAsync(writeEdit(edit))),
    })))
    const release = [holdDocuments(made.documents), holdHistory(made.history)]
    return {
      value: { client, documents: made.documents, history: made.history, editing: { openCreated } } satisfies MarkdownBrowser,
      dispose: () => { for (const stop of release) stop(); made.dispose(); clearMinted() },
    }
  }), state => Effect.sync(state.dispose))
  // THE SECTION'S OPEN-STATE MEMORY, minted on THIS activation's scope and
  // withdrawn with it — held here (the activation that owns it) and offered
  // behind `markdown.referrer-memory` below, so a flip that removes this row
  // takes every section's memory off the screen with it
  // (`./browser/memory.ts`, `./index.ts`'s `referrerMemory`).
  const memory = createReferrerMemory()
  yield* Effect.acquireRelease(Effect.sync(() => referrersMemory.hold(memory)), stop => Effect.sync(stop))
  const offers = yield* Offers
  yield* offers.own("browser-state", () => state.value)
  // WHAT A ROW THAT MINTS A DOCUMENT DOES WITH THE ANSWER — offered rather than
  // pushed into a module signal the journal read across the wall
  // (`./index.ts`'s `DocumentActions`).
  yield* offers.own("editing", () => state.value.editing)
  // ...AND THE SECTION'S MEMORY, for every page that draws the shared section — this
  // row's own documents, the outline's backlinks, and the four body-page hosts.
  yield* offers.own("referrer-memory", () => memory)
}) })
export const components = {
  drafts: definePlugin({ name: "drafts", needs: [browserState, navigation], apply: Effect.gen(function*() {
    const { documents } = yield* browserState
    const nav = yield* navigation
    yield* Effect.acquireRelease(Effect.sync(() => runWithOwner(null, () => createRoot(dispose => {
      createEffect(
        () => new Map(nav.lanes().flatMap(lane => lane.panes().map(pane => {
          const route = pane.route()
          return [pane.id, route.kind === "at" && route.address !== null && route.address.kind !== "node" ? route.address.path : undefined] as const
        }))),
        (retained) => { documents.retainEditors(retained) },
      )
      createEffect(
        () => {
          const panes = new Set(nav.lanes().flatMap(lane => lane.panes().map(pane => pane.id)))
          const memory = referrersMemory.read()
          const stale = [...(memory?.opened?.keys() ?? [])]
            .filter((key) => !panes.has((JSON.parse(key) as [string, string])[0]))
          return { memory, stale }
        },
        ({ memory, stale }) => { for (const key of stale) memory?.forget(key) },
      )
      onCleanup(() => documents.retainEditors(new Map()))
      return dispose
    }))), dispose => Effect.sync(dispose))
  }) }),
  glyph: definePlugin({ name: "glyph", needs: [rendererSlots], apply: Effect.gen(function*() {
    const by = { kind: "markdown" } as const
    yield* (yield* rendererSlots).contribute(fileKinds, { by, glyph: KindGlyph, noun: "document", article: "a", testid: KIND_IDS.documentLink }, { key: fileKindKey(by) })
  }) }),
  /** The file controls this row draws, DECLARED — a component of its own so a
   *  page with no files row mounted is a whole page (`./browser/files.tsx`). */
  "file-controls": definePlugin({ name: "file-controls", needs: [fileState], apply: Effect.gen(function*() {
    const controls = yield* fileState
    yield* Effect.acquireRelease(Effect.sync(() => holdFileControls(controls)), stop => Effect.sync(stop))
  }) }),
  /** The shell's geometry, DECLARED — a component of its own because content
   *  runs under another layout entirely (`olai-plugin-test-layout`), so a row
   *  that waited for this one could not (`./browser/shell.ts`). */
  shell: definePlugin({ name: "shell", needs: [appShell], apply: Effect.gen(function*() {
    const geometry = yield* appShell
    yield* Effect.acquireRelease(Effect.sync(() => holdShell(geometry)), stop => Effect.sync(stop))
  }) }),
  messages: definePlugin({name:"messages",needs:[browserState,navigation,Slots],apply:Effect.gen(function*(){
    const nav = yield* navigation
    const history = useHistory()
    yield* (yield* Slots).register("app.banner", () => <UndoSaid said={nav.focused()?.history === history ? history.said() : null} />)
  })}),
  history: definePlugin({name:"history", needs:[browserState,navigation], apply: Effect.gen(function*() {
    const nav = yield* navigation
    const history = useHistory()
    yield* Effect.acquireRelease(Effect.sync(() => runWithOwner(null, () => createRoot(dispose => {
      const file = createMemo(() => nav.focused()?.file)
      createEffect(file, () => { history.clear() }, { defer: true })
      return dispose
    }))), dispose => Effect.sync(dispose))
  })}),
  references: definePlugin({ name: "references", needs: [browserState, rendererSlots, fileAccess], apply: Effect.gen(function*() {
    const slots = yield* rendererSlots
    const served = yield* fileAccess
    yield* slots.contribute(propertyRoutes, meaning => meaning.kind === "document" && served.kindOf(meaning.file) !== null && served.claims().byKind.get(served.kindOf(meaning.file)!)?.holds !== "nodes" ? atFile(meaning.file) : undefined)
  }) }),
  content: definePlugin({ name: "content", needs: [browserState, rendererSlots, navigation, fileAccess, Clocks, Faces], apply: Effect.gen(function*() {
    const slots = yield* rendererSlots
    // What other plugins hang above and below a note (`./browser/faces.ts`),
    // held for as long as this component contributes the page they hang on.
    yield* holdNoteFaces(yield* Faces)
    const clocks = yield* Clocks
    yield* Effect.acquireRelease(Effect.sync(() => holdClocks(clocks)), stop => Effect.sync(stop))
    // The walks a document's property run makes over other rows' locations,
    // from the renderer this component already names (`./browser/locations.ts`).
    yield* Effect.acquireRelease(Effect.sync(() => holdLocations(slots.read)), stop => Effect.sync(stop))
    // ...and which revision a served file is at, which is what a hypertext
    // preview watches (`./browser/vault.ts`).
    const served = yield* fileAccess
    yield* Effect.acquireRelease(Effect.sync(() => holdServed(served)), stop => Effect.sync(stop))
    // ...and the app's URL grammar, for the routes a property run prints
    // (`./browser/routing.ts`).
    const router = yield* navigation
    yield* Effect.acquireRelease(Effect.sync(() => holdRouting(router.routes)), stop => Effect.sync(stop))
    yield* slots.contribute(pages, { by: { kind: "markdown" }, edits: true, page: () => <MarkdownPageView /> }, {key:fileKindKey({kind:"markdown"}),children:[documentBodies, properties, noteLine, ...Object.values(slotContracts)]})
    yield* slots.contribute(linkPreviews, {
      priority: 0,
      matches: route => route.kind === "at" && route.address !== null && route.address.kind !== "node" && served.kindOf(route.address.path) === "markdown",
      Preview: MarkdownLinkPreview,
    })
    yield* slots.contribute(documentBodies, EmbeddedDocument)
  }) }),
  files: definePlugin({ name: "files", needs: [browserState, rendererSlots, navigation], apply: Effect.gen(function*() {
    const { history } = yield* browserState
    const nav = yield* navigation
    yield* (yield* rendererSlots).contribute(fileTypes, { making: documentMaking, Create: NewDocument, make: (file) => makeDocument(file, history, nav) })
  }) }),
  /** A press on a tag in a document opens the palette searching for it
   *  (`./browser/tags.ts`) — a component of its own, so a serve with no
   *  palette is a whole page whose tags do nothing when pressed. */
  "tag-seek": definePlugin({ name: "tag-seek", needs: [paletteControl], apply: Effect.gen(function*() {
    const box = yield* paletteControl
    yield* Effect.acquireRelease(Effect.sync(() => holdPalette(box)), stop => Effect.sync(stop))
  }) }),
}

export { surface } from "./surface.ts"
