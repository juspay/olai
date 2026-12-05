/**
 * WHAT THIS ROW OWNS IN A TAB — the state a consumer that names
 * {@link browserState} is handed.
 *
 * IT WAS `Record<string, never>`: a service announcing "my browser state is
 * ready" and carrying nothing, while the document collection, the editor
 * history and this row's own client sat in module variables beside it. Cordis
 * saw the announcement and none of the consumers, which is the audit's §2 —
 * and `olai-plugin-outlines` names this key to draw a document's property run,
 * so the emptiness was crossing a package wall as well.
 *
 * THE TYPES ARE `import type` and every one is this package's own, so this door
 * names the shapes without pulling a line of the row's implementation onto
 * anybody's graph.
 */
import { serviceTag } from "@olai/plugin-api/contracts"
export { name } from "./name.ts"

import type { Undo } from "@olai/edit-history/undoing.ts"
import type { Client } from "./client.ts"
import type { Documents } from "./browser/document/documents.tsx"
export interface MarkdownBrowser {
  /** This row's sibling client, on whichever wire is current. */
  readonly client: () => Client
  /** The open documents this tab holds, and their drafts. */
  readonly documents: Documents
  /** The editor history a document's keystrokes go on — this row's own, and
   *  deliberately not the outline's. */
  readonly history: Undo
  /** ...and what this row does with a document another row minted, which is
   *  also offered on its own key for the one consumer in another package
   *  ({@link documentEditing}). */
  readonly editing: DocumentActions
}
export const browserState = serviceTag<MarkdownBrowser>("markdown.browser-state")
import { location } from "@olai/plugin-api/contracts"
import type { JSX } from "@solidjs/web"
import type { Route } from "olai-plugin-navigation/contract"
export const documentBodies = location<(props: {readonly file: string}) => JSX.Element>("markdown.body", "one")
/**
 * WHAT A ROW THAT MINTS A DOCUMENT DOES WITH THE ANSWER — open it, in the
 * router the caller is looking at.
 *
 * The journal's day page mints a note and has to hand the file somewhere; where
 * a new document is opened, and what an open editor does with it, is this row's
 * business and not the journal's.
 *
 * ## The signal beside this tag is gone, and that is the phase
 *
 * There was a `createSignal` here holding the live value, a `useDocumentActions`
 * reading it and a `holdDocumentActions` this row's activation called — so the
 * value crossed to `olai-plugin-journal` as a module variable while the SERVICE
 * next to it carried nothing. Cordis saw no consumer, nothing was reported
 * `waiting`, and the day page's own guard (`useDocumentActions() === actions`,
 * re-read after the round trip) was the only thing standing between a departed
 * row and a write into it (the audit's §2 and §12).
 *
 * The journal declares this key on a component of its own now and holds it
 * there. The guard survives — a round trip can outlive an activation whatever
 * carries the value — and what changed is that the dependency is declared, the
 * withdrawal is the runtime's, and the button is drawn or not drawn by the
 * journal's own reading of a service it named.
 */
/** `land` is handed the made document's route: where it opens is the
 *  caller's (a day note stays in the pane that asked for it). */
export interface DocumentActions { readonly openCreated: (file: string, land: (route: Route) => void) => void }
export const documentEditing = serviceTag<DocumentActions>("markdown.editing")
import type { ReferrerMemory } from "@olai/ui-primitives/referrer-memory.ts"
/** THE REFERRERS SECTION'S OPEN-STATE MEMORY, as this plugin's activation
 *  mints it — ONE service for every page that draws the shared section, which
 *  is this row's own document page, the outline page that draws a node's
 *  backlinks, and the four body-page hosts. OFFERED behind this key for the
 *  activation's whole scope and withdrawn with it (`../browser.tsx` mints it
 *  in its `createRoot` and offers it here), so a consumer that names it is
 *  seen `waiting` until it is held. The outline's backlinks and the body-page
 *  hosts name it in a component of their own `needs`; the value leaves this
 *  package only as the declared service, never as a module variable
 *  (`@olai/ui-primitives/held.ts`'s three rules). */
export const referrerMemory = serviceTag<ReferrerMemory>("markdown.referrer-memory")
import type { Custom, PageReading } from "@olai/format"
import type { Accessor } from "solid-js"
export interface PropertiesProps { readonly custom: Custom; readonly from: string; readonly reading: Accessor<PageReading | undefined> }
export const properties = location<(props: PropertiesProps) => JSX.Element>("markdown.properties", "one")

/**
 * THE LINE AT THE TOP OF A NOTE — the one row a document page keeps for
 * something that is about the note as a whole, drawn under the path and the
 * row of verbs (*Edit*, *Delete…*) and above the properties.
 *
 * WHAT IS IN IT IS NOT THIS ROW'S. Today it is a chat: the agent's mark, how
 * it stands and the way into the conversation beside the page. This package
 * knows none of that and never will — it declares the PLACE and the one thing
 * the occupant is told, WHICH NOTE it is over, exactly as {@link properties}
 * declares the place a richer property drawer fills. What that note is CALLED
 * is the occupant's own question, because the occupant is also what names it
 * everywhere else — a chat is named by one rule wherever it is named, and a
 * second word handed in here is how `README` ends up on a line whose page,
 * row and tab all say the folder. With nothing contributed there is no line
 * and the page is whole, which is also what *chat switched off* looks like.
 */
export interface NoteLineProps {
  /** The note the page is drawing, root-relative. */
  readonly path: string
}
export const noteLine = location<(props: NoteLineProps) => JSX.Element>("markdown.note-line", "one")
