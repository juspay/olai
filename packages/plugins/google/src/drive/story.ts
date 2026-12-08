/**
 * DRIVE'S AND DOCS' STORY LINES — one short line under each call, read only
 * from the stored reply: the `files` of Google's result, a file's `title`, or
 * what a download answered.
 */

import { plural, sizeOf, type Story } from "../lines.ts"


export const driveStory = (word: string, reply: Record<string, unknown>): Story | null => {
  if (word === "drive_download") {
    return typeof reply["filename"] === "string" && typeof reply["bytes"] === "number"
      ? { kind: word, text: `${reply["filename"]} · ${sizeOf(reply["bytes"])}` }
      : null
  }
  switch (word) {
    case "drive_search":
    case "drive_recent": {
      const files = reply["files"]
      return Array.isArray(files) ? { kind: word, text: plural(files.length, "file") } : null
    }
    case "drive_read":
    case "drive_file":
      return typeof reply["title"] === "string" ? { kind: word, text: reply["title"] } : null
    case "docs_read":
      return reply["truncated"] === true ? { kind: word, text: "cut at 256 KiB" } : { kind: word, text: "read" }
    default:
      return null
  }
}
