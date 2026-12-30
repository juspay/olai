/**
 * A DOCUMENT'S THREADS, over invented answers in the shape Google's Document
 * reference gives `comments[]` and `suggestions[]`.
 */

import { expect, test } from "bun:test"

import { threadsOf } from "./threads.ts"

const post = (postId: string, content: string, displayName: string, deleted = false) =>
  ({ postId, content, author: { displayName, me: false }, createTime: "2026-08-11T09:00:00Z", deleted })

const answerOf = (more: Record<string, unknown>) => ({ content: { documentId: "d-plan", revisionId: "rev-1", ...more } })

test("open comments say their passage, words, author and time; resolved ones and deleted replies are left out", () => {
  expect(threadsOf(answerOf({
    comments: [
      { commentId: "c-bob", headPost: post("p-1", "Oak, surely.", "Bob"), replies: [post("p-2", "never mind", "Bob", true), post("p-3", "Agreed.", "Carol")], status: "OPEN", plainTextQuote: "Oak" },
      { commentId: "c-old", headPost: post("p-4", "Done.", "Bob"), replies: [], status: "RESOLVED", plainTextQuote: "walnut" },
    ],
  }))).toEqual({
    comments: [{ comment: "c-bob", passage: "Oak", text: "Oak, surely.", author: "Bob", at: "2026-08-11T09:00:00Z", replies: [{ text: "Agreed.", author: "Carol", at: "2026-08-11T09:00:00Z" }] }],
    suggestions: [],
  })
})

test("a comment whose head post is deleted says nothing of it, and keeps its replies", () => {
  expect(threadsOf(answerOf({ comments: [{ commentId: "c-1", headPost: post("p-1", "gone", "Bob", true), replies: [post("p-2", "Still here.", "Carol")], status: "OPEN", plainTextQuote: "Oak" }] })))
    .toEqual({ comments: [{ comment: "c-1", passage: "Oak", replies: [{ text: "Still here.", author: "Carol", at: "2026-08-11T09:00:00Z" }] }], suggestions: [] })
})

test("open suggestions say Google's summary and the head post's author and time, not its words; settled ones are left out", () => {
  expect(threadsOf(answerOf({
    suggestions: [
      { suggestionId: "s-1", headPost: post("p-1", "", "Alice"), replies: [], status: "OPEN", summaryText: 'Replace: "walnut" with "ash"' },
      { suggestionId: "s-2", headPost: post("p-2", "", "Bob"), replies: [], status: "ACCEPTED", summaryText: 'Delete: "old"' },
      { suggestionId: "s-3", headPost: post("p-3", "", "Bob"), replies: [], status: "REJECTED", summaryText: 'Add: "new"' },
    ],
  }))).toEqual({
    comments: [],
    suggestions: [{ suggestion: "s-1", summary: 'Replace: "walnut" with "ash"', author: "Alice", at: "2026-08-11T09:00:00Z", replies: [] }],
  })
})

test("a document with no comments or suggestions has two empty lists", () => {
  expect(threadsOf(answerOf({}))).toEqual({ comments: [], suggestions: [] })
})

test("an answer olai cannot read is unreadable as a whole: no document, a list that is not a list, a thread that is not an object", () => {
  expect(threadsOf({ text: "not a document" })).toBeUndefined()
  expect(threadsOf("kitchen plan")).toBeUndefined()
  expect(threadsOf(answerOf({ comments: "not a list" }))).toBeUndefined()
  expect(threadsOf(answerOf({ suggestions: { suggestionId: "s-1" } }))).toBeUndefined()
  expect(threadsOf(answerOf({ comments: ["c-1"] }))).toBeUndefined()
})

test("a thread without a string id, open or settled, makes the list unreadable: nobody could answer or resolve it", () => {
  expect(threadsOf(answerOf({ comments: [{ headPost: post("p-1", "Oak?", "Bob"), replies: [], status: "OPEN", plainTextQuote: "Oak" }] }))).toBeUndefined()
  expect(threadsOf(answerOf({ comments: [{ commentId: 7, headPost: post("p-1", "Oak?", "Bob"), replies: [], status: "OPEN", plainTextQuote: "Oak" }] }))).toBeUndefined()
  expect(threadsOf(answerOf({ comments: [{ headPost: post("p-1", "Done.", "Bob"), replies: [], status: "RESOLVED", plainTextQuote: "Oak" }] }))).toBeUndefined()
  expect(threadsOf(answerOf({ suggestions: [{ headPost: post("p-1", "", "Bob"), replies: [], status: "OPEN", summaryText: 'Add: "x"' }] }))).toBeUndefined()
})
