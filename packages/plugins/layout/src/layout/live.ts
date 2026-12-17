/**
 * THE SHELL'S LIVE GEOMETRY — this row's own, and PRIVATE to this package.
 *
 * Three readings with one owner and one lifetime: whether the viewport is at
 * the desktop breakpoint, how wide the window is, and the preference circuits
 * this browser's layout keeps. All three are installed by the layout root's
 * `activate` block (`../browser.tsx`) and released with it.
 *
 * They used to be module signals in `./prefs.ts` and `./media.ts` — declared
 * contract doors — and six other packages read them straight across the wall.
 * They cross on `layout.shell` now (`../index.ts`), and what stays here is this
 * row's own hold, installed by the same activation that offers the service so
 * that what the frame reads and what a sibling row is handed cannot be two
 * different states.
 *
 * `desktop()` reads `false` before the listener attaches and after it detaches,
 * which is the phone layout. It is not a state a reader reaches: every face
 * that asks is drawn inside the frame this same activation contributes.
 */
import { type Accessor, createSignal } from "solid-js"

import { heldService } from "@olai/ui-primitives/held.ts"
import { readPreference, writePreference, type SetOptions } from "@olai/web/client/preference.ts"
import { parseMemory, printMemory, ROOMS_KEY, type Memory } from "../rooms.ts"

import {
  clamp,
  fitSidebar,
  type LayoutPreferences,
  SIDEBAR_DEFAULT_PX,
  SIDEBAR_MAX_PX,
  SIDEBAR_MIN_PX,
} from "./prefs.ts"

/** Installed before geometry listeners and withdrawn after them. */
export const createLayoutState = () => {
  const [desktop, setDesktop] = createSignal(false)
  const [width, setWidth] = createSignal(10_000)
  const [prefs, setPreferences] = createSignal<LayoutPreferences>()
  const [drawer, setDrawer] = createSignal(false)
  const [strips, setStrips] = createSignal<ReadonlyArray<Accessor<boolean>>>([])
  const [withoutThumbs, setWithoutThumbs] = createSignal<ReadonlyArray<Accessor<boolean>>>([])
  const [thumb, setThumb] = createSignal(false)
  const [typing, setTyping] = createSignal(false)
  const seed = parseMemory(readPreference(ROOMS_KEY))
  const [memory, setMemorySignal] = createSignal<Memory>(seed)
  let heldMemory = seed
  const setMemory = (next: Memory): void => { heldMemory = next; setMemorySignal(next) }
  return { desktop, setDesktop, width, setWidth, prefs, setPreferences, drawer, setDrawer, strips, setStrips, withoutThumbs, setWithoutThumbs, thumb, setThumb, typing, setTyping, memory, setMemory, memoryNow: () => heldMemory }
}
type LayoutState = ReturnType<typeof createLayoutState>
const held = heldService<LayoutState>()
let installed: LayoutState | undefined
export const holdLayoutState = (value: LayoutState): (() => void) => {
  installed = value
  const release = held.hold(value)
  return () => { if (installed === value) installed = undefined; release() }
}
const state = held.read
export const roomMemory: Accessor<Memory> = () => installed?.memoryNow() ?? {}
export const rememberRooms = (next: Memory): void => {
  installed?.setMemory(next)
  writePreference(ROOMS_KEY, printMemory(next))
}
export const desktop: Accessor<boolean> = () => state()?.desktop() ?? false
// A desktop has no drawer, so crossing to one shuts it here, where the
// breakpoint is published, rather than in an effect that watches for it.
export const publishDesktop = (value: boolean): void => {
  const owner = state()
  owner?.setDesktop(value)
  if (value) owner?.setDrawer(false)
}
const viewportWidth = () => state()?.width() ?? 10_000

// ── the phone's tab strip ─────────────────────────────────────────────────
//
// WHETHER THE PAGE HAS A STRIP OVER IT, which is a fact about the lane in
// front and is wanted by something outside every lane: what the document
// reserves at its top for an in-page jump (`./css.ts`'s `scroll-padding-top`
// — a `#heading` followed on a phone landed UNDER the strip, which is the
// chrome the strip's own `sticky` keeps there).
//
// A LIST OF LANES RATHER THAN A COUNT, and the difference is the whole point:
// a count was a number each lane WROTE as it began and stopped drawing one,
// from the effect that watched the breakpoint — so crossing to a phone moved
// the breakpoint, every reader of both ran against a strip that was not
// claimed yet, and the lane's write made them all run a second time (Solid
// says so: EFFECT_RELAY_TEAR). A lane registers WHETHER IT DRAWS ONE instead,
// once, for as long as it is here; the question is then answered by reading
// the lanes, in the same flush as the breakpoint that changed their answer.

/** Is the phone's strip of tabs over the page? */
export const phoneTabs: Accessor<boolean> = () => (state()?.strips() ?? []).some((draws) => draws())

/**
 * A lane saying WHETHER it draws one, for as long as it is here.
 *
 * TWO CALLS, because there are two scopes: reading WHICH layout state is
 * standing is reactive and belongs in a tracking scope (the lane's effect
 * compute), and registering is the effect's own work. A single call read the
 * service from the apply, which is untracked — the lane then held the strip
 * against a layout state that had been withdrawn, and what the next one
 * published never came back down.
 */
export const phoneTabsClaim: Accessor<(draws: Accessor<boolean>) => () => void> = () => {
  const owner = state()
  return (draws) => {
    owner?.setStrips((all) => [...all, draws])
    return () => {
      owner?.setStrips((all) => {
        const at = all.indexOf(draws)
        return at === -1 ? all : [...all.slice(0, at), ...all.slice(at + 1)]
      })
    }
  }
}

// ── the phone's thumb bar, and the pages drawn without it ─────────────────
//
// A PAGE MAY ASK FOR NO THUMB BAR while it is in front — the chat's own page,
// whose foot is the box somebody types in and whose way out is the menu, the
// chat's name and Back. The same list-of-claims shape as the strip above, for
// its reason: a page registers WHETHER it is in front, once, for as long as it
// is here, and the bar is a reading of every claim in the same flush as
// whatever changed one.

/** Does a page in front ask for no thumb bar? */
const pageWithoutThumbs: Accessor<boolean> = () => (state()?.withoutThumbs() ?? []).some((front) => front())

/** IS THIS A THUMB DEVICE — the primary pointer is coarse and cannot hover:
 *  a phone, a tablet. Published by `./thumb-owner.ts` for the activation. */
export const thumb: Accessor<boolean> = () => state()?.thumb() ?? false
export const publishThumb = (value: boolean): void => { state()?.setThumb(value) }

/** Is a field that takes text focused — a textarea, a text-like input, an
 *  editable region? Published by `./thumb-owner.ts` for the activation. */
export const publishTyping = (value: boolean): void => { state()?.setTyping(value) }

/** A THUMB IS TYPING: on a thumb device a focused text field means the
 *  on-screen keyboard is up, and a bar of buttons drawn over it is drawn in
 *  the one strip left to read in. The bar's second reason to stand aside. */
const thumbTyping: Accessor<boolean> = () => thumb() && (state()?.typing() ?? false)

/**
 * DOES THIS SCREEN HAVE A THUMB BAR AT ALL: a phone's, while any plugin put a
 * door in it (`seated`; an empty bar is no bar). The frame keeps the bar, and
 * every door in it, mounted for as long as this holds (`../Frame.tsx`), and
 * {@link thumbBar} only shows or hides it: a keyboard going up and down, or a
 * chat's page coming to the front, must not rebuild every plugin's door.
 */
export const thumbSeat = (seated: boolean): boolean => seated && !desktop()

/**
 * IS THE THUMB BAR DRAWN — ONE FACT, read by the frame that shows it
 * (`../Frame.tsx`) and by what publishes its height (`./css.ts`), so the bar
 * and the room every page keeps for it cannot disagree. Not while a page in
 * front asks to be drawn without it, and not while a thumb is typing.
 */
export const thumbBar = (seated: boolean): boolean => thumbSeat(seated) && !pageWithoutThumbs() && !thumbTyping()

/**
 * A page saying it is drawn WITHOUT the thumb bar while it is in front.
 *
 * Two calls, for {@link phoneTabsClaim}'s reason: which layout state stands is
 * read in a tracking scope, and the claim is the effect's own work, whose
 * cleanup is the release.
 */
export const withoutThumbsClaim: Accessor<(front: Accessor<boolean>) => () => void> = () => {
  const owner = state()
  return (front) => {
    owner?.setWithoutThumbs((all) => [...all, front])
    return () => {
      owner?.setWithoutThumbs((all) => {
        const at = all.indexOf(front)
        return at === -1 ? all : [...all.slice(0, at), ...all.slice(at + 1)]
      })
    }
  }
}

// ── the two circuits, one factory ─────────────────────────────────────────
//
// Each preference is its codec and nothing else; the read→signal→write→watch
// wiring is `createPreference`'s (../preference.ts). The setters below stay,
// because they are where a VALUE is decided — a width is clamped before it is
// a width — and the accessors stay because a width is fitted to the viewport
// on the way out, which is a fact about layout and not about storage.

const active = () => state()?.prefs()
export const holdLayoutPreferences = (value: LayoutPreferences): (() => void) => {
  const owner = state()
  owner?.setPreferences(value)
  return () => { if (owner?.prefs() === value) owner?.setPreferences(undefined) }
}
export const publishViewportWidth = (value: number): void => { state()?.setWidth(value) }
// ── sidebar open (desktop: full column vs icon rail) ──────────────────────

export const sidebarOpen: Accessor<boolean> = () => active()?.sidebarOpenPref.value() ?? true

export const setSidebarOpen = (open: boolean): void => active()?.sidebarOpenPref.set(open)

export const toggleSidebar = (): void => setSidebarOpen(!sidebarOpen())

// ── the phone drawer (the sidebar below the breakpoint) ───────────────────
//
// Not a preference: a drawer is open for one errand and shut by the next tap,
// so nothing stores it. It starts shut, the frame that draws it shuts it when
// it unmounts (`../Frame.tsx`), and crossing to a desktop shuts it
// ({@link publishDesktop}).

/** Is the phone's sidebar drawer open? Always `false` on a desktop. */
export const drawerOpen: Accessor<boolean> = () => state()?.drawer() ?? false

export const setDrawerOpen = (open: boolean): void => { state()?.setDrawer(open) }

/** Put the sidebar where a person can see it: the column on a desktop (out of
 *  its rail), the drawer on a phone. For a control OUTSIDE the sidebar that
 *  opens something IN it — an empty page's `New outline` opening the files
 *  row's path box. */
export const revealSidebar = (): void => {
  if (desktop()) setSidebarOpen(true)
  else setDrawerOpen(true)
}

// ── sidebar width ─────────────────────────────────────────────────────────

/** Live width, clamped to the current viewport. */
export const sidebarWidth: Accessor<number> = () =>
  fitSidebar(active()?.sidebarWidthPref.value() ?? SIDEBAR_DEFAULT_PX, sidebarOpen(), viewportWidth())

/**
 * Set the sidebar width. During a drag pass `{ persist: false }` so every
 * pointermove does not write localStorage (and fire cross-tab storage events);
 * the handle's `onEnd` persists once.
 */
export const setSidebarWidth = (px: number, opts?: SetOptions): void =>
  active()?.sidebarWidthPref.set(clamp(Math.round(px), SIDEBAR_MIN_PX, SIDEBAR_MAX_PX), opts)

/** Put the directory column back to its default width — the palette's
 *  "Reset sidebar width", for keyboard users. */
export const resetSidebarWidth = (): void => setSidebarWidth(SIDEBAR_DEFAULT_PX)
