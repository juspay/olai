/**
 * WHICH CONVERSATIONS NEED A PERSON, as another row reads it — a static door
 * with no live value in it.
 *
 * The row publishes its roster as `chat.state` (`./browser.tsx`); this is the
 * key a consumer names it by, and the narrow shape that consumer may read: the
 * rows, the one fact about what a person has and has not read, and the local
 * folds. The browser's own `Roster` is wider and is not imported here, so a
 * consumer's walk through this door reaches no live module.
 *
 * A consumer reads who needs a person and what nobody has read through this
 * door. What counts as "this page is that conversation" is {@link isCurrent} —
 * the same predicate the Chats section lights a row with — so the two cannot
 * disagree.
 *
 * ## WHY `unread` IS A CONJUNCTION AND NOT TWO INSTANTS ON THE WIRE
 *
 * A row carries `said.at` and `seen`, and every reader could compare them
 * itself. Two readers that did would be two definitions of one word, and the
 * day one of them gains a clause — a grace period, a rule about a conversation
 * whose line was heard while it was on screen — two faces would be drawing
 * different facts off the same row. So the comparison is made ONCE, by
 * {@link unreadOf}, and what crosses this door is the answer.
 */
import type { Accessor } from "solid-js"

import { serviceTag } from "@olai/plugin-api/contracts"
import type { Route } from "olai-plugin-navigation/routes"

import type { AgentStanding, NodeAgentRow } from "./wire/agents.ts"

/** One row of the roster, as far as a page's reader needs it. */
export interface AttentionRow {
  readonly id: string
  readonly file: string
  /** WHICH OF THE TWO THINGS THIS CHAT IS ABOUT — a node or a note. Carried
   *  rather than read back out of the key, so {@link Attention.isCurrent} and
   *  every face that draws a row ask one source. */
  readonly kind: "node" | "note"
  readonly standing: AgentStanding
  /** Whether its agent has said something since anybody last looked at the
   *  conversation — the one fact every face that marks an unread conversation
   *  reads, so that none of them derives it for itself. */
  readonly unread: boolean
}

/**
 * WHETHER A CONVERSATION HAS SAID SOMETHING NOBODY HAS SEEN — the whole of the
 * word, in one place.
 *
 * `said.at !== seen` rather than a comparison of instants: the two are the same
 * STRING when the line has been acknowledged and different strings otherwise —
 * including the `null` of a conversation nobody has looked at since it was
 * heard — so equality is exact, needs no clock, and cannot be off by a
 * millisecond of parsing.
 *
 * A ROW WITH NO LINE IS NEVER UNREAD, which is the case that keeps this honest:
 * a conversation that has been opened and sat in has nothing to have missed,
 * and `seen` may be absent for a session olai set up before this field existed.
 */
export const unreadOf = (row: Pick<NodeAgentRow, "said" | "seen">): boolean =>
  row.said !== null && row.said.at !== row.seen

export interface Attention {
  readonly agents: {
    readonly rows: Accessor<ReadonlyArray<AttentionRow>>
    /** By a chat's key — a node's id, or `/` and a note's path. */
    readonly at: (key: string) => AttentionRow | undefined
  }
  /** Whether a node's conversation is unfolded on its row, in this tab. */
  readonly folding: { readonly unfolded: (key: string) => boolean }
  /**
   * IS `route` THE PAGE THIS CHAT IS ABOUT — the page in front is its item (a
   * note's note, a node's own page), or, for a node, its outline is in front
   * with the conversation unfolded on its row. Chat's own answer, because
   * which item a page is is a reading only chat's browser half holds
   * (`./browser/agents/here.ts`).
   */
  readonly isCurrent: (route: Route, row: AttentionRow) => boolean
}

export const chatState = serviceTag<Attention>("chat.state")

/**
 * IS THIS AGENT AWAKE — doing something, with a process behind it?
 *
 * FOUR STANDINGS, in the order a person cares about them: it wants you, it is
 * busy, it is starting, it is ready. The Chats list's question and its dot's
 * (`browser/agents/Agents.tsx`) and the lease that keeps a conversation loaded
 * (`browser/agents/reading.ts`) read this door rather than chat's browser half.
 */
export const AWAKE: ReadonlyArray<AgentStanding> = ["needs-you", "working", "waking", "idle"]
export const awake = (standing: AgentStanding): boolean => AWAKE.includes(standing)

/** The paint of the needs-you dot — the one piece of a standing's look read by
 *  the roster (`browser/agents/roster.ts`).
 *
 *  `olai-tone-dot` is not paint: it is the hook that keeps this dot EXISTING
 *  under a forced palette, where `bg-doing` is thrown away and repainted as
 *  the same `Canvas` the page behind it is (`@olai/ui-primitives/all.css`). */
export const NEEDS_YOU_DOT = "olai-tone-dot bg-doing"

/**
 * ... AND THE PAINT OF THE UNREAD DOT, for {@link NEEDS_YOU_DOT}'s reason: a
 * quieter paint for the fact that a conversation has said something nobody has
 * seen. On the Chats row it is the title's weight and no mark at all
 * (`browser/agents/Agents.tsx`), because a list that puts a second dot beside a
 * row's standing says two standings.
 *
 * MUTED, and that is the whole design of the pair. A conversation that needs an
 * answer is asking for something, and an agent that has merely finished talking
 * is not — so the two marks must not be the same mark, and the quieter of the
 * two is the one that is only news.
 */
export const UNREAD_DOT = "olai-tone-dot-quiet bg-muted/60"
