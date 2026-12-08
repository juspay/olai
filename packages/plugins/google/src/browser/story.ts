/**
 * THE STORY LINE UNDER A GOOGLE TOOL CALL, from the stored reply alone: the
 * refusal's sentence, or what each service's own story says it read or
 * changed. A reply this file cannot read draws no line.
 */

import { calendarStory } from "../calendar/story.ts"
import type { Story } from "../lines.ts"
import { isRecord } from "../json.ts"
import { driveStory } from "../drive/story.ts"
import { mailStory } from "../mail/story.ts"

/** A CALL GOOGLE ASKED ABOUT (`../tools.ts`): which question stopped it, and
 *  olai's tool name; `null` for any other reply. */
export const askedOf = (reply: unknown): { readonly question: string; readonly tool: string } | null =>
  isRecord(reply) && reply["google"] === "asked" && typeof reply["question"] === "string" && typeof reply["tool"] === "string"
    ? { question: reply["question"], tool: reply["tool"] }
    : null

export const storyOf = (reply: unknown): Story | null => {
  if (!isRecord(reply)) return null
  const detail = reply["detail"]
  const reason = reply["reason"] ?? (isRecord(detail) ? detail["reason"] : undefined)
  if (typeof reason === "string") return { kind: "refused", text: reason }
  const word = reply["google"]
  if (typeof word !== "string") return null
  if (word.startsWith("calendar_")) return calendarStory(word, reply)
  if (word.startsWith("mail_")) return mailStory(word, reply)
  if (word.startsWith("drive_") || word.startsWith("docs_")) return driveStory(word, reply)
  return null
}
