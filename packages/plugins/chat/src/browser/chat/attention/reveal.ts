import type { Router } from "olai-plugin-navigation/routing"
import type { Attention } from "../../../attention.ts"
import { agentReadings } from "../../agents/reading.ts"
import { chatsLanding } from "../../agents/landing.ts"
import { reveals } from "../../agents/reveals.ts"
import { goToNextNeeding } from "../../agents/focus.ts"

/** A PRESS ON A "NEEDS YOU" NOTIFICATION, by the human's decision one door
 *  with `Cmd`/`Ctrl` + `J` and the count beside **Chats**: the next chat
 *  waiting on an answer in the list's order after the chat in front, which
 *  may be another chat than the one the banner names, landed in its own tab
 *  or as the pair in one (`../../agents/focus.ts`'s `goToNextNeeding`), which
 *  marks it visited. What is left here is the half the landing cannot do:
 *  `reveal`, held by `../../agents/reveals.ts` until the conversation is
 *  drawn, puts the question on screen; and with nothing waiting — answered in
 *  another tab between the banner and the press — the window the press
 *  focused puts the caret in the conversation already drawn. */
export const createReveal = (router: Router, isCurrent: Attention["isCurrent"]) => {
  return () => {
    const held = agentReadings()
    if (held === undefined) return
    const went = goToNextNeeding(router, held.agents, isCurrent)
    if (went === undefined) {
      chatsLanding()?.focus()
      return
    }
    reveals()?.reveal(went.id)
  }
}
