/**
 * What a conversation has STANDING — its plan, its tools, what it still has
 * out, and what may ring it — as one block, because where that block goes is
 * one decision.
 *
 * Each strip argues for itself that it is "above the scroll and never carried
 * away by it" ({@link ./Roster.tsx}, {@link ./Watching.tsx}). In a fold that is
 * true of wherever they are drawn: the transcript is the only thing that
 * scrolls. On a node page they are in the pane's pinned head, and on a phone's
 * chat page under the pinned name. On a desktop chat page they are inside the
 * panel **Model & controls** opens above the box
 * (`../agents/ChatPage.tsx`, `../agents/AgentLine.tsx`), so a reader at the
 * newest line reaches them from the one button on the status bar.
 *
 * THE STRIPS ARE MOUNTED ONLY WHILE THEIR PANEL IS UP: the panel is unmade
 * when it shuts, so a strip's own clock and picker live exactly as long as a
 * person is looking at them.
 */

import { Plan } from "./Plan.tsx"
import { Roster } from "./Roster.tsx"
import { Standing } from "./Standing.tsx"
import type { Chat } from "./state.ts"
import { Watching } from "./Watching.tsx"

export function Strips(props: { readonly chat: Chat }) {
  // ...AND STANDING LAST, because it is the one line the per-conversation marks
  // share: sleep first on it, the wake faces after ({@link ./Standing.tsx}
  // argues why the two are items of one bar rather than a strip each).
  return <><Plan chat={props.chat} /><Roster chat={props.chat} /><Watching chat={props.chat} /><Standing chat={props.chat} /></>
}
