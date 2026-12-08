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
import { ASKED } from "../wire.ts"

/** THE QUESTION OF GOOGLE'S THAT A REPLY NAMES, by id: a call Google asked about
 *  before it ran (`../tools.ts`), a run of many it stopped, or a write sent
 *  before Google asked about reading the thread back; `null` for none. */
export const questionOf = (reply: unknown): string | null =>
  isRecord(reply) && typeof reply["question"] === "string" ? reply["question"] : null

/** Whether the call itself did not run: Google asked before it (`../tools.ts`). */
export const askedBefore = (reply: unknown): boolean => isRecord(reply) && reply["google"] === ASKED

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
