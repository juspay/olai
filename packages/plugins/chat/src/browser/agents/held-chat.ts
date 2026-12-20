/**
 * THE HELD CONVERSATION, leased — read by every face that shows a chat it is
 * not the reader of: the quick send box (`./say.tsx`) and a link's preview
 * card (`../LinkPreview.tsx`).
 *
 * Chat's activation keeps the conversation of every awake chat loaded by its
 * kept address (`./reading.ts`'s `keptAddress`; what the server does for one
 * is `../../wire/session.ts`'s `PanelAddress`). A lease here takes the same
 * key the activation holds it by, so it is that object again, not a second
 * subscription, and asks nothing of its own. A sleeping chat holds nothing,
 * and a face over one says so rather than asking.
 *
 * What both faces then draw from it, the last two turns, is read here too
 * (`heldTurns`), once, so the two cannot drift in how they hold still.
 */
import { createMemo, untrack, type Accessor } from "solid-js"
import { sameList } from "@olai/web/client/same.ts"
import type { Conversing } from "../../sessions.ts"
import type { Chat } from "../chat/state.ts"
import type { Roster } from "./answered.tsx"
import { keptAddress, type AgentReadings } from "./reading.ts"
import { conversingOf } from "./roster.ts"
import { lastTwoTurns, type LastTwoTurns } from "./say-line.ts"

/** The conversation a chat has to send into, while it has one. */
export const conversingAt = (agents: Roster, key: string): Conversing | null => {
  const row = agents.at(key)
  return row === undefined ? null : conversingOf(row)
}

const samePair = (a: Conversing | null, b: Conversing | null) => a?.agent === b?.agent && a?.session === b?.session

/** The held conversation of the chat at `key`, leased for as long as the
 *  calling owner stands. */
export const leaseChat = (readings: Accessor<AgentReadings | undefined>, agents: Roster, key: string): Accessor<Chat | null> => {
  const pair = createMemo(() => conversingAt(agents, key), { equals: samePair, name: "held.pair" })
  return createMemo(() => {
    const held = readings()
    const to = pair()
    return held === undefined || to === null ? null : untrack(() => held.conversation(keptAddress(to), to))
  }, { name: "held.chat" })
}

/** THE SAME TURNS ARE NOT NEWS. The turns read every row's kind, and a reply
 *  being written replaces its row on every streamed chunk, so the reading
 *  re-runs per chunk and mints the same keys afresh. Compared by value, the
 *  faces over it re-run only when a row joins or leaves the last two turns. */
const sameTurns = (a: LastTwoTurns, b: LastTwoTurns) => a.earlier === b.earlier && sameList(a.keys, b.keys)

/** The last two turns of a held chat (`./say-line.ts`'s `lastTwoTurns`), for
 *  as long as the calling owner stands; `spoken` keeps only what was said. */
export const heldTurns = (chat: Chat, spoken = false): Accessor<LastTwoTurns> =>
  createMemo(() => lastTwoTurns(chat.rows(), (key) => chat.entry(key)()?.kind, chat.earlier(), spoken),
    { equals: sameTurns, name: "held.turns" })
