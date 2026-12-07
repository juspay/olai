/**
 * THE NOW PLUGIN'S STATIC CONTRACT — its word, and the one seat its page
 * offers another plugin.
 *
 * `now.agent-line` is the agent's part of the line under the page's heading:
 * one occupant, handed the item whose chat sorts the page (the note
 * `_olai/Now.md`). The chat plugin fills it with the pieces its own lines draw.
 * With nobody contributing, the page says no agent is set up. The seat is a
 * child of the page's own contribution, so it exists exactly while the page
 * does.
 */
import { location } from "@olai/plugin-api/contracts"
import type { AgentItem } from "@olai/format"
import type { JSX } from "@solidjs/web"

export const name = "dashboard"

/** The note the sorting agent's chat belongs to. */
export const NOTE = "_olai/Now.md"

export interface AgentLineProps {
  /** The item whose chat sorts the page. */
  readonly item: AgentItem
}
export const agentLine = location<(props: AgentLineProps) => JSX.Element>("now.agent-line", "one")
