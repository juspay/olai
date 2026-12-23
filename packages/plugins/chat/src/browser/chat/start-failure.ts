import type { ChatState, NodeAgentRow } from "olai-plugin-chat/wire"

export type StartFailureFacts = Pick<ChatState, "failedStart" | "trouble" | "heldMessages">

/** The reason a chat did not start, or `null` when the state is not that. */
export const failedStartOf = (
  state: StartFailureFacts,
): string | null => state.failedStart && state.trouble !== null ? state.trouble : null

/** The roster row carries the same three facts for an unbound node's composer,
 *  already drawn there and with no reading of its own. */
export const failureFactsOfRow = (
  row: Pick<NodeAgentRow, "failedStart" | "trouble" | "heldMessages"> | undefined,
): StartFailureFacts => ({
  failedStart: row?.failedStart === true,
  trouble: row?.trouble ?? null,
  heldMessages: row?.heldMessages ?? 0,
})

export const startFailureLines = (
  state: StartFailureFacts,
  where: "bound" | "unbound",
): ReadonlyArray<string> => {
  const reason = failedStartOf(state)
  if (reason === null) return []
  const retry = where === "unbound" ? "Start an agent to try again." : "Send a message to try again."
  return [
    `The chat didn't start: ${reason}. ${retry}`,
    ...(state.heldMessages > 0 ? ["A message is waiting to be sent to it."] : []),
  ]
}
