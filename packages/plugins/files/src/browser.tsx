import { Landings } from "@olai/plugin-api"
import { holdLandings } from "./landings.ts"
/** Directory membership and folder preferences belong to files, independently
 * of sidebar presentation. Content providers register creation controls. */
import { holdKindDrawings } from "./drawings.ts"
import { Edits, Wired, editApply } from "@olai/plugin-api"
import { holdClient, type Client } from "./client.ts"
import { dispatch } from "./surface.ts"
import { holdEdits } from "./writes.ts"
import { connection } from "@olai/web/client/wire.ts"
import { fileAccess } from "olai-plugin-vault/contract"
import { holdServed, servedDirectory } from "./vault.ts"
import { shell as appShell } from "olai-plugin-layout/contract"
import { holdShell,revealList } from "./shell.ts"
import { DeleteFile } from "./file/DeleteFile.tsx"
import { clearNewFileMemory,NewFile,openNewFile } from "./file/NewFile.tsx"
import { definePlugin,Offers } from "@olai/plugin-api"
import { Effect } from "effect"
import { navigation,paletteAdapters } from "olai-plugin-navigation/contract"
import { fileNamed } from "olai-plugin-navigation/routes"
import { filesPageActions, regions } from "olai-plugin-sidebar/contract"
import { rendererSlots } from "olai-plugin-ui-renderer/contract"
import { Files, FilesPageNew } from "./Files.tsx"
import { fileState,fileTypes,fileKinds } from "./contract.ts"
import { newFileRows } from "./file/palette.ts"
import { followFolders } from "./fold/folders.ts"
export default definePlugin({name:"files", needs: [Landings, Wired, Offers, Edits, fileAccess], apply:Effect.gen(function*(){
    const landingTable = yield* Landings
    yield* Effect.acquireRelease(Effect.sync(() => holdLandings(landingTable)), stop => Effect.sync(stop))
 // The served directory the tree is drawn from, held for this activation
 // (`./vault.ts`).
 const served = yield* fileAccess
 yield* Effect.acquireRelease(Effect.sync(()=>holdServed(served)),stop=>Effect.sync(stop))
  const ownWire = yield* Wired
  yield* Effect.acquireRelease(Effect.sync(() => holdClient(() => ownWire.client() as Client)), stop => Effect.sync(stop))
  // WHICH VERBS THIS ROW WRITES, on the app's own table — declared through
  // `Edits` rather than pushed into a module-scope map in a general package
  // (`@olai/plugin-api`'s `Edits` carries the whole of why). The hold
  // beside it is how this row's faces spend the same table (`./writes.ts`).
  const edits = yield* Edits
  yield* edits.register(dispatch["edit.apply"], edit => editApply(ownWire.client() as Client, edit))
  yield* Effect.acquireRelease(Effect.sync(() => holdEdits(edits, connection)), stop => Effect.sync(stop))

 // The minting box keeps a draft per activation; the CONTROLS themselves
 // travel on `files.state` below rather than in a signal on a declared door.
 yield* Effect.acquireRelease(Effect.void,()=>Effect.sync(clearNewFileMemory))
 yield* Effect.acquireRelease(Effect.sync(followFolders), stop => Effect.sync(stop))
 // `open` is pressed from OUTSIDE the files list (an empty page's `New
 // outline`), so it also puts that list in view: on a phone the box would
 // otherwise open in a room nobody is looking at, and the press would look
 // like it did nothing.
 yield* (yield* Offers).own("state",()=>({Delete:DeleteFile,New:NewFile,open:(of:Parameters<typeof openNewFile>[0])=>{openNewFile(of);revealList()}}))
})})
export const components = {
 /** The shell's geometry, DECLARED — a component of its own because content
  *  runs under another layout entirely (`./shell.ts`). */
 shell: definePlugin({name:"shell", needs:[appShell], apply:Effect.gen(function*(){
  const geometry=yield* appShell
  yield* Effect.acquireRelease(Effect.sync(()=>holdShell(geometry)),stop=>Effect.sync(stop))
 })}),
 sidebar: definePlugin({name:"sidebar", needs:[fileState,fileAccess, rendererSlots, navigation], apply:Effect.gen(function*(){
 const nav=yield* navigation, slots=yield* rendererSlots
 yield* Effect.acquireRelease(Effect.sync(()=>holdKindDrawings(slots.read)),stop=>Effect.sync(stop))
 // THE TWO NEW-FILE ROWS, from the kinds that can mint right now — the same
 // `files.types` the `+` menu lists, so a kind whose `making` is undefined
 // (`undefined` outline row) has neither a menu item nor a palette row. The
 // row asks for the path in the palette's own box; what it then does is the
 // kind's `make`, the one write both this and the sidebar box call
 // (`./file/palette.ts`).
 yield* slots.contribute(paletteAdapters,{
  items:()=>newFileRows(
   slots.read(fileTypes).flatMap(({value:kind})=>{const making=kind.making();return making===undefined?[]:[{making,make:kind.make}]}),
   ()=>servedDirectory()?.claims(),
  ),
 })
 yield* slots.contribute(regions,{at:"files" as const,Body:props=><Files {...props} active={fileNamed(nav.route())??nav.focused()?.file} />},{children:[fileTypes,fileKinds]})
 yield* slots.contribute(filesPageActions, () => <FilesPageNew slots={slots} />)
})}) }

export { surface } from "./surface.ts"
