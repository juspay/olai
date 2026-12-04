/** History and focus activate without layout or renderer. A separate renderer
 * integration owns content registrations; layout withdrawal leaves history and
 * the focused location alive. Each reactivation creates fresh subscriptions. */
import { references } from "olai-plugin-outlines/references"
import { nodeTargets } from "./nodes.ts"
import { followLinks } from "./links.ts"
import {Clocks} from "@olai/plugin-api"
import { createGhost } from "@olai/web/client/ghost.ts"
import { protectComposition } from "@olai/web/client/composition.ts"
import { followKeys, KEYS_SETTLING, quiescence } from "@olai/web/client/quiescence.ts"
import { fileAccess } from "olai-plugin-vault/contract"
import { atElement } from "./routes.ts"
import type { FileLink, Navigate } from "@olai/plugin-api"
import { definePlugin,Faces,Offers } from "@olai/plugin-api"
import { holdPaletteFaces, holdRouteFaces, routeFaces } from "./faces.ts"
import { readings } from "olai-plugin-search/reading"
import { holdReading } from "./palette/reading.ts"
import { holdLocations } from "./locations.ts"
import { shell as appShell } from "olai-plugin-layout/contract"
import { holdShell } from "./palette/shell.ts"
import { holdClocks } from "./palette/clock.ts"
import { Effect } from "effect"
import { overlays } from "olai-plugin-layout/contract"
import { rendererSlots } from "olai-plugin-ui-renderer/contract"
import { createMemo,createRoot,createRenderEffect,runWithOwner } from "solid-js"
import { name,navigation,content,pages,type PaletteControl } from "./index.ts"
import { askInPalette,closePalette,dropQuestion,openPalette,openPaletteAt,paletteAsking } from "./palette/state.ts"
import { paletteOpen } from "./palette/state.ts"
import { PageView, PluginFilePage } from "./PageView.tsx"
import { filePagesOver } from "./file-pages.ts"
import { sameList } from "@olai/web/client/same.ts"
import { SelfDrawnPage, selfDrawn } from "./SelfDrawnPage.tsx"
import { followPaletteShortcut } from "./palette/shortcut.ts"
import { scopePaletteState } from "./palette/open-owner.ts"
import { Palette,resetPaletteMemory } from "./palette/Palette.tsx"
import { PaneProvider } from "./pane/context.tsx"
import { atFile,settleRoutePages } from "./routes.ts"
import { holdPluginFilePages,holdRoutePages,holdFiles,fileClaims,routing } from "./pages.ts"
import { Link,RouterProvider,useMaybeRouter } from "./routing.tsx"
import { createNavigation } from "./state.ts"
import { guardPageInput } from "./page-input.ts"

const File: FileLink = (props) => <Link route={props.at === undefined || fileClaims() === undefined ? atFile(props.file) : atElement(fileClaims()!, props.file, props.at)} class={props.class}
  testid={props.testid} label={props.label} tip={props.tip}>{props.children}</Link>
export default definePlugin({ name, needs: [Offers], apply: Effect.gen(function*() {
  yield* Effect.acquireRelease(Effect.sync(() => runWithOwner(null, () => createRoot(dispose => {
    const root = document.documentElement
    const previous = root.getAttribute(KEYS_SETTLING)
    createRenderEffect(() => quiescence.count(), (count) => { root.setAttribute(KEYS_SETTLING, String(count)) })
    return () => {
      dispose()
      if (previous === null) root.removeAttribute(KEYS_SETTLING)
      else root.setAttribute(KEYS_SETTLING, previous)
    }
  }))), stop => Effect.sync(stop))
  for(const start of [followKeys, protectComposition]) yield* Effect.acquireRelease(Effect.sync(start),stop=>Effect.sync(stop))
  // THE PAGE'S GESTURE ARBITER, minted here and OFFERED — one per activation,
  // rather than a module variable in `@olai/web`'s own door that another row
  // read across the wall (`./index.ts`'s `Gestures`).
  const ghosts=yield* Effect.acquireRelease(Effect.sync(()=>createGhost(window)),state=>Effect.sync(state.dispose))
  yield* Effect.acquireRelease(Effect.sync(scopePaletteState),stop=>Effect.sync(stop))
  // WHAT A SIBLING ROW MAY DO TO THE BOX — offered rather than reachable
  // through a module variable in a declared door (`./index.ts`'s
  // `PaletteControl`, `./palette/state.ts`).
  yield* (yield* Offers).own("palette",():PaletteControl=>({
    open:paletteOpen, asking:paletteAsking, show:openPalette, showAt:openPaletteAt, ask:askInPalette, dropQuestion, close:closePalette,
  }))
  yield* Effect.acquireRelease(Effect.sync(resetPaletteMemory),()=>Effect.sync(resetPaletteMemory))
  yield* Effect.acquireRelease(Effect.sync(followPaletteShortcut),stop=>Effect.sync(stop))
  const state = yield* Effect.acquireRelease(Effect.sync(() => runWithOwner(null, () => createRoot((dispose) => ({
    value: createNavigation(), dispose,
  })))), ({ dispose }) => Effect.sync(dispose))
  yield* Effect.acquireRelease(Effect.sync(() => guardPageInput(state.value)), stop => Effect.sync(stop))
  yield* Effect.acquireRelease(Effect.sync(() => followLinks(state.value)), stop => Effect.sync(stop))
  const offers = yield* Offers
  yield* offers.own("state", () => ({...state.value, routes: routing, page: (index: number | (()=>number)) => {
    const router = useMaybeRouter() ?? state.value
    const at = () => typeof index === "function" ? index() : index
    return <RouterProvider router={router}><PaneProvider index={at()} id={router.panes()[at()]?.id}><PageView /></PaneProvider></RouterProvider>
  }}))
  yield* offers.own("links", () => ({ File }))
  yield* offers.own("gestures", () => ({ swallowGhost: ghosts.swallow }))
  // OPEN AN ADDRESS, as the palette opens an `app.palette` row: the router's
  // own grammar reads it (`@olai/plugin-api`'s `Navigate`), and the page is
  // GONE TO AS A PLACE (`./places.ts`), whoever calls — a key, a command, a
  // button on a plugin's own page: the tab that shows it comes forward, else
  // a tab of its own, else in place where no strip draws tabs.
  yield* offers.own("open", (): Navigate => ({ open: (address) => state.value.goTo({ page: routing.routeOf(address) }) }))
}) })
/**
 * WHAT THIS ROW READS OF THE RENDERER — a COMPONENT, because the row is not
 * allowed to want it.
 *
 * The row's own header is the argument: history and focus activate without a
 * renderer, so naming {@link Faces} or the renderer's own service on the ROW
 * would hold navigation itself `waiting` on a tab that draws nothing. What
 * genuinely depends on the renderer is two readings — which URLs the mounted
 * plugins claim, and what is contributed at a location — and it is those
 * readings that wait, which is the audit's rule that only the integration using
 * a departed service stops. With no renderer there are no contributed routes
 * and no contributed pages, which is the same empty answer both settled before.
 */
export const components = {
 nodes: definePlugin({ name: "nodes", needs: [references], apply: Effect.gen(function*() {
   const nodes = yield* references
   yield* Effect.acquireRelease(Effect.sync(() => nodeTargets.hold(nodes)), stop => Effect.sync(stop))
 }) }),
 /** The matcher, DECLARED — a component of its own so the palette keeps opening
  *  and keeps saying *no matcher* when the row is absent
  *  (`./palette/reading.ts`). */
 matcher:definePlugin({name:"matcher",needs:[readings],apply:Effect.gen(function*(){
  const reading=yield* readings
  yield* Effect.acquireRelease(Effect.sync(()=>holdReading(reading)),stop=>Effect.sync(stop))
 })}),
 renderer:definePlugin({name:"renderer",needs:[Faces,rendererSlots],apply:Effect.gen(function*(){
 // THIS COMPONENT'S OWN HOLD, not one shared with the palette below: the two
 // stop at different moments, and a holder cleared by the departing one is a
 // holder the survivor is still reading through (`./faces.ts`).
 yield* holdRouteFaces(yield* Faces)
 const slots=yield* rendererSlots
 // This integration owns the file-page location under the content container
 // (PageView dispatches the contributed file pages), and it HOSTS the
 // self-drawn plugin pages the claim table below settles: one component for
 // the table and its host, so a page and the claim that names it come and go
 // together. Node pages are outlines' to host (`./SelfDrawnPage.tsx`).
 yield* slots.contribute(content,{matches:selfDrawn,Page:SelfDrawnPage},{children:[pages]})
 yield* Effect.acquireRelease(Effect.sync(()=>holdLocations(slots.read)),stop=>Effect.sync(stop))
 // The two memos are made in a root of their own and held outside it: a hold
 // is a write, and a root's body is an owned scope.
 yield* Effect.acquireRelease(Effect.sync(()=>{
   const made=runWithOwner(null,()=>createRoot(dispose=>({dispose,
   routePages:createMemo(()=>settleRoutePages(routeFaces("app.route")),{name:"renderer.routePages"}),
   // ...AND THE `file.page` FACES, settled into one page per registration in
   // this same root and held for PageView, so a plugin's file page exists
   // exactly while this component holds the faces it is read from
   // (`./file-pages.ts`). A memo, as the claim table above is — and one that
   // hands the SAME list back when every registration's page is the one it
   // had: `mapArray` keeps the pages and mints the array around them, which
   // without this gate is a fresh list for every face hung anywhere in the tab
   // (Solid says so: UNSTABLE_MEMO_OUTPUT).
   filePages:createMemo(filePagesOver(()=>routeFaces("file.page"),(face,file)=><PluginFilePage face={face} file={file()}/>),
     {equals:sameList,name:"renderer.filePages"}),
   })))
   const stop=holdRoutePages(made.routePages)
   const stopFiles=holdPluginFilePages(made.filePages)
   return ()=>{stopFiles();stop();made.dispose()}
 }),stop=>Effect.sync(stop))
})}), files:definePlugin({name:"files",needs:[fileAccess],apply:Effect.gen(function*(){
 const files=yield* fileAccess
 yield* Effect.acquireRelease(Effect.sync(()=>holdFiles(files)),stop=>Effect.sync(stop))
})}), palette:definePlugin({name:"palette",needs:[navigation,rendererSlots,Clocks,Faces,appShell],apply:Effect.gen(function*(){
 yield* holdPaletteFaces(yield* Faces)
 // The two panel verbs and the breakpoint the palette spends
 // (`./palette/shell.ts`).
 const geometry=yield* appShell
 yield* Effect.acquireRelease(Effect.sync(()=>holdShell(geometry)),stop=>Effect.sync(stop))
 // ...and the clock a `date:` hint is read against (`./palette/clock.ts`).
 const clock=yield* Clocks
 yield* Effect.acquireRelease(Effect.sync(()=>holdClocks(clock)),stop=>Effect.sync(stop))
 const nav=yield* navigation
 yield* (yield* rendererSlots).contribute(overlays,props=><RouterProvider router={nav}><Palette goTo={nav.goTo} toggleDirectory={props.toggleDirectory}/></RouterProvider>)
})}),}
