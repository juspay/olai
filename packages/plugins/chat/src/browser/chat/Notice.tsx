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
 * grows above them up the screen, so a press here first asks the follower to
 * hold the view still while it makes the change (`./follow.ts`'s `hold`). The
 * line stays where it was pressed; after it, the view follows again if its end
 * is still on screen, and offers the way back if the note pushed it off.
 *
 * WHAT THE CHAT BELONGS TO is the host's to say (`./Around.tsx`), off the
 * roster row, and never read from the note's words.
 */
import { Show } from "solid-js"
import { TARGET } from "@olai/ui-primitives/touch.ts"

import { TESTID } from "../../testids.ts"
import { useAbout } from "./Around.tsx"
import { useFollower } from "./follow.ts"
import { noticeKey } from "./folds.ts"
import { useConversationUI } from "./ui.tsx"

export function Notice(props: {
  /** The message the note rode with. */
  readonly entry: string
  /** The note, exactly as olai sent it. */
  readonly words: string
}) {
  const { isUnfolded, toggleFold } = useConversationUI().folds
  const follower = useFollower()
  /** What the chat belongs to, a node or a note, as its host says
   *  (`./Around.tsx`). */
  const about = useAbout()
  const open = () => isUnfolded(noticeKey(props.entry))
  return (
    <div class="mt-1">
      <button
        type="button"
        class={`flex items-center gap-1 rounded-control text-left text-caption text-muted hover:text-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-accent ${TARGET} md:min-h-0`}
        data-testid={TESTID.chatNotice}
        aria-expanded={open() ? "true" : "false"}
        onClick={() => {
          const change = () => toggleFold(noticeKey(props.entry))
          if (follower === null) change()
          else follower.hold(change)
        }}
      >
        <span aria-hidden="true">{open() ? "▾" : "▸"}</span>
        <span>olai told the agent how to use this {about() === "note" ? "note" : "node"}</span>
      </button>
      <Show when={open()}>
        <p class="mt-1 whitespace-pre-wrap text-caption text-muted" data-testid={TESTID.chatNoticeSaid}>{props.words}</p>
      </Show>
    </div>
  )
}
