/** The seven server-owned node-agent standings, and their one presentation.
 * Lifecycle is per node, so this module does not derive it from the foreground
 * chat cell; it only decides how the wire's answer looks. */

import type { AgentStanding, NodeAgentRow } from "olai-plugin-chat/wire"
import type { Conversing } from "../../sessions.ts"
import { awake, NEEDS_YOU_DOT } from "../../attention.ts"

export type Standing = AgentStanding

/**
 * ONE ROW, as everything in the browser reads it: the wire's row plus the ONE
 * fact derived from it rather than drawn by the server.
 *
 * `unread` is computed where the roster is MINTED (`./answered.tsx`) out of the
 * pair of instants the wire carries, by chat's one predicate for it
 * ({@link ../../attention.ts}'s `unreadOf`) — so the sidebar row, the tab strip
 * and the acknowledgement circuit all read one boolean that was decided once,
 * and the roster's own identity (`rows()`) moves when it moves.
 */
export type Row = NodeAgentRow & { readonly unread: boolean }

/** Whether a chat row has a conversation to read — a session, or an open its
 *  agent stopped at sign-in. A chat row without one is still its place's door:
 *  its start was refused, and the next send starts on it. */
export const talking = (row: Pick<NodeAgentRow, "session" | "unopened"> | undefined): boolean =>
  row !== undefined && (row.session !== null || row.unopened === true)

/** The conversation a row has to send into: a session, from an open that was
 *  not refused. */
export const conversingOf = (row: Pick<NodeAgentRow, "engine" | "session" | "unopened">): Conversing | null =>
  row.session === null || row.unopened === true ? null : { agent: row.engine, session: row.session }

/** ...while it is awake: the chats the activation leases (`./reading.ts`),
 *  the quick send lists (`./say.tsx`) and wear a **Say** button. */
export const sendable = (row: Pick<NodeAgentRow, "engine" | "standing" | "session" | "unopened">): boolean =>
  awake(row.standing) && conversingOf(row) !== null

/** ...AND A CHAT ASLEEP: it has a session and is not awake — what the quick
 *  send box's hint counts as "not offered" (`./say.tsx`). Not the complement
 *  of {@link sendable}: an asleep chat whose last open was refused is still
 *  a chat asleep. */
export const asleepChat = (row: Pick<NodeAgentRow, "standing" | "session">): boolean =>
  !awake(row.standing) && row.session !== null

/** WHEN A CHAT WAS LAST HEARD: the line it last said, or else when its row
 *  was last edited. The fold's order (`./chats-order.ts`) and a row's "ago"
 *  (`./Agents.tsx`) both read it. */
export const lastHeard = (row: Pick<NodeAgentRow, "said" | "changed">): string | undefined => row.said?.at ?? row.changed

/**
 * ...AND IS IT HOLDING A SEAT — which is a different question, by exactly one
 * standing.
 *
 * `gone` is a node whose PROCESS died while its scope is still open: the
 * server only says `gone` for a node the scheduler still has a slot for
 * (`server/agents.ts`'s `standingOf`), and that slot is one of the eight
 * `room()` counts. So a stopped agent is holding a seat that nothing will
 * reap on its own — a dead process is not quiet, it is simply not running —
 * and it is the one row where putting a chat to sleep costs nothing at all.
 * The verbs ask THIS question (`../verbs.tsx`, `./AgentPalette.ts`); a row
 * that never had a seat (`asleep`, `unbound`) answers no to both.
 */
export const seated = (standing: Standing): boolean => awake(standing) || standing === "gone"

/** What each standing is called, how it is painted, and what it means. One table
 *  is read by every face that says HOW AN AGENT STANDS — the Chats row's dot
 *  and its mark on the folded strip, the aside on the outline row, the palette
 *  row's hint. The dot is drawn for a chat holding a seat and for no other
 *  (`./Agents.tsx`: a sleeping chat is a thing that is there, not a thing that
 *  is doing something). A row carries its standing as `data-standing` whatever
 *  it draws.
 *
 *  THE HALO ON THE TWO BUSY STANDINGS IS NOT DECORATION. Working and idle are
 *  the same `done` dot, and for a year the ONLY thing between them was the
 *  pulse — which is motion, and motion is a thing a reader is allowed to turn
 *  off (`@olai/appearance/chrome.css` stills it for the whole app). A cue that
 *  a preference can delete is a cue that stops being told to the reader who
 *  needed it most, so the fact is drawn twice: a ring that is there whatever
 *  the reader asked for, and a pulse on top of it for whoever is happy to
 *  watch things move. `doing` is not available to say it with — it is the
 *  needs-you dot, and two standings one colour apart from nothing is the bug
 *  this paragraph is about.
 *
 *  AND THE HALO IS AN `outline`, NOT A `ring`, WHICH IS THE SAME ARGUMENT ONE
 *  PREFERENCE FURTHER ON. Tailwind's `ring-*` compiles to a `box-shadow`, and
 *  Windows High Contrast removes box-shadows outright — so a halo spelled that
 *  way would have been a cue the reduced-motion reader keeps and the
 *  forced-colours reader loses, which is the identical failure in a different
 *  preference. An `outline` is recoloured from the system palette and kept.
 *  It draws in the same two pixels immediately outside the dot.
 *
 *  `olai-tone-dot` is on every FILLED standing for the same reason the halo
 *  changed: a disc painted in `bg-done` or `bg-alarm` is flattened to the
 *  page's own `Canvas` there and stops being a dot at all. The rule that
 *  repaints it lives in `@olai/ui-primitives/all.css`; `unbound` needs none of
 *  it, because a hollow dot is a border and borders are forced rather than
 *  deleted. */
export const LOOK: Record<Standing, { readonly dot: string; readonly label: string; readonly detail: string }> = {
  "needs-you": {
    dot: NEEDS_YOU_DOT,
    label: "Needs you",
    detail: "Waiting for your answer",
  },
  working: {
    dot: "olai-tone-dot bg-done outline-2 outline-done/35 animate-pulse",
    label: "Working…",
    detail: "Working on a reply",
  },
  waking: {
    dot: "olai-tone-dot bg-done outline-2 outline-done/35 animate-pulse",
    label: "Starting…",
    detail: "The agent is starting",
  },
  idle: {
    dot: "olai-tone-dot bg-done",
    label: "Idle",
    detail: "Ready for your next message",
  },
  gone: {
    dot: "olai-tone-dot bg-alarm",
    label: "Not running",
    detail: "The agent stopped",
  },
  asleep: {
    dot: "olai-tone-dot-quiet bg-muted/40",
    label: "Asleep",
    detail: "Saved. Open it to continue.",
  },
  unbound: {
    dot: "border border-muted/60",
    label: "No agent",
    detail: "No chat here yet",
  },
}
