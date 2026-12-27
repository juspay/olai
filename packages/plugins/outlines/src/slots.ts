/** Static extension contracts owned by the outlines capability. */
import type { JSX } from "@solidjs/web"
import type { Accessor } from "solid-js"
import { slotContract, type SlotDefinition } from "@olai/plugin-api/slots"

export type RowActions = (node: string) => ReadonlyArray<RowAction>

/**
 * What a plugin hangs on a row's `•••`: one verb, or ONE ENTRY THAT OPENS A
 * CHOICE of verbs ({@link RowChoice}). Core decides where a plugin's entries sit
 * and draws the choice as a submenu; the plugin says only the words, the
 * presses, and which half each belongs to.
 */
export type RowAction = RowVerb | RowChoice

export interface RowVerb {
  /** This plugin's own word for the verb — a testid and a list key, never an
   *  address. Two plugins may spell it the same: what a reader keys the list by
   *  is this beside the plugin's own name, which {@link Hung} carries and this
   *  row deliberately does not repeat. */
  readonly id: string
  /** The words on the row. */
  readonly label: string
  /** Ask this question before running the action. */
  readonly confirm?: string
  /**
   * Does it change the DIRECTORY? A verb that arms a composer, opens a panel or
   * moves this tab says `false` and sits with core's reads; one that writes a
   * property, a record or a file says `true` and sits with core's writes, under
   * the same rule.
   *
   * REQUIRED, with no default, because both answers are ordinary and the wrong
   * one is silent: a default of `false` would put a destructive verb among the
   * reads and a default of `true` would put a harmless one under Trash, and
   * neither would say anything at the moment it was written.
   */
  readonly writes: boolean
  /** Act on the node shown; return a sentence when the action is refused. */
  readonly run: (node: string) => string | void | Promise<string | void>
}

/**
 * ONE ENTRY, SEVERAL WAYS TO DO IT — `Start an agent ›` and its engines. Drawn
 * as a submenu, so a verb that varies by a choice costs the menu one line
 * rather than one per option. The plugin hands its whole choice, however many
 * options it has: core draws a choice of one as that option's press under this
 * entry's label (a submenu with a single entry is a click that asks nothing),
 * and a choice of none as nothing at all.
 */
export interface RowChoice {
  /** This plugin's own word for the entry, as {@link RowVerb.id}. */
  readonly id: string
  readonly label: string
  /** Which half the entry sits in, as {@link RowVerb.writes}. */
  readonly writes: boolean
  /** The options, in the order they are offered. */
  readonly choices: ReadonlyArray<RowVerb>
}

export interface PropEntry {
  readonly key: string
  /** What it says, as ONE string — a list joined by commas, exactly as the
   *  drawer has always drawn it. */
  readonly value: string
  /** ...and its MEMBERS, which is one element for a value that is text. */
  readonly values: ReadonlyArray<string>
  /** A fact the record carries in a field of its own: drawn, never edited. */
  readonly system: boolean
}

export interface BlockChrome {
  /** The key half of the fact line, with the drawer's editor gesture on it. */
  readonly Handle: (props: {
    readonly label: string
    readonly onOpen?: () => void
  }) => JSX.Element
  /** `data-testid` for the fact line — the drawer's contract, spelled once. */
  readonly factId: string
  /** `data-testid` for the value half. */
  readonly valueId: string
}

export interface BlockContext {
  readonly entry: PropEntry
  /** Open this property's editor — `undefined` where the run is read-only, and
   *  then no half of the face is a button. */
  readonly onOpen?: () => void
  readonly chrome: BlockChrome
}

export interface ChipContext extends BlockContext {
  readonly opened: boolean
  readonly onToggle?: () => void
}

export type PropChip = (context: ChipContext) => JSX.Element

export type PropPane = (context: BlockContext) => JSX.Element

export type PropBlock = (context: BlockContext) => JSX.Element

/** A contribution about one node, owned by the row or page drawing it — or by
 *  one CRUMB of the trail above either (`outline.crumb.aside`, which a plugin
 *  fills to mark the ancestors it knows about). */
export type NodeFace = (props: { readonly node: string; readonly record?: string }) => JSX.Element

/**
 * AN OUTLINE PAGE'S ROWS, as a field another plugin may type into at the
 * caret — a plugin that turns something other than keys into words (dictation)
 * draws its control at the corner of the page and types through this. The
 * outline knows nothing about where the words come from: they reach the row
 * being typed in through its own write path, so the idle commit, the write and
 * the undo stack take them as typing.
 */
export interface Typing {
  /** Type at the caret of the row being typed in, after every key already
   *  pressed has been answered: the text, or a function of the text before the
   *  caret that answers it. A row a moment away from being drawn gets it once
   *  its box is there; it never lands in another row. */
  readonly insert: (text: Insertion) => void
  /** Whether a row of this page is open for typing on a page that is shown,
   *  read from the page's editor rather than from focus. */
  readonly held: Accessor<boolean>
}
export type TypingTool = (props: Typing) => JSX.Element
/** Text typed at a caret: the text, or a function of the text before the caret
 *  that answers it. */
export type Insertion = string | ((before: string) => string)

declare module "@olai/plugin-api/slots" {
  interface SlotDefinitions {
    "outline.row.aside": SlotDefinition<NodeFace, "nothing">
    "outline.crumb.aside": SlotDefinition<NodeFace, "nothing">
    "outline.row.fold": SlotDefinition<NodeFace, "nothing">
    "outline.page.head": SlotDefinition<NodeFace, "nothing">
    "outline.page.foot": SlotDefinition<NodeFace, "nothing">
    "outline.row.placement": SlotDefinition<{ readonly inRows: boolean }, "kind">
    "outline.row.chip": SlotDefinition<PropChip, "kind">
    "outline.row.pane": SlotDefinition<PropPane, "kind">
    "outline.row.block": SlotDefinition<PropBlock, "kind">
    "outline.row.action": SlotDefinition<RowActions, "nothing">
    "outline.typing": SlotDefinition<TypingTool, "plugin">
  }
}

export const slotContracts = {
  "outline.row.aside": slotContract<NodeFace>("outline.row.aside", "nothing",
    "A component handed `{ node, record? }`, the row's id and its file, drawn beside a row's title and beside the title of a page zoomed into that row."),
  "outline.crumb.aside": slotContract<NodeFace>("outline.crumb.aside", "nothing",
    "A component handed `{ node, record? }`, drawn beside each link of a breadcrumb trail, including the trail that says where a found result is."),
  "outline.row.fold": slotContract<NodeFace>("outline.row.fold", "nothing",
    "A component handed `{ node, record? }`, the row's id and its file, drawn in a row's body under its title."),
  "outline.page.head": slotContract<NodeFace>("outline.page.head", "nothing",
    "A component handed `{ node }`, the id of the row whose own page it is (`/zoom/#<id>`), drawn at the top of that page; a whole file's page draws none."),
  "outline.page.foot": slotContract<NodeFace>("outline.page.foot", "nothing",
    "A component handed `{ node }`, the id of the row whose own page it is (`/zoom/#<id>`), drawn at the foot of that page; a whole file's page draws none."),
  "outline.row.placement": slotContract<{ readonly inRows: boolean }>("outline.row.placement", "kind",
    "A `{ inRows }` for one of the plugin's own property kinds: `inRows: false` leaves a property of that kind out of the row's properties, for a plugin that draws it somewhere else."),
  "outline.row.chip": slotContract<PropChip>("outline.row.chip","kind",
    "A component for one of the plugin's own property kinds, handed `{ entry, opened, onToggle?, onOpen?, chrome }`, drawn as that property's chip on a row; `entry` holds the property's `key`, `value` and `values`."),
  "outline.row.pane": slotContract<PropPane>("outline.row.pane","kind",
    "A component for one of the plugin's own property kinds, handed `{ entry, onOpen?, chrome }`, drawn in the pane a chip opens; `entry` holds the property's `key`, `value` and `values`."),
  "outline.row.block": slotContract<PropBlock>("outline.row.block","kind",
    "A component for one of the plugin's own property kinds, handed `{ entry, onOpen?, chrome }`, drawn as a block under the row; `entry` holds the property's `key`, `value` and `values`."),
  "outline.row.action": slotContract<RowActions>("outline.row.action","nothing",
    "A function handed a row's id that answers a list of entries for its ••• menu, each `{ id, label, writes, run, confirm? }`, or a group `{ id, label, writes, choices }`; `run` is handed the row's id."),
  "outline.typing": slotContract<TypingTool>("outline.typing", "plugin",
    "A component handed `{ insert, held }`, drawn once per editable page at the bottom-right corner of its pane: `insert` types text, or a function of the text before the caret that answers it, at the caret of the row being typed in, waiting for that row's box when it has none yet; `held` reads whether a row of the page is open for typing while the page is shown."),
} as const
