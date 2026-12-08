/**
 * MAIL'S STORY LINES — one short line under each call, read only from the
 * stored reply: the `threads` and `messages` of Google's result, in the fields
 * Google's Gmail pages name (`subject`, `sender`), or what a save answered.
 */

import { plural, sizeOf, type Story } from "../lines.ts"
import { isRecord } from "../json.ts"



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
  if (word === "mail_labels") {
    return Array.isArray(reply["labels"]) ? { kind: word, text: plural(reply["labels"].length, "label") } : null
  }
  if (word === "mail_label_create") {
    const name = typeof reply["name"] === "string" ? reply["name"] : ""
    return reply["created"] === false ? { kind: word, text: `label exists · ${name}` } : { kind: word, text: `made label · ${name}` }
  }
  if (word === "mail_label_update") {
    const name = typeof reply["name"] === "string" ? reply["name"] : ""
    const was = typeof reply["was"] === "string" ? reply["was"] : name
    const colour = typeof reply["colorPreset"] === "string" ? reply["colorPreset"].replace("LABEL_COLOR_PRESET_", "").toLowerCase() : undefined
    const renamed = was !== name ? `${was} → ${name}` : name
    if (was !== name) return { kind: word, text: ["renamed label", renamed, colour ?? ""].filter(Boolean).join(" · ") }
    return colour === undefined ? null : { kind: word, text: `recoloured label · ${name} · ${colour}` }
  }
  if (["mail_archive", "mail_trash", "mail_untrash", "mail_label", "mail_read"].includes(word)) {
    const verb = typeof reply["action"] === "string" ? VERBS[reply["action"]] : undefined
    // A write sent before Google asked about reading the thread back has no subject: its thread's id stands in.
    const named = typeof reply["subject"] === "string" ? reply["subject"]
      : typeof reply["message"] === "string" ? "one message"
      : reply["sent"] === true && typeof reply["thread"] === "string" ? reply["thread"] : undefined
    if (verb === undefined || named === undefined) return null
    return { kind: word, text: [verb, named, word === "mail_label" ? changes(reply) : ""].filter(Boolean).join(" · ") }
  }
  if (word === "mail_bulk") {
    if (typeof reply["action"] !== "string") return null
    if (reply["preview"] === true) return { kind: word, text: `preview · ${reply["action"]} · ${plural(Number(reply["matched"] ?? 0), "thread")}${reply["more"] === true ? " and more" : ""}` }
    const counts = isRecord(reply["counts"]) ? reply["counts"] : {}
    const said = ["applied", "unchanged", "failed", "skipped"].flatMap((key) => typeof counts[key] === "number" && counts[key] > 0 ? [`${counts[key]} ${key}`] : [])
    return { kind: word, text: [reply["action"], ...said].join(" · ") }
  }
  switch (word) {
    case "mail_draft":
    case "mail_draft_update": {
      const subject = typeof reply["subject"] === "string" ? reply["subject"] : ""
      const to = strings(reply["toRecipients"])
      return { kind: word, text: [word === "mail_draft" ? "drafted" : "draft changed", subject, to.length > 0 ? `to ${to.join(", ")}` : ""].filter(Boolean).join(" · ") }
    }
    case "mail_drafts": {
      const drafts = reply["drafts"]
      return Array.isArray(drafts) ? { kind: word, text: plural(drafts.length, "draft") } : null
    }
    case "mail_inbox":
    case "mail_search": {
      const threads = reply["threads"]
      if (!Array.isArray(threads)) return null
      return { kind: word, text: `${plural(threads.length, "thread")}${word === "mail_inbox" ? " in INBOX" : ""}` }
    }
    case "mail_thread": {
      const messages = reply["messages"]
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
