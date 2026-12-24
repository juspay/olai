/**
 * OLAI'S NOTE UNDER A MESSAGE, FOLDED TO ONE LINE — what olai told the agent
 * along with this message (the node's contract on a chat's first message, a
 * reminder later), said in one grey line, and the words themselves one press
 * away.
 *
 * Folded because the note is four paragraphs under a one-line message, and
 * it is olai's, not the person's: drawn open it was most of the first row of
 * every node's chat. While folded its words are not on the page at all, not
 * painted away, the way a machine's row holds back its body (`./Rang.tsx`).
 *
 * A DISCLOSURE LIKE THE TRANSCRIPT'S OTHERS (`./ToolFrame.tsx`'s fold,
 * `./RangeLine.tsx`, the lane door in `./Row.tsx`): a real button holding the
 * whole line, `aria-expanded` saying which way, the mark hidden from a reader
 * so the line's words are its name, a finger's height on a phone. A hold on
 * it lifts nothing: a row's touch carry skips buttons (`./Grip.tsx`).
 *
 * OPEN IS REMEMBERED where the conversation's other folds are (`./folds.ts`):
 * per conversation, in this tab, shared by every drawing of it, gone with its
 * owner. Under its own key, since a machine's row is keyed by the same entry.
 * Nothing about it is sent or saved: what the agent was told is the same
 * whether anybody opened this.
 *
 * IN PLACE WHILE FOLLOWING. A view following the newest words pulls a row that
 * grows above them up the screen, so a press here first tells the follower the
 * reader has left (`./follow.ts`'s `leave`), as a scroll up would, and the way
 * back to the newest words shows. The line stays where it was pressed.
 */
import type { AgentItem } from "@olai/format"
import { Show } from "solid-js"
import { TARGET } from "@olai/ui-primitives/touch.ts"

import { TESTID } from "../../testids.ts"
import { useFollower } from "./follow.ts"
import { noticeKey } from "./folds.ts"
import { useConversationUI } from "./ui.tsx"

export function Notice(props: {
  /** The message the note rode with. */
  readonly entry: string
  /** The note, exactly as olai sent it. */
  readonly words: string
  /** What the chat belongs to, off its roster row: a node, or a note (a
   *  document). */
  readonly about: AgentItem["kind"] | undefined
}) {
  const { isUnfolded, toggleFold } = useConversationUI().folds
  const follower = useFollower()
  const open = () => isUnfolded(noticeKey(props.entry))
  return (
    <div class="mt-1">
      <button
        type="button"
        class={`flex items-center gap-1 rounded-control text-left text-caption text-muted hover:text-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-accent ${TARGET} md:min-h-0`}
        data-testid={TESTID.chatNotice}
        aria-expanded={open() ? "true" : "false"}
        onClick={() => {
          follower?.leave()
          toggleFold(noticeKey(props.entry))
        }}
      >
        <span aria-hidden="true">{open() ? "▾" : "▸"}</span>
        <span>olai told the agent how to use this {props.about === "note" ? "note" : "node"}</span>
      </button>
      <Show when={open()}>
        <p class="mt-1 whitespace-pre-wrap text-caption text-muted" data-testid={TESTID.chatNoticeSaid}>{props.words}</p>
      </Show>
    </div>
  )
}
