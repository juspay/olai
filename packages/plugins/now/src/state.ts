/** THE AGENT LINE'S STATE — one answer for the page's line and for a reader outside. */
import type { Now } from "./wire.ts"

export type State = "no-agent" | "pick" | "reading" | "updating" | "failed" | "updated"

export const stateOf = (now: Pick<Now, "engines" | "agent" | "reading" | "updating" | "failed">): State => {
  if (now.engines.length === 0) return "no-agent"
  /** A press is reading its lists, and no update runs yet. */
  const reading = now.reading !== null && now.updating === null
  if (now.agent === null) return reading ? "reading" : "pick"
  return now.updating !== null ? "updating" : reading ? "reading" : now.failed !== null ? "failed" : "updated"
}
