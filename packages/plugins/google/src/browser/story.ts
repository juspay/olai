/**
 * THE STORY LINE UNDER A GOOGLE TOOL CALL, from the stored reply alone: the
 * refusal's sentence, or what each service's own story says it read or
 * changed. A reply this file cannot read draws no line.
 */

import { calendarStory } from "../calendar/story.ts"
import type { Story } from "../lines.ts"
import { docsStory } from "../docs/story.ts"
import { isRecord } from "../json.ts"
import { driveStory } from "../drive/story.ts"
import { mailStory } from "../mail/story.ts"

export const storyOf = (reply: unknown): Story | null => {
  if (!isRecord(reply)) return null
  const detail = reply["detail"]
  const reason = reply["reason"] ?? (isRecord(detail) ? detail["reason"] : undefined)
  if (typeof reason === "string") return { kind: "refused", text: reason }
  const word = reply["google"]
  if (typeof word !== "string") return null
  if (word.startsWith("calendar_")) return calendarStory(word, reply)
  if (word.startsWith("mail_")) return mailStory(word, reply)
  if (word.startsWith("drive_")) return driveStory(word, reply)
  if (word.startsWith("docs_")) return docsStory(word, reply)
  return null
}
