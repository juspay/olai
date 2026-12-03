import { fileAccess } from "olai-plugin-vault/contract"
import { Edits, Wired, editApply } from "@olai/plugin-api"
import { holdClient, type Client } from "./client.ts"
import { dispatch } from "./surface.ts"
import { holdEdits, writeEdit } from "./browser/writes.ts"
import { createUndo } from "@olai/edit-history/undoing.ts"
import { definePlugin,Offers,Slots } from "@olai/plugin-api"
import { holdLocations } from "./browser/locations.ts"
import { runAsync } from "@olai/web/client/run.ts"
import { client } from "./client.ts"
import { Effect } from "effect"
import { content,navigation } from "olai-plugin-navigation/contract"
import { browserState } from "olai-plugin-outlines/contract"
import type {} from "olai-plugin-sidebar/slots"
import { rendererSlots } from "olai-plugin-ui-renderer/contract"
import { createRoot, runWithOwner } from "solid-js"
import { holdTrashUndo } from "./browser/history.ts"
import { TrashPageView } from "./browser/PageView.tsx"
import { trashState } from "./contract.ts"
import { Trash, TrashRail } from "./Entry.tsx"
export default definePlugin({name:"trash", needs:[Wired, Offers, Edits], apply:Effect.gen(function*(){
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
 yield* Effect.acquireRelease(Effect.sync(()=>{
  const made=runWithOwner(null,()=>createRoot(dispose=>({dispose,undo:createUndo(edit=>runAsync(writeEdit(edit)))})))
  const stop=holdTrashUndo(made.undo)
  return ()=>{stop();made.dispose()}
 }),stop=>Effect.sync(stop))
 yield* (yield* Offers).own("state",()=>({}))
})})
export const components={content:definePlugin({name:"content",needs:[navigation,rendererSlots,browserState,trashState,fileAccess],apply:Effect.gen(function*(){
 const files=yield* fileAccess
 const slots=yield* rendererSlots
 // The page view and the titles this page draws are other rows' contributions
 // (`./browser/locations.ts`).
 yield* Effect.acquireRelease(Effect.sync(()=>holdLocations(slots.read)),stop=>Effect.sync(stop))
 yield* slots.contribute(content,{matches:route=>route.kind==="trash",Page:()=> <TrashPageView files={files} />})
})}),
 /** The Trash door, at the sidebar's foot. A `sidebar.entry` placed `foot`
  *  (`olai-plugin-sidebar/slots`), registered and withdrawn with THIS
  *  component — it no longer hangs inside the files row's vault group, whose
  *  lifetime it used to share. */
 sidebar:definePlugin({name:"sidebar", needs:[Slots,navigation,trashState], apply:Effect.gen(function*(){
 yield* (yield* Slots).register("sidebar.entry", { place: "foot", body: Trash, rail: TrashRail })
})})}

export { surface } from "./surface.ts"
