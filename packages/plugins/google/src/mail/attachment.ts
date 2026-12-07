/**
 * SAVING A MAIL ATTACHMENT — the one call olai makes to a Google API directly,
 * not through Google's tool server.
 *
 * Google's Gmail tool server lists a message's attachments but has no tool
 * that returns their bytes, and Google's note of 2026-12-01 points to Gmail's
 * own `users.messages.attachments.get` for them. So this makes one
 * `GET /gmail/v1/users/me/messages/{message}/attachments/{id}` with the same
 * token, through the same bound and behind the same gate as every tool call.
 * The answer holds `size` and base64url `data` (Gmail's `MessagePartBody`).
 *
 * The ids come only from a thread read through Google's server: an attachment
 * the activation has not seen is refused before any request. Over 50 MB is
 * refused and nothing is written; the file is written in one step, once its
 * bytes are in memory.
 */

import { Effect } from "effect"

import { idDigest, MAX_FILE, safeFilename } from "../saved.ts"
import { isRecord } from "../json.ts"
import { Refused, type Result } from "../questions.ts"
import type { ToolContext } from "../service.ts"

export const NOT_SEEN = "Read the thread with google_mail_thread first: olai saves only an attachment a thread read has shown it."
export const TOO_BIG = "This attachment is over 50 MB, so olai did not save it."

export const saveAttachment = (
  input: { readonly message: string; readonly attachment: string; readonly filename?: string },
  context: ToolContext,
  accepts: ReadonlyArray<string>,
): Effect.Effect<Result, Refused> =>
  Effect.gen(function*() {
    const seen = context.saved.seen(input.message, input.attachment)
    if (seen === undefined) return yield* Effect.fail(new Refused(NOT_SEEN))
    const body = yield* context.google.get({
      host: "gmail",
      path: `/gmail/v1/users/me/messages/${encodeURIComponent(input.message)}/attachments/${encodeURIComponent(input.attachment)}`,
      accepts,
      service: context.service.label,
      download: true,
    })
    const data = isRecord(body) && typeof body["data"] === "string" ? body["data"] : undefined
    if (data === undefined) return yield* Effect.fail(new Refused("Gmail answered with no attachment data"))
    const size = isRecord(body) && typeof body["size"] === "number" ? body["size"] : 0
    const bytes = Buffer.from(data, "base64url")
    if (Math.max(size, bytes.length) > MAX_FILE) return yield* Effect.fail(new Refused(TOO_BIG))
    const filename = safeFilename(input.filename ?? seen.filename)
    const path = yield* Effect.mapError(
      context.saved.write(input.message, `${idDigest(input.attachment)}-${filename}`, bytes),
      (error) => new Refused(`olai could not write the attachment: ${error.message}`),
    )
    return { path, filename, mimeType: seen.mimeType, bytes: bytes.length }
  })
