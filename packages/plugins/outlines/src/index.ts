/**
 * WHAT THIS ROW OWNS IN A TAB — the state a consumer that names
 * {@link browserState} is handed.
 *
 * IT USED TO BE `Record<string, never>`, and the emptiness was the defect: the
 * row announced "my browser state is ready" on a service carrying nothing,
 * while the undo stack, the page readings and the two drag registers went into
 * module variables beside it. Cordis saw the announcement and none of the
 * consumers (the audit's §2).
 *
 * THE TYPES ARE `import type`, and every one of them is this package's own —
 * so this door names the shapes without pulling a line of the row's
 * implementation onto anybody's graph. `@olai/bundle`'s fence walks what a
 * contract door actually EVALUATES (`scanImports` elides a type-only import),
 * which is the difference between naming a shape and reaching for a value.
 */
import { serviceTag, location } from "@olai/plugin-api/contracts"
export { name } from "./name.ts"

import type { Undo } from "@olai/edit-history/undoing.ts"
import type { Client } from "./client.ts"
import type { References } from "./contracts/references.ts"
import type { Air } from "./browser/drag/air.ts"
import type { Fields } from "./browser/drag/fields.ts"
import type { Readings } from "./browser/reading.tsx"
export interface OutlinesBrowser {
  /** This row's sibling client, on whichever wire is current. */
  readonly client: () => Client
  /** The editor history a keystroke and a `•••` verb share. */
  readonly undo: Undo
  /** The standing page readings this tab has open. */
  readonly readings: Readings
  /** The two drag registers — what is under the pointer, and where a drop
   *  would land. */
  readonly fields: Fields
  readonly air: Air
  /** ...and this row's naming of a node, which is also offered on its own key
   *  for the one consumer in another package (`./contracts/references.ts`). */
  readonly references: References
  /** The document-level socket this row's overlays hang from, minted and
   *  removed with the activation (`./browser/overlay.ts`). */
  readonly overlay: () => HTMLDivElement
}
export const browserState = serviceTag<OutlinesBrowser>("outlines.browser-state")

import type { DayEntry, PageReading } from "@olai/format"
import type { JSX } from "@solidjs/web"
export interface DatedRowProps { readonly dated: DayEntry; readonly trail: "over" | "under"; readonly pill?: string }
export const datedRows = location<(props: DatedRowProps) => JSX.Element>("outlines.dated-row", "one")
/** WHAT A DATED ROW CAN DO, where the host draws its own row and wants only
 *  the verbs: the waiting mark and the `•••`, about the node the entry
 *  situates, hung on the element the host drew it as. The Agenda part on the
 *  Now page draws its rows with the widget kit's line of time and fills the
 *  kit's one control seat with this (`./browser/DatedControl.tsx`).
 *
 *  WHAT THE READING IS FOR is one seam along: the `•••`'s **Wait for…** panel
 *  draws what the ids this node points at are CALLED, and a host hands that
 *  table over by wrapping what it draws in {@link pageReadings} — once for
 *  its whole list rather than once per row. */
export interface DatedControlProps {
  readonly dated: DayEntry
  readonly row: () => HTMLElement | undefined
}
export const datedMenus = location<(props: DatedControlProps) => JSX.Element>("outlines.dated-menu", "one")
import type { Shown } from "@olai/format"
import type { Drawn } from "./contracts/page.ts"
export interface PageBodyProps { readonly page: Shown; readonly drawn: Drawn; readonly held: Drawn; readonly today: string }
export const pageView = location<(props: {readonly render: (props: PageBodyProps) => JSX.Element}) => JSX.Element>("outlines.page-view", "one")
export interface TitleProps { readonly title: string; readonly from: string; readonly needles?: ReadonlyArray<string>; readonly links?: boolean }
export const titles = location<(props: TitleProps) => JSX.Element>("outlines.title", "one")
/**
 * THE READING A HOST'S OWN PAGE CAME OUT OF, around everything it draws from
 * it.
 *
 * A pane hands its descendants what its page's ids are CALLED
 * (`./browser/reading.tsx`): a title that is nothing but an address is drawn
 * as the page it names out of that table, and the `•••`'s **Wait for…** panel
 * names what a node already points at out of it. A host that composes its own
 * page — the Agenda part on the Now page — has the reading and no pane, so it
 * wraps what it draws in this ONCE: the table is derived per reading, and a
 * provider per row would copy every name for every row.
 *
 * A host that wraps nothing draws rows that name no ids, which is what a list
 * with no reading behind it honestly holds.
 */
export interface ReadingProps { readonly page: () => PageReading | undefined; readonly children: JSX.Element }
export const pageReadings = location<(props: ReadingProps) => JSX.Element>("outlines.reading", "one")
import type { Meaning } from "@olai/format"
import type { Route } from "olai-plugin-navigation/contract"
/** Capabilities contribute only the meanings whose destinations they own. */
export const propertyRoutes = location<(meaning: Meaning) => Route | undefined>("outlines.property-route")
