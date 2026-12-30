/**
 * DOCS' STORY LINES — one short line under each call, read only from the
 * stored reply: a read, how many open comments and suggestions, the passage a
 * comment is on, and how many suggestions an edit made.
 */

import { plural, type Story } from "../lines.ts"

/** The passage a comment is on, at most 60 characters, then `…`. */
const quoted = (passage: string): string => {
  const characters = Array.from(passage)
  return `"${characters.length > 60 ? `${characters.slice(0, 60).join("")}…` : passage}"`
}

export const docsStory = (word: string, reply: Record<string, unknown>): Story | null => {
  if (reply["truncated"] === true && (word === "docs_read" || word === "docs_comments")) return { kind: word, text: "cut at 256 KiB" }
  switch (word) {
    case "docs_read":
      return { kind: word, text: "read" }
    case "docs_comments": {
      const { comments, suggestions } = reply
      if (!Array.isArray(comments) || !Array.isArray(suggestions)) return null
      const counted = plural(comments.length, "comment")
      return { kind: word, text: suggestions.length === 0 ? counted : `${counted} · ${plural(suggestions.length, "suggestion")}` }
    }
    case "docs_comment":
      return typeof reply["passage"] === "string" ? { kind: word, text: `comment on ${quoted(reply["passage"])}` } : null
    case "docs_reply":
      return typeof reply["post"] === "string" ? { kind: word, text: "replied" } : null
    case "docs_resolve":
      return reply["resolved"] === true ? { kind: word, text: "resolved" } : null
    case "docs_edit":
      return typeof reply["suggested"] === "number" ? { kind: word, text: plural(reply["suggested"], "suggestion") } : null
    default:
      return null
  }
}
