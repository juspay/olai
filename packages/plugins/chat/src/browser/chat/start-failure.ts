import type { ChatState } from "olai-plugin-chat/wire"

/** The reason a chat did not start, or `null` when the state is not that. */
export const failedStartOf = (
  state: Pick<ChatState, "failedStart" | "trouble">,
): string | null => state.failedStart && state.trouble !== null ? state.trouble : null

export const startFailureLines = (
  state: Pick<ChatState, "failedStart" | "trouble" | "heldMessages">,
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
