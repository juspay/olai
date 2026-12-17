/**
 * THE NOW PLUGIN'S STATIC CONTRACT — its word, and the seats its page and its
 * room offer other plugins.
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

export const name = "now"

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
 * AN ACTION A LINE UNDER **NEEDS YOU** CAN OFFER, at its right: many
 * occupants, each naming the source it acts for by its `key` (the part of the
 * line's run id before the first `:`) and drawing its control for the node
 * `id` (the rest). The page draws every act whose key is the line's.
 */
export interface NowLineAct {
  readonly key: string
  readonly Act: (props: { readonly id: string; readonly refuse: (said: string) => void }) => JSX.Element
}
export const nowLineAct = location<NowLineAct>("now.line-act", "many")

/**
 * WHAT IS IN MOTION ON NOW — one occupant: the chats awake now, drawn by the
 * plugin that owns them with their heading. With nobody contributing there is
 * nothing in motion and the page draws no line of it.
 */
export const nowMotion = location<() => JSX.Element>("now.in-motion", "one")

/**
 * A COUNT OF SOMETHING QUIETLY WAITING — many occupants under **Quiet counts**
 * on Now, each naming its `key` and the words its count is said with. The page
 * draws its own per-list counts first, then every contributed count above zero,
 * ordered by `key`.
 */
export interface NowCount {
  readonly key: string
  /** The words the count is said with, e.g. `captured lines in the Inbox`. */
  readonly said: () => string
  /** How many; `0` draws no line. */
  readonly count: () => number
  /** Where the whole list is, when it has a page. */
  readonly href?: string
}
export const nowCounts = location<NowCount>("now.quiet-count", "many")

/**
 * WHAT ANOTHER PLUGIN HANGS ON NOW'S ROOM: one occupant. The words the room is
 * said with, the number on its badge, and facts for a scenario. Now knows
 * nothing of what they mean.
 */
export interface EntryMark {
  /** The room said to a reader, e.g. `Now, 3 overdue, 2 due today`; absent is
   *  the plain word. */
  readonly said: () => string | undefined
  /** The number on the room's badge; `0` draws none. */
  readonly count: () => number
  /** Facts the occupant states about the room, as `data-` attributes on it
   *  (e.g. `{ "data-owed": "overdue" }`). */
  readonly data: () => Readonly<Record<`data-${string}`, string>>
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
export const nowRunning = serviceTag<NowRunning>("now.running")
