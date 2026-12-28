/**
 * THE REPLY OLAI DRAWS FOR A CALL, or nothing — asked by every place a row
 * shows one (the owning plugin's story, the chip naming its file, the reply
 * block under the fold, where the row's reason goes, whether there is a body
 * at all) and by the words a dragged row carries, so none of them can draw a
 * reply another one has left out.
 *
 * A FAILED CALL HAS NO REPLY, only an error, and the error is the row's own to
 * show: its reason, or what came back, in the fold kolu writes under it
 * (`@kolu/acp-harness`'s `Transcript.tool`). The frame olai reads a call from
 * carries no status, so the rule cannot live in `../../read-call.ts`; it lives
 * here, over the row as it is. Nothing is remembered: a call that failed and
 * runs again draws its reply again.
 */
import type { ToolEntry } from "olai-plugin-chat/wire"

export const replyOf = (entry: ToolEntry): ToolEntry["reply"] =>
  entry.status === "failed" ? undefined : entry.reply
