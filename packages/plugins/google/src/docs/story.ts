/**
 * DOCS' STORY LINES — one short line under each call, read only from the
 * stored reply.
 */

import type { Story } from "../lines.ts"

export const docsStory = (word: string, reply: Record<string, unknown>): Story | null => {
  switch (word) {
    case "docs_read":
      return reply["truncated"] === true ? { kind: word, text: "cut at 256 KiB" } : { kind: word, text: "read" }
    default:
      return null
  }
}
