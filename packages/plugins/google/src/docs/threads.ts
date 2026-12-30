/**
 * A GOOGLE DOCUMENT'S COMMENTS AND SUGGESTIONS, AS AN AGENT READS THEM — pure,
 * no I/O: from `read_doc`'s answer (read with `commentsIncluded`) to the open
 * threads, beside `./passage.ts`, which reads the same answer's body.
 *
 * Only open threads are kept (a comment `OPEN`, a suggestion `OPEN`), each with
 * its id, and its replies that are not deleted. A comment says the passage it
 * is on and its head post's words, author and time; a suggestion says Google's
 * summary of it, and its head post's author and time. A deleted head post says
 * nothing. Fields are passed on as Google gave them.
 *
 * FAIL CLOSED: a list that is not a list, a thread that is not an object, or a
 * thread without a string id, open or not, makes the whole answer unreadable.
 * A thread nobody can answer or resolve is not one to show.
 */

import { isRecord } from "../json.ts"

/** One post as an agent reads it: its words, who wrote it, and when. */
export type PostRead = {
  readonly text?: unknown
  readonly author?: unknown
  readonly at?: unknown
}

/** The open threads, as the agent is answered with them. */
export type Threads = {
  readonly comments: ReadonlyArray<{ readonly comment: string; readonly passage: unknown; readonly replies: ReadonlyArray<PostRead> } & PostRead>
  readonly suggestions: ReadonlyArray<{ readonly suggestion: string; readonly summary: unknown; readonly author?: unknown; readonly at?: unknown; readonly replies: ReadonlyArray<PostRead> }>
}

const postOf = (post: Record<string, unknown>): PostRead => ({
  text: post["content"],
  author: isRecord(post["author"]) ? post["author"]["displayName"] : undefined,
  at: post["createTime"],
})

/** A thread's head post, unless it is gone or deleted. */
const headOf = (thread: Record<string, unknown>): PostRead => {
  const head = thread["headPost"]
  return isRecord(head) && head["deleted"] !== true ? postOf(head) : {}
}

const repliesOf = (thread: Record<string, unknown>): ReadonlyArray<PostRead> => {
  const replies = thread["replies"]
  return Array.isArray(replies) ? replies.filter((one) => isRecord(one) && one["deleted"] !== true).map(postOf) : []
}

/** Every thread of one list, each an object with a string id under `key`, or `undefined`. */
const listOf = (value: unknown, key: string): ReadonlyArray<Record<string, unknown>> | undefined => {
  const list = value ?? []
  return Array.isArray(list) && list.every((one) => isRecord(one) && typeof one[key] === "string") ? list : undefined
}

/** `read_doc`'s answer, `{ content: <Document> }`, read for its open threads, or `undefined` when olai cannot read them. */
export const threadsOf = (answer: unknown): Threads | undefined => {
  const content = isRecord(answer) ? answer["content"] : undefined
  if (!isRecord(content)) return undefined
  const comments = listOf(content["comments"], "commentId")
  const suggestions = listOf(content["suggestions"], "suggestionId")
  if (comments === undefined || suggestions === undefined) return undefined
  return {
    comments: comments.filter((one) => one["status"] === "OPEN").map((one) => ({
      comment: one["commentId"] as string,
      passage: one["plainTextQuote"],
      ...headOf(one),
      replies: repliesOf(one),
    })),
    suggestions: suggestions.filter((one) => one["status"] === "OPEN").map((one) => {
      const head = headOf(one)
      return { suggestion: one["suggestionId"] as string, summary: one["summaryText"], author: head.author, at: head.at, replies: repliesOf(one) }
    }),
  }
}
