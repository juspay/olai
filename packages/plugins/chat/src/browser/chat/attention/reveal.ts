import type { Router } from "olai-plugin-navigation/routing"
import { agentReadings } from "../../agents/reading.ts"
import { newestNeeding } from "../../agents/chats-order.ts"
import { focusAgent } from "../../agents/focus.ts"

/** A PRESS ON A "NEEDS YOU" NOTIFICATION, two questions kept apart.
 *
 *  WHICH CHAT: of the chats waiting on an answer, the one that asked most
 *  recently (`newestNeeding`): each banner names its own conversation, and the
 *  newest is the one a person has just been shown. `Cmd`/`Ctrl` + `J` is a
 *  different job, walking the waiting chats in the list's order after the one
 *  in front (`../../agents/focus.ts`'s `goToNextNeeding`).
 *
 *  WHERE IT LANDS: the chat's place, by the rule — `focusAgent`, which brings
 *  its tab forward or opens the pair in one of its own (in place on a phone or
 *  with tabs off), and marks it visited.
 *
 *  What is left here is the half the landing cannot do: `reveal`, held by
 *  `../../agents/reading.ts` until the conversation is drawn, puts the question
 *  on screen; and with nothing waiting — answered in another tab between the
 *  banner and the press — the window the press focused puts the caret in the
 *  conversation already drawn. */
export const createReveal = (router: Router) => {
  return () => {
    const held = agentReadings()
    if (held === undefined) return
    const first = newestNeeding(held.agents.rows())
    if (first === undefined) {
      held.focusConversations()
      return
    }
    focusAgent(router, first)
    held.reveal(first.id)
  }
}
