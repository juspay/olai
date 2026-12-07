/**
 * MAIL'S STORY LINES — one short line under each call, read only from the
 * stored reply: the `threads` and `messages` of Google's result, in the fields
 * Google's Gmail pages name (`subject`, `sender`), or what a save answered.
 */

import type { Story } from "../calendar/story.ts"
import { isRecord } from "../json.ts"

const plural = (count: number, one: string): string => `${count} ${one}${count === 1 ? "" : "s"}`

export const sizeOf = (bytes: number): string => bytes >= 1024 ? `${Math.round(bytes / 102.4) / 10} KiB` : `${bytes} bytes`

const VERBS: Readonly<Record<string, string>> = {
  archive: "archived",
  trash: "moved to Trash",
  untrash: "restored",
  read: "marked read",
  unread: "marked unread",
  label: "labelled",
}

const strings = (value: unknown): ReadonlyArray<string> => Array.isArray(value) ? value.filter((one): one is string => typeof one === "string") : []

/** `+waiting −kitchen`, from a label write's names. */
const changes = (reply: Record<string, unknown>): string =>
  [...strings(reply["added"]).map((one) => `+${one}`), ...strings(reply["removed"]).map((one) => `−${one}`)].join(" ")

export const mailStory = (word: string, reply: Record<string, unknown>): Story | null => {
  if (word === "mail_attachment") {
    return typeof reply["filename"] === "string" && typeof reply["bytes"] === "number"
      ? { kind: word, text: `${reply["filename"]} · ${sizeOf(reply["bytes"])}` }
      : null
  }
  if (["mail_archive", "mail_trash", "mail_untrash", "mail_label", "mail_read"].includes(word)) {
    const verb = typeof reply["action"] === "string" ? VERBS[reply["action"]] : undefined
    if (verb === undefined || typeof reply["subject"] !== "string") return null
    return { kind: word, text: [verb, reply["subject"], word === "mail_label" ? changes(reply) : ""].filter(Boolean).join(" · ") }
  }
  if (word === "mail_bulk") {
    if (typeof reply["action"] !== "string") return null
    if (reply["preview"] === true) return { kind: word, text: `preview · ${reply["action"]} · ${plural(Number(reply["matched"] ?? 0), "thread")}${reply["more"] === true ? " and more" : ""}` }
    const counts = isRecord(reply["counts"]) ? reply["counts"] : {}
    const said = ["applied", "unchanged", "failed", "skipped"].flatMap((key) => typeof counts[key] === "number" && counts[key] > 0 ? [`${counts[key]} ${key}`] : [])
    return { kind: word, text: [reply["action"], ...said].join(" · ") }
  }
  const content = reply["structuredContent"]
  if (!isRecord(content)) return null
  switch (word) {
    case "mail_draft":
    case "mail_draft_update": {
      const subject = typeof content["subject"] === "string" ? content["subject"] : ""
      const to = strings(content["toRecipients"])
      return { kind: word, text: [word === "mail_draft" ? "drafted" : "draft changed", subject, to.length > 0 ? `to ${to.join(", ")}` : ""].filter(Boolean).join(" · ") }
    }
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
