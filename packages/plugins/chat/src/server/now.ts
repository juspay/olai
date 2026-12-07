/**
 * WHAT CHAT HANDS THE NOW PAGE — the chats waiting on an answer, then the
 * unread ones, as the `Attention` door's items.
 *
 * Each is named by the rule every Chats row is named by, says which of the two
 * it is, carries when its agent last spoke, and links to its chat page. Nothing
 * a chat said is handed in: no line of a transcript, no question, no answer.
 * The chat that sorts the Now page is left out, since it is the page itself.
 */
import { nodeChatTitle } from "@olai/format"
import type { AttentionItem, AttentionReading } from "@olai/plugin-api/services"
import { NOTE as NOW_NOTE } from "olai-plugin-dashboard/contract"

import { unreadOf } from "../attention.ts"
import { chatAddressOf } from "../chat-address.ts"
import type { NodeAgentRow } from "../wire/agents.ts"

type Row = Pick<NodeAgentRow, "id" | "kind" | "file" | "title" | "standing" | "said" | "seen">

const newestFirst = (a: Row, b: Row): number => (b.said?.at ?? "").localeCompare(a.said?.at ?? "")

const itemOf = (row: Row, waiting: boolean): AttentionItem => ({
  id: row.id,
  label: row.kind === "node" ? nodeChatTitle(row.title) : row.title,
  detail: waiting ? "waiting on your answer" : "unread",
  href: chatAddressOf(row.kind === "node" ? { kind: "node", id: row.id } : { kind: "note", path: row.file }),
  tone: waiting ? "notice" : "quiet",
  ...(row.said === null ? {} : { at: row.said.at }),
  ...(waiting ? { held: true } : {}),
})

export const chatsAttention = (rows: ReadonlyArray<Row>): AttentionReading => {
  const mine = rows.filter((row) => !(row.kind === "note" && row.file === NOW_NOTE))
  const waiting = mine.filter((row) => row.standing === "needs-you").sort(newestFirst)
  const unread = mine.filter((row) => row.standing !== "needs-you" && unreadOf(row)).sort(newestFirst)
  return { items: [...waiting.map((row) => itemOf(row, true)), ...unread.map((row) => itemOf(row, false))] }
}
