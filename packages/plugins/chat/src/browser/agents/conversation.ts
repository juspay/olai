import { useMaybeRouter, useShown } from "olai-plugin-navigation/routing"
import type { Accessor } from "solid-js"
import { agentReadings } from "./reading.ts"
import { createConversation } from "./conversation-reading.ts"

/** The page acquires from the declared chat activation; its owner releases
 * the lease, while retained drafts remain with that activation. A fold's own
 * `shown` is whether it is open; whether its tab is in front is the router's. */
export const createNodeConversation = (node: Accessor<string>) => {
  const shown = useShown()
  return createConversation(agentReadings, node, shown, useMaybeRouter()?.shown ?? shown)
}
