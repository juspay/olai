/**
 * MAIL'S READ TOOLS — the inbox, a search, a thread, and saving an
 * attachment — over Google's Gmail tool server (`search_threads`,
 * `get_thread`), with the one direct call to Gmail's own API that saving an
 * attachment needs (`./attachment.ts`).
 *
 * A thread's bodies are capped at 64 KiB each, as Mail's were, and the
 * attachments it lists are remembered so a save can refuse one never seen.
 */

import { Effect, Schema } from "effect"

import { isRecord } from "../json.ts"
import { own, tool } from "../service.ts"
import { saveAttachment } from "./attachment.ts"

/** The permissions the read tools accept (the foot of each page); olai asks for `gmail.modify`. */
export const MODIFY = "https://www.googleapis.com/auth/gmail.modify"
const READ = ["https://mail.google.com/", "https://www.googleapis.com/auth/gmail.messages", "https://www.googleapis.com/auth/gmail.messages.readonly", MODIFY, "https://www.googleapis.com/auth/gmail.readonly"]

/** A body's cap, and the words added where one was cut. */
export const BODY_LIMIT = 64 * 1024
export const NOTICE = "\n[mail body truncated at 64 KiB]"

const described = (description: string) => Schema.String.annotate({ description })
export const threadId = described("The thread's id, from google_mail_inbox or google_mail_search.").check(Schema.isPattern(/^[A-Za-z0-9_-]+$/))
const max = Schema.optionalKey(Schema.Number.check(Schema.isInt(), Schema.isBetween({ minimum: 1, maximum: 50 })).annotate({ description: "At most this many threads, 1 to 50; Google's default is 20." }))
const page = Schema.optionalKey(described("The nextPageToken of the previous answer, for the next page.").check(Schema.isMinLength(1)))
const optional = <A>(key: string, value: A | undefined): Record<string, A> => value === undefined ? {} : { [key]: value }

export const QUERY = " Gmail's query syntax is passed as written: from:, newer_than:1d, is:unread, has:attachment, label:. Labels go by the names Gmail shows; system labels are INBOX, UNREAD, STARRED and IMPORTANT."

/** A body cut to {@link BODY_LIMIT} bytes on a character boundary, with the notice. */
export const capped = (body: string): string => {
  const bytes = Buffer.from(body, "utf8")
  if (bytes.length <= BODY_LIMIT) return body
  let end = BODY_LIMIT
  while (end > 0 && ((bytes[end] ?? 0) & 0xc0) === 0x80) end--
  return bytes.subarray(0, end).toString("utf8") + NOTICE
}

/** A thread read, capped and its attachments seen. The capped thread is what the
 *  agent gets, both as structured content and as its text. */
const capThread = (result: Readonly<Record<string, unknown>>, remember: (message: string, attachments: ReadonlyArray<{ id: string; filename: string; mimeType: string }>) => void) => {
  const thread = result["structuredContent"]
  if (!isRecord(thread) || !Array.isArray(thread["messages"])) return result
  const messages = thread["messages"].map((message: unknown) => {
    if (!isRecord(message)) return message
    const id = message["id"]
    const attachments = message["attachments"]
    if (typeof id === "string" && Array.isArray(attachments)) {
      remember(id, attachments.flatMap((one: unknown) =>
        isRecord(one) && typeof one["id"] === "string"
          ? [{ id: one["id"], filename: typeof one["filename"] === "string" ? one["filename"] : "", mimeType: typeof one["mimeType"] === "string" ? one["mimeType"] : "application/octet-stream" }]
          : []))
    }
    return {
      ...message,
      ...(typeof message["plaintextBody"] === "string" ? { plaintextBody: capped(message["plaintextBody"]) } : {}),
      ...(typeof message["htmlBody"] === "string" ? { htmlBody: capped(message["htmlBody"]) } : {}),
    }
  })
  const kept = { ...thread, messages }
  return { ...result, structuredContent: kept, content: [{ type: "text", text: JSON.stringify(kept) }] }
}

export const readTools = [
  tool({
    name: "mail_inbox",
    title: "Read the mail inbox",
    description: "List threads in the inbox, newest first: subject, sender, date, labels and a snippet." + QUERY,
    schema: Schema.Struct({ unread: Schema.optionalKey(Schema.Boolean.annotate({ description: "Only unread threads when true." })), max, page }),
    mutates: false,
    google: "search_threads",
    accepts: READ,
    args: (input) => ({ query: input.unread === true ? "in:inbox is:unread" : "in:inbox", ...optional("pageSize", input.max), ...optional("pageToken", input.page) }),
  }),
  tool({
    name: "mail_search",
    title: "Search mail",
    description: "Search threads with Gmail's query; spam and trash are left out unless asked for." + QUERY,
    schema: Schema.Struct({
      query: described("A Gmail query, passed as written.").check(Schema.isPattern(/\S/)),
      includeTrash: Schema.optionalKey(Schema.Boolean.annotate({ description: "Include threads in Trash." })),
      max,
      page,
    }),
    mutates: false,
    google: "search_threads",
    accepts: READ,
    args: (input) => ({ query: input.query, ...optional("includeTrash", input.includeTrash), ...optional("pageSize", input.max), ...optional("pageToken", input.page) }),
  }),
  tool({
    name: "mail_thread",
    title: "Read a mail thread",
    description: "Read a thread's messages: plain text and HTML, each capped at 64 KiB, and the attachments each message lists (not their contents; save one with google_mail_attachment). Google may ask the person first when the mail comes from outside their organization." + QUERY,
    schema: Schema.Struct({ thread: threadId }),
    mutates: false,
    google: "get_thread",
    accepts: READ,
    args: (input) => ({ threadId: input.thread, messageFormat: "FULL_CONTENT" }),
    after: (result, context) => Effect.succeed(capThread(result, context.saved.remember)),
  }),
  own({
    name: "mail_attachment",
    title: "Save a mail attachment",
    description: "Save one attachment of a message to a file outside the served directory, in this plugin's temporary directory, removed when the plugin stops. Read the thread first with google_mail_thread. At most 50 MB. Answers the file's path, name, type and size.",
    schema: Schema.Struct({
      message: described("The message's id, from google_mail_thread.").check(Schema.isPattern(/^[A-Za-z0-9_-]+$/)),
      attachment: described("The attachment's id, from google_mail_thread.").check(Schema.isPattern(/^[A-Za-z0-9_-]+$/)),
      filename: Schema.optionalKey(described("The name to save it under; defaults to the attachment's own, kept to safe characters and 120 of them.")),
    }),
    mutates: false,
    call: (input, context) => saveAttachment(input, context, READ),
  }),
]
