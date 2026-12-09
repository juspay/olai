/**
 * THE NOW PLUGIN'S STATIC CONTRACT — its word, and the seats its page and its
 * sidebar entry offer other plugins.
 *
 * `now.agent-line` is the agent's part of the line under the page's heading:
 * one occupant, drawn twice and told which half it is drawing — the agent
 * itself at the head of the line, the way into its chat at the end — and
 * handed the item whose chat updates the page (the note `_olai/Now.md`). The
 * chat plugin fills it with the pieces its own lines draw, and spells that
 * address itself. With nobody contributing, the page names the agent alone
 * and offers no way in. The seat is a child of the page's own contribution,
 * so it exists exactly while the page does.
 */
import { location } from "@olai/plugin-api/contracts"
import { serviceTag } from "@olai/plugin-api/services"
import type { AgentItem } from "@olai/format"
import type { JSX } from "@solidjs/web"

export const name = "dashboard"

/** The note the updating agent's chat belongs to. */
export const NOTE = "_olai/Now.md"

export interface AgentLineProps {
  /** The item whose chat updates the page. */
  readonly item: AgentItem
  /** Which half of the line this is: the agent, or the way into its chat. */
  readonly draws: "agent" | "door"
}
export const agentLine = location<(props: AgentLineProps) => JSX.Element>("now.agent-line", "one")

/**
 * THE CHAT ITSELF, ON THE PAGE — one occupant, handed the item whose chat updates
 * the page (the note `_olai/Now.md`). The chat plugin fills it with the
 * conversation drawn as a fold; with nobody contributing it, or with no chat for
 * the item, the page draws no card and stays the one column it is today.
 *
 * A SEAT OF ITS OWN RATHER THAN A SECOND HALF OF `now.agent-line`: the line is a
 * line under the heading, and this is a card in the page's layout, whose place
 * the page decides by its own width. The page imports nothing of chat's; it
 * hands over the item and draws whatever comes back.
 */
export interface NowChatProps {
  /** The item whose chat updates the page. */
  readonly item: AgentItem
}
export const nowChat = location<(props: NowChatProps) => JSX.Element>("now.chat", "one")

/**
 * A SOURCE'S WHOLE LIST, drawn in place by the plugin that owns it: many
 * occupants, each naming the source it draws by its `key` (the `Attention`
 * entry's) and the word its address takes (`/now/<word>`). The page draws
 * every part, also before an agent is picked, in the lists' order, under the
 * widgets; a source with a part has no line in **Also waiting**. Nothing an
 * agent chose changes a part.
 */
export interface PartProps {
  /** The page was opened through this part's own address: unfold it and
   *  bring it into view. */
  readonly arrived: boolean
  /** The filter in the address, when the address is this part's own. */
  readonly filter: string
  /** Narrow this part: writes the filter into the address of this part. */
  readonly narrow: (filter: string) => void
}
export interface NowPart {
  readonly key: string
  readonly word: string
  readonly Part: (props: PartProps) => JSX.Element
}
export const nowPart = location<NowPart>("now.part", "many")

/**
 * WHAT ANOTHER PLUGIN HANGS ON NOW'S SIDEBAR ENTRY: one occupant. A mark (the
 * chip after the word, the words the row is said with, and the word's own ink
 * and weight), a control beside the row, a body under it. Now draws its row
 * with whatever the seat hands it and knows nothing of what it means; it puts
 * the body away while Now is in front.
 */
export interface EntryMark {
  /** The row said to a reader, e.g. `Now — 3 overdue, 2 due today`; absent is
   *  the plain word. */
  readonly said: () => string | undefined
  /** The word's ink and weight, e.g. `font-medium text-alarm`; `""` is the
   *  row's own. */
  readonly ink: () => string
  /** The chip after the word. */
  readonly Chip: () => JSX.Element
  /** The number on the phone's Now button; `0` draws none. */
  readonly count: () => number
  /** Facts the occupant states about the row, as `data-` attributes on it
   *  and on the phone button (e.g. `{ "data-owed": "overdue" }`). */
  readonly data: () => Readonly<Record<`data-${string}`, string>>
  /** The rail's dot paint, `""` for none. */
  readonly dot: () => string
  /** The control beside the row. */
  readonly Fold: () => JSX.Element
  /** Under the row. */
  readonly Body: () => JSX.Element
}
export const entryMark = location<EntryMark>("now.entry-mark", "one")

/** The address of one of Now's parts, by its word (`./route.ts` parses it
 *  back). A spelling, not a service: it is the same string whether or not the
 *  page is served. */
export const nowPartHref = (word: string): `/now/${string}` => `/now/${word}`

/**
 * NOW IS RUNNING — offered by the Now plugin's browser half for as long as it
 * runs, so a component that `needs` it comes and goes with Now: the journal's
 * part, what it hangs on Now's entry, its **Go to Agenda** row, and chat's
 * half of the line under the page's heading. A contribution to a seat above
 * is made from such a component rather than unconditionally: with Now off the
 * seat is not declared at all, and a contribution left waiting for it reads
 * as a part of the contributing row that never started.
 */
export interface NowRunning {}
export const nowRunning = serviceTag<NowRunning>("dashboard.running")
