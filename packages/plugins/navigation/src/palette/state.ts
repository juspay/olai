/**
 * THE PALETTE'S OPEN STATE — this row's own, and PRIVATE to this package.
 *
 * It was `./open.ts`, a declared contract (`olai-plugin-navigation/palette-open`)
 * carrying a module variable: `olai-plugin-pins` asked a question in the palette
 * through it and `olai-plugin-search` opened one, both across a package wall
 * with no dependency declared anywhere (the audit's §12).
 *
 * The verbs travel on `navigation.palette` now — a service `../browser.tsx`
 * offers and each of those rows declares on the component that draws. What is
 * left here is this row's own hold, installed by the same activation that
 * offers the service, so what the palette reads and what a sibling row is
 * handed cannot be two different states.
 */
import type {Asking} from "./asking.ts"
/** A request to open already drilled into a path of row ids — a fresh object
 *  per request, so asking twice for the same path is two requests. */
export interface OpenAt {readonly path:ReadonlyArray<string>;readonly text?:string}
export type Opened={readonly kind:"closed"}|{readonly kind:"open";readonly asking:Asking|null;readonly at?:OpenAt}
export const CLOSED:Opened={kind:"closed"}
export const LISTING:Opened={kind:"open",asking:null}
/**
 * WHAT A VERB DOES TO THE BOX ITSELF — the drawing's own two acts, lent to
 * the verbs here so that opening AT something is one frame rather than two.
 *
 * The box text and the open levels are the palette's state as much as the
 * open flag is, and a reader of the box reads all three. Answered from the
 * drawing's effect — "the box flipped open, now put the path in it" — they
 * landed a flush behind the flag, and everything drawn from the box ran once
 * against the new flag with the old text (Solid says so: EFFECT_RELAY_TEAR).
 * So the verb carries them: {@link openPaletteAt} blanks the box, resolves
 * the path and flips the flag in one breath.
 *
 * The drawing CLAIMS this (and drops it when it goes), because resolving a
 * path of row ids needs the live rows each level lists, which only the
 * drawing owns. While nothing is drawn there is no claimant and the request
 * waits in {@link paletteStandingAt} for the drawing that comes.
 */
export interface PaletteBox {
 /** `showAt`: a blank box, then the requested path, as deep as it resolves. */
 readonly showAt:(at:OpenAt)=>void
 /** A question that owns the box arrives with the words it starts with. */
 readonly asked:(asking:Asking)=>void
}
let box:PaletteBox|undefined
export function holdPaletteBox(value:PaletteBox):()=>void {
 box=value
 return()=>{if(box===value)box=undefined}
}
export interface PaletteState {
 readonly open:()=>boolean;readonly asking:()=>Asking|null;readonly at:()=>OpenAt|null
 readonly set:(value:Opened|((before:Opened)=>Opened))=>void
}
let state:PaletteState|undefined
/**
 * …AND THE SAME TWO FACTS AS PLAIN VALUES, written in the same breath as the
 * state itself.
 *
 * They are not a second state: every write below sets both, and nothing else
 * writes either. They exist because two of the palette's readers are not
 * drawings. A drawing REBUILT over an open box asks whether the box was
 * already open at the instant it started — a question about that instant, not
 * a value to follow — and the opening effect asks which request it is opening
 * for from inside its apply, where a reactive read answers once and follows
 * nothing (`./Palette.tsx`'s `resuming` and its opening effect). Both are
 * imperative guards, so both read the plain word.
 */
let standing=false
let standingAt:OpenAt|null=null
const put=(open:boolean,at:OpenAt|null):void=>{standing=open;standingAt=at}
export function holdPaletteState(value:PaletteState):()=>void {
 state=value;put(false,null)
 return()=>{if(state===value){state=undefined;put(false,null)}}
}
export const paletteOpen=():boolean=>state?.open()??false
export const paletteAsking=():Asking|null=>state?.asking()??null
export const paletteAt=():OpenAt|null=>state?.at()??null
/** Whether the box STANDS OPEN, as a plain word: what a drawing being rebuilt
 *  over one asks, before it is a reader of anything. */
export const paletteStanding=():boolean=>standing
/** …and the request it stands open AT, or `null`. */
export const paletteStandingAt=():OpenAt|null=>standingAt
export const openPalette=():void=>{if(state===undefined)return;put(true,null);state.set(LISTING)}
export const openPaletteAt=(path:ReadonlyArray<string>,text?:string):void=>{
 if(state===undefined)return
 const at:OpenAt=text===undefined?{path:[...path]}:{path:[...path],text}
 put(true,at);state.set({kind:"open",asking:null,at})
 // …and the box itself, in the same frame as the flag (see {@link PaletteBox}).
 box?.showAt(at)
}
export const askInPalette=(asking:Asking):void=>{
 if(state===undefined)return
 put(true,null);state.set({kind:"open",asking})
 box?.asked(asking)
}
export const dropQuestion=():void=>{if(state===undefined)return;standingAt=null;state.set(it=>it.kind==="closed"?it:LISTING)}
export const closePalette=():void=>{if(state===undefined)return;put(false,null);state.set(CLOSED)}
