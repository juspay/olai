/**
 * MAIL'S STORY LINES — one short line under each call, read only from the
 * stored reply: the `threads` and `messages` of Google's result, in the fields
 * Google's Gmail pages name (`subject`, `sender`), or what a save answered.
 */

import type { Story } from "../calendar/story.ts"
import { isRecord } from "../json.ts"

const plural = (count: number, one: string): string => `${count} ${one}${count === 1 ? "" : "s"}`

export const sizeOf = (bytes: number): string => bytes >= 1024 ? `${Math.round(bytes / 102.4) / 10} KiB` : `${bytes} bytes`

export const mailStory = (word: string, reply: Record<string, unknown>): Story | null => {
  if (word === "mail_attachment") {
    return typeof reply["filename"] === "string" && typeof reply["bytes"] === "number"
      ? { kind: word, text: `${reply["filename"]} · ${sizeOf(reply["bytes"])}` }
      : null
  }
  const content = reply["structuredContent"]
  if (!isRecord(content)) return null
  switch (word) {
    case "mail_inbox":
    case "mail_search": {
      const threads = content["threads"]
      if (!Array.isArray(threads)) return null
      return { kind: word, text: `${plural(threads.length, "thread")}${word === "mail_inbox" ? " in INBOX" : ""}` }
    }
    case "mail_thread": {
      const messages = content["messages"]
      if (!Array.isArray(messages)) return null
      const first = messages[0]
      if (!isRecord(first) || typeof first["subject"] !== "string") return null
      const sender = typeof first["sender"] === "string" ? first["sender"] : ""
      return { kind: word, text: `${first["subject"]} · ${sender} · ${plural(messages.length, "message")}` }
    }
    default:
      return null
  }
}
