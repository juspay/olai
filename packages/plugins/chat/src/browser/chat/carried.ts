import type { ChatEntry } from "../../wire.ts"
import { diffOf } from "./diff.ts"
import { replyOf } from "./reply.ts"
/** The row's source words. Streamed terminal output and progress stay out. */
export const textOf = (entry: ChatEntry): string | null => {
  let text: string
  switch (entry.kind) {
    case "agent": if (entry.streaming) return null; text = entry.text; break
    case "user": text = entry.text; break
    case "tool": {
      // The words the row shows ({@link ./reply.ts}): a failed row draws no reply.
      const reply = replyOf(entry)
      text = [entry.text, entry.detail ?? (reply === undefined ? "" : JSON.stringify(reply, null, 2))].filter(Boolean).join("\n")
      break
    }
    default: return null
  }
  return text.trim() ? text : null
}
export const textOfDiff = (path: string, before: string | null, after: string): string =>
  [path, ...diffOf(before, after).lines.filter(line => line.kind === "add" || line.kind === "remove").map(line => `${line.kind === "add" ? "+" : "-"}${line.text}`)].join("\n")

/** Availability is cheap; serialization belongs to the drag gesture. */
export const hasText = (entry: ChatEntry): boolean => {
  switch (entry.kind) {
    case "agent": return !entry.streaming && entry.text.trim().length > 0
    case "user": return entry.text.trim().length > 0
    case "tool": return !!(entry.text.trim() || entry.detail?.trim() || replyOf(entry) !== undefined)
    default: return false
  }
}
