/**
 * THE HELD CONVERSATION, leased — read by every face that shows a chat it is
 * not the reader of: the quick send box (`./say.tsx`) and a link's preview
 * card (`../LinkPreview.tsx`).
 *
 * Chat's activation keeps the conversation of every awake chat loaded by its
 * kept address (`./reading.ts`'s `keptAddress`), which opens and wakes nothing
 * and does not count as somebody reading. A lease here takes the same key the
 * activation holds it by, so it is that object again, not a second
 * subscription: it asks the server nothing, wakes nothing, and keeps nothing
 * awake. A sleeping chat holds nothing, and a face over one says so rather
 * than asking.
 */
import { createMemo, untrack, type Accessor } from "solid-js"
import type { Conversing } from "../../sessions.ts"
import type { Chat } from "../chat/state.ts"
import type { Roster } from "./answered.tsx"
import { keptAddress, type AgentReadings } from "./reading.ts"
import { conversingOf } from "./roster.ts"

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
