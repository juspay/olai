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
import { cutTo, described, optional, own, page, tool } from "../service.ts"
import { saveAttachment } from "./attachment.ts"

/** The permissions the read tools accept (the foot of each page); olai asks for `gmail.modify`. */
export const MODIFY = "https://www.googleapis.com/auth/gmail.modify"
const READ = ["https://mail.google.com/", "https://www.googleapis.com/auth/gmail.messages", "https://www.googleapis.com/auth/gmail.messages.readonly", MODIFY, "https://www.googleapis.com/auth/gmail.readonly"]

/** A body's cap, and the words added where one was cut. */
export const BODY_LIMIT = 64 * 1024
export const NOTICE = "\n[mail body truncated at 64 KiB]"

export const threadId = described("The thread's id, from google_mail_inbox or google_mail_search.").check(Schema.isPattern(/^[A-Za-z0-9_-]+$/))
const max = Schema.optionalKey(Schema.Number.check(Schema.isInt(), Schema.isBetween({ minimum: 1, maximum: 50 })).annotate({ description: "At most this many threads, 1 to 50; Google's default is 20." }))

export const QUERY = " Gmail's query syntax is passed as written: from:, newer_than:1d, is:unread, has:attachment, label:. Labels go by the names Gmail shows; system labels are INBOX, UNREAD, STARRED and IMPORTANT."

/** A body cut to {@link BODY_LIMIT} bytes on a character boundary, with the notice. */
export const capped = (body: string): string => cutTo(body, BODY_LIMIT, NOTICE)

/** The permissions the draft list accepts (the foot of its page); olai asks for `gmail.modify`. */
export const DRAFT_READ = ["https://mail.google.com/", MODIFY, "https://www.googleapis.com/auth/gmail.compose", "https://www.googleapis.com/auth/gmail.readonly", "https://www.googleapis.com/auth/gmail.drafts", "https://www.googleapis.com/auth/gmail.drafts.readonly"]

/** THE ARGUMENTS OF A WHOLE THREAD'S READ, the agent's `google_mail_thread`
 *  and Now's Mail list alike. */
export const wholeThread = (thread: string): Readonly<Record<string, unknown>> => ({ threadId: thread, messageFormat: "FULL_CONTENT" })

/** A thread read, capped and its attachments seen. The capped thread is what the
 *  agent gets, once. */
const capThread = (thread: Readonly<Record<string, unknown>>, remember: (message: string, attachments: ReadonlyArray<{ id: string; filename: string; mimeType: string }>) => void) => {
  if (!Array.isArray(thread["messages"])) return thread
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
  return { ...thread, messages }
}

export const readTools = [
  tool({
    name: "mail_inbox",
    title: "Read the mail inbox",
    description: "List threads in the inbox: subject, sender, date, labels and a snippet." + QUERY,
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
    name: "mail_drafts",
    title: "List mail drafts",
    description: "List the drafts waiting in Gmail Drafts: each id, thread, recipients, date, subject and plain text, capped at 64 KiB. A query narrows them with Gmail's syntax (subject:, to:, from:, has:attachment, words). The `id` is what google_mail_draft_update changes.",
    schema: Schema.Struct({
      query: Schema.optionalKey(described("A Gmail query, passed as written, such as `subject:worktop` or `to:bob@olai.example.com`.").check(Schema.isPattern(/\S/))),
      max,
      page,
    }),
    mutates: false,
    google: "list_drafts",
    accepts: DRAFT_READ,
    args: (input) => ({
      ...optional("query", input.query),
      ...optional("pageSize", input.max),
      ...optional("pageToken", input.page),
      view: "DRAFT_VIEW_FULL",
    }),
    after: (result) => Effect.succeed(Array.isArray(result["drafts"])
      ? {
        ...result,
        drafts: result["drafts"].map((draft: unknown) =>
          isRecord(draft)
            ? {
              ...draft,
              ...(typeof draft["plaintextBody"] === "string" ? { plaintextBody: capped(draft["plaintextBody"]) } : {}),
              ...(typeof draft["htmlBody"] === "string" ? { htmlBody: capped(draft["htmlBody"]) } : {}),
            }
            : draft),
      }
      : result),
  }),
  tool({
    name: "mail_thread",
    title: "Read a mail thread",
    description: "Read a thread's messages: plain text and HTML, each capped at 64 KiB, and the attachments each message lists (not their contents; save one with google_mail_attachment). Google may ask the person first when the mail comes from outside their organization." + QUERY,
    schema: Schema.Struct({ thread: threadId }),
    mutates: false,
    google: "get_thread",
    accepts: READ,
    args: (input) => wholeThread(input.thread),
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
