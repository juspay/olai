/**
 * A CHAT PAGE'S ADDRESS, spelled — `/chat/<node id>` or `/chat/<note path>`.
 *
 * Pure, so the server half spells the same address the browser's route
 * grammar does (`./browser/agents/route.ts`), from the one spelling.
 */
import { type AgentItem, spellPath } from "@olai/format"

export const CHAT_PATH = "/chat/" as const

export const chatSpelling = (item: AgentItem): string =>
  item.kind === "node" ? item.id : spellPath(item.path)

export const chatAddressOf = (item: AgentItem): `/${string}` => `${CHAT_PATH}${chatSpelling(item)}`
