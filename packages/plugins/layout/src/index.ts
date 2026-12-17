import { location } from "@olai/plugin-api/contracts"
import type { BrokenFile } from "@olai/format"
import type { InboxHeld } from "@olai/format"
import type { JSX } from "@solidjs/web"

export const name = "layout"
/**
 * ONE OF THE THREE PLACES the header names: Now, Files and Chats. Layout owns
 * the ids, order, words, memory and drawing; a plugin declares a room's page,
 * what its list holds and how it counts.
 */
export interface Room {
  readonly id: string
  /** Left to right in the header and the phone's bar: Now 10, Files 20, Chats 30. */
  readonly order: number
  readonly label: string
  /** The room's own front address. */
  readonly home: `/${string}`
  /** Is this pane's address (path, query and fragment) this room's? Absent: the room every unclaimed address belongs to. */
  readonly holds?: (href: string) => boolean
  /** The room's list: drawn beside its pages on a desktop, never beside its `home`, which is the list as a page. */
  readonly List?: () => JSX.Element
  /** The picture over the label in the phone's bar. */
  readonly Glyph: () => JSX.Element
  /** How many things here need a person; 0 or absent draws nothing. Read reactively. */
  readonly count?: () => number
  /** What a screen reader hears instead of the bare label, e.g. "Chats, 2 need you". */
  readonly said?: () => string | undefined
  /** Facts for a scenario, spread on the word and on the phone's button. */
  readonly data?: () => Readonly<Record<`data-${string}`, string>>
}
export const rooms = location<Room>("layout.rooms")
/** Transitional notebook inputs, removed as content readings become services.
 * The contract imports no sidebar implementation. */
export interface SidebarProps {
  readonly Resize:()=>JSX.Element
  readonly foot?: JSX.Element
  readonly open: boolean
  readonly onClose: () => void
}
export interface SidebarSeat {
  readonly Sidebar: (props: SidebarProps) => JSX.Element
  readonly Rail: () => JSX.Element
}
export const sidebar = location<SidebarSeat>("layout.sidebar", "one")

/** Where a tool's door is drawn: the desktop bar (`header`), the foot of the
 *  desktop health popover (`health`), or the phone drawer's foot (`closet`). */
export type ToolWhere = "header" | "health" | "closet"

/** Application tools can be drawn in the header or mobile directory footer.
 * Placement is shell policy; each entry owns its own controls and child seats.
 * `desktop` says which desktop seat the entry asks for, in the seats' own
 * words: the bar itself (`header`, the default) or the foot of the health
 * popover (`health`), for a door that is read occasionally rather than reached
 * for by habit. */
export interface LayoutTool {
  readonly body: (props: { readonly where: ToolWhere }) => JSX.Element
  readonly headerOrder: number
  readonly closetOrder: number
  readonly mobileWithoutSidebar?: boolean
  readonly desktop?: Exclude<ToolWhere, "closet">
}
export const tools = location<LayoutTool>("layout.tools")

import { serviceTag } from "@olai/plugin-api/contracts"
import type { Accessor } from "solid-js"
import type { SetOptions } from "@olai/web/client/preference.ts"
/**
 * WHAT THIS DEPLOYMENT CALLS ITSELF, and how long it has been up.
 *
 * Both are one reading of one procedure (`app.get`), asked and re-asked by the
 * layout row's `deployment` component. `started` is BESIDE `called` rather than
 * on a second key because it is the same answer: a row that wants the uptime
 * and a row that wants the name are asking the same question of the same
 * activation.
 *
 * `startedAt` used to reach `olai-plugin-layout`'s own uptime readout, and
 * `calledApp` reached `olai-plugin-chat`'s notification title, through a module
 * variable in `@olai/web`'s `client/named.ts` — a live value on a general
 * package's door, installed by this row and read by another with nothing
 * declared (the Cordis audit's §12).
 */
export const deployment = serviceTag<{
  readonly called: Accessor<string | undefined>
  /** When this serve started, as the format's own stamp — `undefined` until
   *  the first answer lands. */
  readonly started: Accessor<string | undefined>
}>("layout.deployment")

/** Optional capability status can hold its content while initial data arrives,
 * and render its own diagnosis. Layout knows neither files nor domain errors. */
export const contentStatus = location<{readonly ready:()=>boolean;readonly Message:()=>JSX.Element}>("layout.content-status")

export const overlays = location<(props:{readonly toggleDirectory:()=>void})=>JSX.Element>("layout.overlays")

/**
 * THE PHONE'S THUMB BAR — a row of doors pinned to the bottom of a handset,
 * where a thumb already is.
 *
 * Drawn below the breakpoint only, and only while somebody is in it and no
 * page in front asks to be drawn without it (`Shell`'s `withoutThumbs`); a
 * desktop has the sidebar's column for every one of these doors and draws no
 * bar. Each
 * entry is a plugin's own face (`./contracts/Thumb.tsx` is the shape they
 * share), ordered by `order` rather than by who registered first. While the
 * bar is drawn the frame publishes `--height-bottom-chrome` so a page's
 * bottom clearance and a sticky composer keep clear of it
 * (`./contracts/clearance.ts`).
 */
export interface Thumb {
  readonly order: number
  readonly body: () => JSX.Element
}
export const thumbs = location<Thumb>("layout.thumbs")

/**
 * THE SHELL'S GEOMETRY, as a row that draws inside it reads it.
 *
 * Several rows want some of this: whether the viewport is at the desktop
 * breakpoint, whether the directory column is a column or a rail, and how
 * wide it is. Every one of them used to reach a module signal in `./layout/prefs.ts`
 * or `./layout/media.ts` — declared doors carrying live state — so none of them
 * declared a dependency on the shell, none of them stopped asking when it left,
 * and a serve with no layout row answered every question with a default that
 * reads exactly like an answer (the audit's §2 and §12).
 *
 * ## What it is NOT
 *
 * It is not the bar. `Bar` is the chrome's three facts about ONE PLACE — the
 * pill's classes, its breakpoint, its popover — and a row that draws a readout
 * up there names it. This is the shell's geometry, which is what a row drawing
 * a PAGE wants and is a different question; `desktop` is on both
 * because it is one media query and the two callers are asking it about
 * different things.
 *
 * It carries no `set` for the viewport and none for the breakpoint: those are
 * the window's answers, and this row is the one that listens for them.
 *
 * ## Absence
 *
 * A consumer names this on a COMPONENT of its own, never on its row: content
 * runs under another layout entirely (`olai-plugin-test-layout`,
 * `alternate_layout.feature`), so a row that waited for this one would be a row
 * that could not. With no shell mounted the readings answer what they have
 * always answered — a phone-width viewport and an open sidebar —
 * and the presses do nothing.
 */
export interface Shell {
  /** Is the viewport at the phone/desktop split? */
  readonly desktop: Accessor<boolean>
  /** Is this a THUMB DEVICE — a primary pointer that is coarse and cannot
   *  hover, a phone or a tablet? What a field's Return key and its type size
   *  answer to: such a device types on a keyboard drawn over the page, with
   *  no Shift beside its Return. */
  readonly thumb: Accessor<boolean>
  readonly sidebarOpen: Accessor<boolean>
  readonly setSidebarOpen: (open: boolean) => void
  readonly toggleSidebar: () => void
  /** Put the sidebar in view — the column out of its rail on a desktop, the
   *  drawer on a phone — for a control outside it that opens something in it
   *  (an empty page's `New outline` opening the files row's path box). */
  readonly revealSidebar: () => void
  /** Live width, clamped to the current viewport. */
  readonly sidebarWidth: Accessor<number>
  readonly setSidebarWidth: (px: number, opts?: SetOptions) => void
  /** Put the directory column back to its default width — the palette's
   *  command. */
  readonly resetSidebarWidth: () => void
  /**
   * A PAGE DRAWN WITHOUT THE PHONE'S THUMB BAR, for as long as it is in front
   * — the chat's own page, whose foot is its box. Read in a tracking scope;
   * handed whether the page is in front, it claims, and its answer is the
   * release, which belongs to whatever owns the page (an effect's cleanup).
   * While any claim is in front the bar is not drawn and the room every page
   * keeps for it (`--height-bottom-chrome`) is nought.
   */
  readonly withoutThumbs: Accessor<(front: Accessor<boolean>) => () => void>
}
export const shell = serviceTag<Shell>("layout.shell")
