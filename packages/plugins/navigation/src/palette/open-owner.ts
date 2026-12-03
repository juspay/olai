import {createMemo,createRoot,createSignal,runWithOwner} from "solid-js"
import {CLOSED,holdPaletteState,type Opened} from "./state.ts"
export function scopePaletteState():()=>void {
 // The memos are made in a root of their own; the hold is a write, so it is
 // made outside that root.
 const made=runWithOwner(null,()=>createRoot(dispose=>{
  const [opened,setOpened]=createSignal<Opened>(CLOSED,{name:"palette.opened"})
  return {dispose,state:{open:createMemo(()=>opened().kind!=="closed",{name:"palette.openState"}),
   asking:createMemo(()=>{const it=opened();return it.kind==="closed"?null:it.asking},{name:"palette.askingState"}),
   at:createMemo(()=>{const it=opened();return it.kind==="closed"?null:it.at??null},{name:"palette.atState"}),set:setOpened}}
 }))
 const stop=holdPaletteState(made.state)
 return ()=>{stop();made.dispose()}
}
