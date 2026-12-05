import type { Router } from "olai-plugin-navigation/routing"
import type { Attention } from "../../../attention.ts"
import { agentReadings } from "../../agents/reading.ts"
import { goToNextNeeding } from "../../agents/focus.ts"

/** A PRESS ON A "NEEDS YOU" NOTIFICATION. The notification names no
 *  conversation, so the press is `Cmd`/`Ctrl` + `J`'s: the next chat that
 *  needs you comes forward in its own tab, or opens as the pair in one
 *  (`../../agents/focus.ts`'s `goToNextNeeding`), which marks it visited.
 *  What is left here is the half the landing cannot do: `reveal`, held by
 *  `../../agents/reading.ts` until the conversation is drawn, puts the
 *  question on screen; and with nothing waiting — answered in another tab
 *  between the banner and the press — the window the press focused puts the
 *  caret in the conversation already drawn. */
export const createReveal = (router: Router, isCurrent: Attention["isCurrent"]) => {
  return () => {
    const held = agentReadings()
    if (held === undefined) return
    const went = goToNextNeeding(router, held.agents, isCurrent)
    if (went === undefined) {
      held.focusConversations()
      return
    }
    held.reveal(went.id)
  }
}
