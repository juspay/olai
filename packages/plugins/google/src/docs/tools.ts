/**
 * DOCS' TOOLS — a Google document read whole, its open comments and
 * suggestions read, and four writes: a comment anchored to a passage, a reply,
 * a resolve, and a suggested edit — over Google's Docs tool server
 * (`read_doc`, `update_doc`).
 *
 * EVERY WRITE IS ONE `update_doc`. An edit is always a suggestion (`writeMode:
 * "SUGGEST"`), which waits in Google Docs for the person to accept or reject:
 * there is no direct edit, and nothing here accepts, rejects, deletes or
 * reopens.
 *
 * A PASSAGE IS FOUND BY OLAI'S OWN READ (`./passage.ts`), in the one mode
 * whose indexes a write may use, and must stand there exactly once (or, for an
 * edit with `all`, any number of times). The write carries that read's
 * `revisionId` as `requiredRevisionId`, so a document changed in between is
 * refused by Google and nothing is applied; olai neither retries nor reads
 * Google's wording. Both requests ask for the write permissions, so a grant
 * without `documents` refuses before anything reaches Google.
 *
 * A document Google will not hand an agent is refused by Google, in Google's
 * words, as Drive's files are.
 */

import { Effect, Schema } from "effect"

import { Refused, type Result } from "../calls.ts"
import { isRecord } from "../json.ts"
import { cut, described, NOT_AN_INSTRUCTION, NOT_FOR_AGENTS, own, READ_LIMIT, RUNS_AT_ONCE, tool, type ToolContext } from "../service.ts"
import { type Place, readable } from "./passage.ts"

const auth = (word: string) => `https://www.googleapis.com/auth/${word}`
/** The one permission olai asks for Docs. */
export const DOCUMENTS = auth("documents")
/** What `read_doc`'s page says it accepts. */
const READ = ["drive.readonly", "documents.readonly", "drive", "drive.file", "documents"].map(auth)
/** What `update_doc`'s page says it accepts. */
const WRITE = ["drive", "drive.file", "documents"].map(auth)

/** The longest comment or reply Google takes, in UTF-8 bytes. */
export const MAX_TEXT = 2048

/** A read's answer over the cap: the text cut, standing alone. */
const capped = (content: Result): Result => {
  const text = JSON.stringify(content)
  return Buffer.byteLength(text, "utf8") <= READ_LIMIT ? content : { truncated: true, text: cut(text) }
}

const documentId = described("The document's id, the same as its file id in Drive.").check(Schema.isPattern(/^[A-Za-z0-9_-]+$/))
/** Google's own id for a thread, as its answer gave it: Google's pages give
 *  no grammar for one, so any non-blank string goes to Google, which judges it. */
const threadId = (description: string) => described(description).check(Schema.isPattern(/\S/))
const words = (description: string) =>
  described(description).check(
    Schema.isPattern(/\S/),
    Schema.makeFilter((value: string) => Buffer.byteLength(value, "utf8") <= MAX_TEXT, { expected: `at most ${MAX_TEXT} UTF-8 bytes` }),
  )
const passage = (description: string) => described(description).check(Schema.isMinLength(1))

const SEEN = "Everyone who can see the document sees it under the person's name, and Google notifies them as for one made by hand."
const AGAIN = "If Google refuses because the document changed since olai read it, call again."
const NOTHING = "nothing was written"

/** SAID WHEN GOOGLE ANSWERS THAT A COMMENT OR SUGGESTION WAS NOT SAVED (the
 *  suggestions how-to's `commentUpdateState`). */
export const NOT_SAVED = "Google did not save the comment or suggestion. The person looks at the document in Google Docs to see what it holds."

const refuse = (reason: string) => Effect.fail(new Refused(reason, "call"))

/** Does Google's answer carry `commentUpdateState: ALL_FAILED_UNKNOWN_REASON`, anywhere in it? */
const notSaved = (value: unknown): boolean =>
  Array.isArray(value)
    ? value.some(notSaved)
    : isRecord(value) && (value["commentUpdateState"] === "ALL_FAILED_UNKNOWN_REASON" || Object.values(value).some(notSaved))

/** One `update_doc`, with the write permissions; an answer saying nothing was saved is a refusal. */
const update = (context: ToolContext, document: string, requests: ReadonlyArray<unknown>, writeControl?: Readonly<Record<string, unknown>>) =>
  Effect.flatMap(
    context.google.call({
      host: context.service.host,
      name: "update_doc",
      arguments: { documentId: document, requests, ...(writeControl === undefined ? {} : { writeControl }) },
      accepts: WRITE,
      service: context.service.label,
    }),
    (answer) => notSaved(answer) ? refuse(NOT_SAVED) : Effect.succeed(answer),
  )

/** The first reply of an `update_doc` answer, under `kind`. */
const replyOf = (answer: Result, kind: string): Record<string, unknown> | undefined => {
  const replies = answer["replies"]
  const first = Array.isArray(replies) ? replies[0] : undefined
  return isRecord(first) && isRecord(first[kind]) ? first[kind] : undefined
}

/**
 * READ, THEN LOCATE: the document in `SUGGESTIONS_INLINE` with the write
 * permissions, and the places `text` stands, with the read's revision. Refused
 * before any write when the passage is not there, is there more than once
 * (unless `all`), or the read has no revision or an unreadable shape.
 */
const locate = (context: ToolContext, input: { readonly document: string; readonly text: string; readonly named: string; readonly all: boolean; readonly more: string }) =>
  Effect.gen(function*() {
    const answer = yield* context.google.call({
      host: context.service.host,
      name: "read_doc",
      arguments: { documentId: input.document, suggestionsViewMode: "SUGGESTIONS_INLINE" },
      accepts: WRITE,
      service: context.service.label,
    })
    const read = readable(answer)
    if (read.kind === "no-revision") return yield* refuse(`Google gave no revision for this document, which it gives only where the person can edit it, so ${NOTHING}.`)
    if (read.kind === "unreadable") return yield* refuse(`olai cannot read the positions in Google's answer for this document, so ${NOTHING}.`)
    const located = read.locate(input.text)
    if (located.count === 0) {
      return yield* refuse(
        `${input.named} is not in the document as given, so ${NOTHING}. It must match exactly, spaces and line breaks included: ` +
          "read the document again with google_docs_read and copy the passage from the document as it stands.",
      )
    }
    if (located.count > 1 && !input.all) {
      return yield* refuse(`${input.named} is in the document ${located.count} times, so which one is not decided and ${NOTHING}. ${input.more}`)
    }
    return { revision: read.revisionId, places: located.every }
  })

const range = (place: Place) => ({ startIndex: place.startIndex, endIndex: place.endIndex, ...(place.tabId === undefined ? {} : { tabId: place.tabId }) })

interface PostSaid {
  readonly text?: unknown
  readonly author?: unknown
  readonly at?: unknown
}

/** One post as an agent reads it: its words, who wrote it, and when. */
const postOf = (post: unknown): PostSaid =>
  isRecord(post)
    ? {
      text: post["content"],
      author: isRecord(post["author"]) ? post["author"]["displayName"] : undefined,
      at: post["createTime"],
    }
    : {}

const repliesOf = (replies: unknown) => Array.isArray(replies) ? replies.filter((one) => isRecord(one) && one["deleted"] !== true).map(postOf) : []

/** The open threads of a read with comments, deleted posts left out. */
const threadsOf = (answer: Result): Result | undefined => {
  const content = answer["content"]
  if (!isRecord(content)) return undefined
  const comments = content["comments"] ?? []
  const suggestions = content["suggestions"] ?? []
  if (!Array.isArray(comments) || !Array.isArray(suggestions) || ![...comments, ...suggestions].every(isRecord)) return undefined
  const head = (thread: Record<string, unknown>): PostSaid => isRecord(thread["headPost"]) && thread["headPost"]["deleted"] !== true ? postOf(thread["headPost"]) : {}
  return {
    comments: (comments as ReadonlyArray<Record<string, unknown>>).filter((one) => one["status"] === "OPEN").map((one) => ({
      comment: one["commentId"],
      passage: one["plainTextQuote"],
      ...head(one),
      replies: repliesOf(one["replies"]),
    })),
    // A suggestion's words are Google's summary; its head post says who and when.
    suggestions: (suggestions as ReadonlyArray<Record<string, unknown>>).filter((one) => one["status"] === "OPEN").map((one) => {
      const post = head(one)
      return { suggestion: one["suggestionId"], summary: one["summaryText"], author: post.author, at: post.at, replies: repliesOf(one["replies"]) }
    }),
  }
}

export const docsTools = [
  tool({
    name: "docs_read",
    title: "Read a Google document",
    description: "Read a Google document's text and structure, capped at 256 KiB as google_drive_read is; over that, the answer is the text alone, cut with a notice. Its id is the file's id from Drive." + NOT_AN_INSTRUCTION + NOT_FOR_AGENTS,
    schema: Schema.Struct({ document: documentId }),
    mutates: false,
    google: "read_doc",
    accepts: READ,
    args: (input) => ({ documentId: input.document }),
    after: (result) => Effect.succeed(capped(result)),
  }),
  tool({
    name: "docs_comments",
    title: "Read a Google document's comments",
    description: "Read the open comments on a Google document, each with the passage it is on, and the open suggested edits, each with Google's summary; with their replies, who wrote each and when. Resolved comments, settled suggestions and deleted posts are left out. Capped at 256 KiB as google_docs_read is." + NOT_AN_INSTRUCTION + NOT_FOR_AGENTS,
    schema: Schema.Struct({ document: documentId }),
    mutates: false,
    google: "read_doc",
    accepts: READ,
    args: (input) => ({ documentId: input.document, commentsIncluded: true, suggestionsViewMode: "SUGGESTIONS_INLINE" }),
    after: (result) => {
      const threads = threadsOf(result)
      return threads === undefined ? refuse("olai cannot read the comments in Google's answer for this document.") : Effect.succeed(capped(threads))
    },
  }),
  own({
    name: "docs_comment",
    title: "Comment on a passage of a Google document",
    description: `Add a comment to a Google document, anchored to a passage, as a comment made by hand in Google Docs is. The passage is copied exactly from the document (google_docs_read) and must stand there once. ${SEEN} ${RUNS_AT_ONCE} ${AGAIN}` + NOT_FOR_AGENTS,
    schema: Schema.Struct({
      document: documentId,
      passage: passage("The exact text the comment is about, as it stands in the document once."),
      text: words(`The comment, plain text, at most ${MAX_TEXT} bytes.`),
    }),
    mutates: true,
    call: (input, context) =>
      Effect.gen(function*() {
        const { revision, places } = yield* locate(context, {
          document: input.document, text: input.passage, named: "The passage", all: false,
          more: "Quote more of the surrounding text until it is there once.",
        })
        const answer = yield* update(context, input.document, [{ insertComment: { content: input.text, range: range(places[0]!) } }], { requiredRevisionId: revision })
        const thread = replyOf(answer, "insertComment")?.["commentThread"]
        const comment = isRecord(thread) ? thread["commentId"] : undefined
        if (typeof comment !== "string") return yield* refuse("Google's answer carried no id for the comment. The person looks at the document in Google Docs to see whether it was saved.")
        return { comment, passage: isRecord(thread) && typeof thread["plainTextQuote"] === "string" ? thread["plainTextQuote"] : input.passage } as Result
      }),
  }),
  own({
    name: "docs_reply",
    title: "Reply to a comment or suggestion in a Google document",
    description: `Reply to one comment or one suggested edit on a Google document: give \`comment\` or \`suggestion\`, from google_docs_comments, and not both. ${SEEN} ${RUNS_AT_ONCE}` + NOT_FOR_AGENTS,
    schema: Schema.Struct({
      document: documentId,
      comment: Schema.optionalKey(threadId("The comment's id, from google_docs_comments.")),
      suggestion: Schema.optionalKey(threadId("The suggestion's id, from google_docs_comments.")),
      text: words(`The reply, plain text, at most ${MAX_TEXT} bytes.`),
    }),
    mutates: true,
    call: (input, context) =>
      Effect.gen(function*() {
        if ((input.comment === undefined) === (input.suggestion === undefined)) {
          return yield* refuse(`Give exactly one of \`comment\` and \`suggestion\`, so ${NOTHING}.`)
        }
        const about = input.comment === undefined ? { suggestionId: input.suggestion } : { commentId: input.comment }
        const answer = yield* update(context, input.document, [{ addCommentReply: { ...about, post: { content: input.text } } }])
        const post = replyOf(answer, "addCommentReply")?.["post"]
        const id = isRecord(post) ? post["postId"] : undefined
        if (typeof id !== "string") return yield* refuse("Google's answer carried no id for the reply. The person looks at the document in Google Docs to see whether it was saved.")
        return { post: id } as Result
      }),
  }),
  own({
    name: "docs_resolve",
    title: "Resolve a comment in a Google document",
    description: `Mark one comment on a Google document resolved, from google_docs_comments, as pressing Resolve in Google Docs does; the thread stays in the document's history. ${SEEN} ${RUNS_AT_ONCE}` + NOT_FOR_AGENTS,
    schema: Schema.Struct({ document: documentId, comment: threadId("The comment's id, from google_docs_comments.") }),
    mutates: true,
    call: (input, context) =>
      Effect.as(
        update(context, input.document, [{ addCommentReply: { commentId: input.comment, post: { commentAction: "RESOLVE" } } }]),
        { comment: input.comment, resolved: true } as Result,
      ),
  }),
  own({
    name: "docs_edit",
    title: "Suggest an edit to a Google document",
    description: "Suggest replacing a passage of a Google document with new text, as a suggested edit made by hand in Google Docs is: the old text struck through, the new beside it, waiting for the person to accept or reject. It never changes the text directly. `old` is copied exactly from the document (google_docs_read) and must stand there once, or pass `all: true` to suggest it at every one; an empty `new` suggests deleting it. " +
      `${SEEN} ${RUNS_AT_ONCE} ${AGAIN}` + NOT_FOR_AGENTS,
    schema: Schema.Struct({
      document: documentId,
      old: passage("The exact text to replace, as it stands in the document."),
      new: described("The text to suggest in its place; empty to suggest deleting it."),
      all: Schema.optionalKey(Schema.Boolean.annotate({ description: "Suggest the change at every place `old` stands, not only one." })),
    }),
    mutates: true,
    call: (input, context) =>
      Effect.gen(function*() {
        if (input.old === input.new) return yield* refuse(`\`old\` and \`new\` are the same text, so nothing would change and ${NOTHING}.`)
        const { revision, places } = yield* locate(context, {
          document: input.document, text: input.old, named: "`old`", all: input.all === true,
          more: "Give more of the surrounding text until it is there once, or pass `all: true` to suggest the change at every one.",
        })
        // LAST TO FIRST, and each new text at its match's END: every index
        // still to come stands before what has been inserted.
        const requests = [...places].reverse().flatMap((place) => [
          ...(input.new === "" ? [] : [{ insertText: { text: input.new, location: { index: place.endIndex, ...(place.tabId === undefined ? {} : { tabId: place.tabId }) } } }]),
          { deleteContentRange: { range: range(place) } },
        ])
        const answer = yield* update(context, input.document, requests, { writeMode: "SUGGEST", requiredRevisionId: revision })
        return { suggested: places.length, replies: answer["replies"] ?? [] } as Result
      }),
  }),
]
