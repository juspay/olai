/**
 * DOCS' TOOLS, as an agent calls them, against the fake Google's invented
 * documents over a real socket. What each test holds is the reply, the fake's
 * documents (their comments, suggestions and text), or the fake's call counts.
 */

import { afterEach, expect, test } from "bun:test"

import { DOCUMENT, ineligible, PLAN } from "../appliance/testlib/fake-drive.ts"
import { storyOf } from "../browser/story.ts"
import { CALENDAR_LIST, EVENTS, refusal, reply, type Session, toolCaller } from "../google.testlib.ts"
import { notGranted } from "../calls.ts"
import { DRIVE_READ } from "../drive/tools.ts"
import { fetchPost, type Poster } from "../post.ts"
import { permissionsOf, servicesFor } from "../services.ts"
import { READ_LIMIT, READ_NOTICE } from "../service.ts"
import { docs } from "./index.ts"
import { DOCUMENTS, NOT_SAVED } from "./tools.ts"

const opened: Session[] = []
afterEach(async () => {
  await Promise.all(opened.splice(0).map((one) => one.stop()))
})

const caller = toolCaller([docs], opened)
const asDocs = { scopes: [DOCUMENTS] }
const TEXT = `${PLAN.join("\n")}\n`

test("Docs' tools are the six, and the four writes are marked as changes", async () => {
  const { tools } = await caller(asDocs)
  expect(tools.map((each) => each.name)).toEqual(["docs_read", "docs_comments", "docs_comment", "docs_reply", "docs_resolve", "docs_edit"])
  expect(tools.filter((each) => each.kind === "surface" && each.mutates).map((each) => each.name)).toEqual(["docs_comment", "docs_reply", "docs_resolve", "docs_edit"])
})

test("a Google document is read through Docs' own server", async () => {
  const { one, call } = await caller(asDocs)
  const document = reply(await call("docs_read", { document: "f-plan" }))
  expect(document).toMatchObject({ content: { title: "kitchen plan" } })
  expect(storyOf(document)).toEqual({ kind: "docs_read", text: "read" })
  expect(one.fake.calls()).toEqual({ read_doc: 1 })
})

test("a document over 256 KiB answers its text alone, cut with the notice", async () => {
  const { call, one } = await caller(asDocs)
  one.fake.drive.add({ id: "f-huge", title: "huge", mimeType: DOCUMENT, modifiedTime: "2026-08-12T10:00:00Z", bytes: new Uint8Array(), document: { paragraphs: ["x".repeat(READ_LIMIT)] } })
  const document = reply(await call("docs_read", { document: "f-huge" }))
  const content = document as { truncated: boolean; text: string }
  expect(content.truncated).toBe(true)
  expect(content.text.endsWith(READ_NOTICE)).toBe(true)
  expect(Buffer.byteLength(content.text, "utf8")).toBe(READ_LIMIT + Buffer.byteLength(READ_NOTICE, "utf8"))
  expect(storyOf(document)).toEqual({ kind: "docs_read", text: "cut at 256 KiB" })
})

test("a comment lands on its passage; the list, a reply and a resolve follow it", async () => {
  const { one, call } = await caller(asDocs)
  const comment = reply(await call("docs_comment", { document: "f-plan", passage: "north wall", text: "Measure it first." }))
  expect(comment).toMatchObject({ comment: "c-1", passage: "north wall" })
  expect(storyOf(comment)).toEqual({ kind: "docs_comment", text: 'comment on "north wall"' })
  expect(one.fake.docs.comments("f-plan").map((thread) => [thread.commentId, thread.plainTextQuote, thread.headPost.content])).toEqual([["c-1", "north wall", "Measure it first."]])
  expect(one.fake.calls()).toEqual({ read_doc: 1, update_doc: 1 })

  const listed = reply(await call("docs_comments", { document: "f-plan" }))
  expect(listed).toMatchObject({ comments: [{ comment: "c-1", passage: "north wall", text: "Measure it first.", author: "Alice", replies: [] }], suggestions: [] })
  expect(storyOf(listed)).toEqual({ kind: "docs_comments", text: "1 comment" })

  const replied = reply(await call("docs_reply", { document: "f-plan", comment: "c-1", text: "Measured: 3.2 m." }))
  expect(replied).toMatchObject({ post: "p-2" })
  expect(storyOf(replied)).toEqual({ kind: "docs_reply", text: "replied" })
  const resolved = reply(await call("docs_resolve", { document: "f-plan", comment: "c-1" }))
  expect(resolved).toMatchObject({ comment: "c-1", resolved: true })
  expect(storyOf(resolved)).toEqual({ kind: "docs_resolve", text: "resolved" })
  const thread = one.fake.docs.comments("f-plan")[0]
  expect([thread?.status, thread?.replies.map((post) => post.content)]).toEqual(["RESOLVED", ["Measured: 3.2 m.", ""]])
  expect((reply(await call("docs_comments", { document: "f-plan" })) as { comments: unknown[] }).comments).toEqual([])
  expect(one.fake.docs.text("f-plan")).toBe(TEXT)
})

test("the list leaves out resolved threads and deleted posts, and counts open suggestions", async () => {
  const { one, call } = await caller(asDocs)
  const by = (displayName: string, postId: string, content: string, deleted = false) => ({ postId, content, author: { displayName, me: false }, createTime: "2026-08-11T09:00:00Z", deleted })
  one.fake.drive.add({
    id: "f-talk", title: "kitchen talk", mimeType: DOCUMENT, modifiedTime: "2026-08-01T08:00:00Z", bytes: new Uint8Array(),
    document: {
      paragraphs: ["Oak or walnut for the worktop?"],
      comments: [
        { commentId: "c-bob", anchorId: "kix.bob", headPost: by("Bob", "p-b1", "Oak, surely."), replies: [by("Bob", "p-b2", "never mind", true), by("Carol", "p-c1", "Agreed.")], status: "OPEN", plainTextQuote: "Oak" },
        { commentId: "c-old", anchorId: "kix.old", headPost: by("Bob", "p-b3", "Done."), replies: [], status: "RESOLVED", plainTextQuote: "walnut" },
      ],
    },
  })
  await call("docs_edit", { document: "f-talk", old: "walnut", new: "ash" })
  const listed = reply(await call("docs_comments", { document: "f-talk" })) as { comments: Array<Record<string, unknown>>; suggestions: Array<Record<string, unknown>> }
  expect(listed.comments).toEqual([{ comment: "c-bob", passage: "Oak", text: "Oak, surely.", author: "Bob", at: "2026-08-11T09:00:00Z", replies: [{ text: "Agreed.", author: "Carol", at: "2026-08-11T09:00:00Z" }] }])
  expect(listed.suggestions).toMatchObject([{ suggestion: "s-1", summary: 'Replace: "walnut" with "ash"', author: "Alice", replies: [] }])
  expect(storyOf({ ...listed, google: "docs_comments" })).toEqual({ kind: "docs_comments", text: "1 comment · 1 suggestion" })
})

test("an edit is one suggestion: the text stands, accepting it would replace the passage, and the reply can answer it", async () => {
  const { one, call } = await caller(asDocs)
  const edited = reply(await call("docs_edit", { document: "f-plan", old: "40 mm", new: "38 mm" }))
  expect(edited).toMatchObject({ suggested: 1 })
  expect(storyOf(edited)).toEqual({ kind: "docs_edit", text: "1 suggestion" })
  expect(one.fake.docs.suggestions("f-plan").map((one) => [one.suggestionId, one.status, one.summaryText])).toEqual([["s-1", "OPEN", 'Replace: "40 mm" with "38 mm"']])
  expect(one.fake.docs.text("f-plan")).toBe(TEXT)
  expect(one.fake.docs.accepted("f-plan")).toBe(TEXT.replace("40 mm", "38 mm"))
  const replied = reply(await call("docs_reply", { document: "f-plan", suggestion: "s-1", text: "The supplier says 38." }))
  expect(replied).toMatchObject({ post: expect.any(String) })
  expect(one.fake.docs.suggestions("f-plan")[0]?.replies.map((post) => post.content)).toEqual(["The supplier says 38."])
  expect(one.fake.calls()).toEqual({ read_doc: 1, update_doc: 2 })
})

test("`all` suggests the change at every place, and an empty `new` suggests deleting", async () => {
  const { one, call } = await caller(asDocs)
  const every = reply(await call("docs_edit", { document: "f-plan", old: "worktop", new: "counter", all: true }))
  expect(every).toMatchObject({ suggested: 2 })
  expect(storyOf(every)).toEqual({ kind: "docs_edit", text: "2 suggestions" })
  expect(one.fake.docs.suggestions("f-plan")).toHaveLength(2)
  expect(one.fake.docs.accepted("f-plan")).toBe(TEXT.replaceAll("worktop", "counter"))
  const gone = reply(await call("docs_edit", { document: "f-plan", old: ", 40 mm thick", new: "" }))
  expect(gone).toMatchObject({ suggested: 1 })
  expect(one.fake.docs.suggestions("f-plan")[2]?.summaryText).toBe('Delete: ", 40 mm thick"')
  expect(one.fake.docs.accepted("f-plan")).toBe("Cabinets along the north wall; the counter over them.\nThe counter is oak.\n")
  expect(one.fake.docs.text("f-plan")).toBe(TEXT)
})

test("a passage not there, or there more than once, is refused after one read and with no write", async () => {
  const { one, call } = await caller(asDocs)
  const missing = refusal(await call("docs_comment", { document: "f-plan", passage: "south wall", text: "Which wall?" }))
  expect(missing).toStartWith("The passage is not in the document as given, so nothing was written.")
  expect(refusal(await call("docs_comment", { document: "f-plan", passage: "worktop", text: "Which one?" })))
    .toBe("The passage is in the document 2 times, so which one is not decided and nothing was written. Quote more of the surrounding text until it is there once.")
  expect(refusal(await call("docs_edit", { document: "f-plan", old: "worktop", new: "counter" }))).toContain("or pass `all: true`")
  expect(refusal(await call("docs_edit", { document: "f-plan", old: "Worktop", new: "counter" }))).toStartWith("`old` is not in the document as given")
  expect(one.fake.calls()).toEqual({ read_doc: 4 })
  expect(one.fake.docs.comments("f-plan")).toEqual([])
})

test("what the schema or the arguments refuse sends nothing: the same old and new, blank or long text, both or neither thread", async () => {
  const { one, call } = await caller(asDocs)
  expect(refusal(await call("docs_edit", { document: "f-plan", old: "oak", new: "oak" }))).toBe("`old` and `new` are the same text, so nothing would change and nothing was written.")
  expect(refusal(await call("docs_comment", { document: "f-plan", passage: "oak", text: "  " }))).toContain("text")
  expect(refusal(await call("docs_comment", { document: "f-plan", passage: "oak", text: "é".repeat(1025) }))).toContain("2048")
  expect(reply(await call("docs_comment", { document: "f-plan", passage: "oak", text: "é".repeat(1024) }))).toMatchObject({ comment: "c-1" })
  expect(refusal(await call("docs_reply", { document: "f-plan", text: "Hello" }))).toBe("Give exactly one of `comment` and `suggestion`, so nothing was written.")
  expect(refusal(await call("docs_reply", { document: "f-plan", comment: "c-1", suggestion: "s-1", text: "Hello" }))).toBe("Give exactly one of `comment` and `suggestion`, so nothing was written.")
  expect(one.fake.calls()).toEqual({ read_doc: 1, update_doc: 1 })
})

test("an unknown comment is refused in Google's words", async () => {
  const { call } = await caller(asDocs)
  expect(refusal(await call("docs_reply", { document: "f-plan", comment: "c-9", text: "Hello" }))).toBe("fake-google: there is no comment c-9 in this document")
  expect(refusal(await call("docs_resolve", { document: "f-plan", comment: "c-9" }))).toBe("fake-google: there is no comment c-9 in this document")
})

test("a thread id of any characters reaches Google, which judges it; only a blank one is refused before", async () => {
  const { one, call } = await caller(asDocs)
  expect(refusal(await call("docs_reply", { document: "f-plan", comment: "kix.a/b+c 1", text: "Hello" }))).toBe("fake-google: there is no comment kix.a/b+c 1 in this document")
  expect(refusal(await call("docs_resolve", { document: "f-plan", comment: "suggest.x:y" }))).toBe("fake-google: there is no comment suggest.x:y in this document")
  expect(one.fake.calls()).toEqual({ update_doc: 2 })
  expect(refusal(await call("docs_reply", { document: "f-plan", suggestion: " ", text: "Hello" }))).toContain("suggestion")
  expect(one.fake.calls()).toEqual({ update_doc: 2 })
})

test("a comment and a suggested edit on a passage in a second tab land in that tab; a passage standing once in each tab counts two", async () => {
  const { one, call } = await caller(asDocs)
  one.fake.drive.add({
    id: "f-tabs", title: "kitchen tabs", mimeType: DOCUMENT, modifiedTime: "2026-08-01T08:00:00Z", bytes: new Uint8Array(),
    document: { paragraphs: ["Cabinets: oak, three of them."], extraTabs: [{ tabId: "t.1", paragraphs: ["Worktop: walnut, not oak."] }] },
  })
  expect(reply(await call("docs_comment", { document: "f-tabs", passage: "walnut", text: "Too dark?" }))).toMatchObject({ comment: "c-1", passage: "walnut" })
  expect(one.fake.docs.anchorOf("f-tabs", "c-1")).toEqual({ tabId: "t.1", startIndex: 10, endIndex: 16 })
  expect(reply(await call("docs_edit", { document: "f-tabs", old: "walnut", new: "ash" }))).toMatchObject({ suggested: 1 })
  expect(one.fake.docs.accepted("f-tabs", "t.1")).toBe("Worktop: ash, not oak.\n")
  expect(one.fake.docs.accepted("f-tabs", "t.0")).toBe("Cabinets: oak, three of them.\n")
  expect(refusal(await call("docs_comment", { document: "f-tabs", passage: "oak", text: "Which?" }))).toStartWith("The passage is in the document 2 times")
  expect(one.fake.calls()).toEqual({ read_doc: 3, update_doc: 2 })
})

test("a document changed between olai's read and its write is refused by Google, and nothing is applied", async () => {
  const { one, call } = await caller(asDocs)
  one.fake.docs.afterNextRead(() => one.fake.docs.type("f-plan", " Measured."))
  expect(refusal(await call("docs_comment", { document: "f-plan", passage: "north wall", text: "Measure it first." })))
    .toBe("fake-google: the document has changed since rev-1; nothing was applied")
  one.fake.docs.afterNextRead(() => one.fake.docs.type("f-plan", " Again."))
  expect(refusal(await call("docs_edit", { document: "f-plan", old: "40 mm", new: "38 mm" }))).toContain("has changed since rev-2")
  expect(one.fake.docs.comments("f-plan")).toEqual([])
  expect(one.fake.docs.suggestions("f-plan")).toEqual([])
  expect(one.fake.calls()).toEqual({ read_doc: 2, update_doc: 2 })
})

test("a document Google gives no revision for, one that is not a Google document, and one Google will not hand an agent are refused with no write", async () => {
  const { one, call } = await caller(asDocs)
  one.fake.drive.add({ id: "f-notes", title: "kitchen notes", mimeType: DOCUMENT, modifiedTime: "2026-08-01T08:00:00Z", bytes: new Uint8Array(), document: { paragraphs: ["Bob's notes."], editable: false } })
  expect(refusal(await call("docs_comment", { document: "f-notes", passage: "notes", text: "Mine?" })))
    .toBe("Google gave no revision for this document, which it gives only where the person can edit it, so nothing was written.")
  expect(refusal(await call("docs_edit", { document: "f-cabinets", old: "60 cm", new: "62 cm" }))).toBe("The document is not a Google Docs document.")
  for (const [tool, args] of [
    ["docs_read", { document: "f-contract" }],
    ["docs_comments", { document: "f-contract" }],
    ["docs_comment", { document: "f-contract", passage: "price", text: "Too high." }],
    ["docs_edit", { document: "f-contract", old: "price", new: "cost" }],
  ] as const) {
    expect(refusal(await call(tool, args)), tool).toBe(ineligible("f-contract"))
  }
  expect(one.fake.calls()).toEqual({ read_doc: 6 })
})

test("a shared document: Google asks, olai answers, and the comment lands", async () => {
  const { one, call } = await caller(asDocs)
  expect(reply(await call("docs_comment", { document: "f-order", passage: "Monday", text: "Tuesday is better." }))).toMatchObject({ comment: "c-1", passage: "Monday" })
  expect(one.fake.answers()).toEqual([{ tool: "update_doc", choice: "ALLOW_TOOL_ALWAYS" }])
  expect(one.fake.calls()).toEqual({ read_doc: 1, update_doc: 2 })
  expect(one.fake.docs.comments("f-order").map((thread) => thread.plainTextQuote)).toEqual(["Monday"])
})

/** A POST that hands Google's answer to one of Google's tools through
 *  `change` before olai reads it: an answer in a shape the pages do not promise. */
const rewriting = (tool: string, change: (content: Record<string, any>) => void) => (): Poster => async (request, signal) => {
  const answered = await fetchPost(request, signal)
  if (!request.body.includes(`"name":"${tool}"`)) return answered
  const message = JSON.parse(answered.body)
  change(message.result.structuredContent)
  return { ...answered, body: JSON.stringify(message) }
}

const NOT_SAVED_STATE = "ALL_FAILED_UNKNOWN_REASON"

test("Google answering that a comment or suggestion was not saved is a refusal, at the top of the answer or inside a reply", async () => {
  const top = await caller({ ...asDocs, post: rewriting("update_doc", (content) => { content["commentUpdateState"] = NOT_SAVED_STATE }) })
  expect(refusal(await top.call("docs_comment", { document: "f-plan", passage: "north wall", text: "Measure it first." }))).toBe(NOT_SAVED)
  const inside = await caller({ ...asDocs, post: rewriting("update_doc", (content) => { content["replies"][0]["commentUpdateState"] = NOT_SAVED_STATE }) })
  expect(refusal(await inside.call("docs_comment", { document: "f-plan", passage: "north wall", text: "Measure it first." }))).toBe(NOT_SAVED)
  expect(refusal(await inside.call("docs_edit", { document: "f-plan", old: "40 mm", new: "38 mm" }))).toBe(NOT_SAVED)
})

test("a read whose body is not Google's shape refuses a comment and an edit with no write", async () => {
  const broken = rewriting("read_doc", (content) => { content["content"]["tabs"][0]["documentTab"]["body"]["content"].push({ startIndex: 200, endIndex: 201, somethingNew: {} }) })
  const { one, call } = await caller({ ...asDocs, post: broken })
  const POSITIONS = "olai cannot read the positions in Google's answer for this document, so nothing was written."
  expect(refusal(await call("docs_comment", { document: "f-plan", passage: "north wall", text: "Measure it first." }))).toBe(POSITIONS)
  expect(refusal(await call("docs_edit", { document: "f-plan", old: "40 mm", new: "38 mm" }))).toBe(POSITIONS)
  expect(one.fake.calls()).toEqual({ read_doc: 2 })
})

test("an answer without the new comment's id or the new reply's id is a refusal", async () => {
  const noComment = await caller({ ...asDocs, post: rewriting("update_doc", (content) => { delete content["replies"][0]["insertComment"]["commentThread"]["commentId"] }) })
  expect(refusal(await noComment.call("docs_comment", { document: "f-plan", passage: "north wall", text: "Measure it first." }))).toStartWith("Google's answer carried no id for the comment.")
  const noPost = await caller({
    ...asDocs,
    post: rewriting("update_doc", (content) => {
      const answered = content["replies"][0]["addCommentReply"]
      if (answered !== undefined) answered["post"] = {}
    }),
  })
  expect(reply(await noPost.call("docs_comment", { document: "f-plan", passage: "north wall", text: "Measure it first." }))).toMatchObject({ comment: "c-1" })
  expect(refusal(await noPost.call("docs_reply", { document: "f-plan", comment: "c-1", text: "Measured." }))).toStartWith("Google's answer carried no id for the reply.")
})

test("a list of comments olai cannot read is refused", async () => {
  const { call } = await caller({ ...asDocs, post: rewriting("read_doc", (content) => { content["content"]["comments"] = "not a list" }) })
  expect(refusal(await call("docs_comments", { document: "f-plan" }))).toBe("olai cannot read the comments in Google's answer for this document.")
})

test("without `documents` every write refuses naming Docs before any call, while reading answers through Drive's permission", async () => {
  const { one, call } = await caller({ scopes: [DRIVE_READ] })
  for (const [tool, args] of [
    ["docs_comment", { document: "f-plan", passage: "north wall", text: "Measure it first." }],
    ["docs_edit", { document: "f-plan", old: "40 mm", new: "38 mm" }],
    ["docs_reply", { document: "f-plan", comment: "c-1", text: "Hello" }],
    ["docs_resolve", { document: "f-plan", comment: "c-1" }],
  ] as const) {
    expect(refusal(await call(tool, args)), tool).toBe(notGranted("Docs"))
  }
  expect(one.fake.calls()).toEqual({})
  expect(reply(await call("docs_read", { document: "f-plan" }))).toMatchObject({ content: { title: "kitchen plan" } })
  expect(reply(await call("docs_comments", { document: "f-plan" }))).toMatchObject({ comments: [], suggestions: [] })
  const none = await caller({ scopes: [EVENTS, CALENDAR_LIST] })
  expect(refusal(await none.call("docs_read", { document: "f-plan" }))).toBe(notGranted("Docs"))
  expect(none.one.fake.calls()).toEqual({})
})

test("Docs switched off has no tools and its permission is not asked for, and Drive stays", () => {
  const off = servicesFor({ calendar: false, mail: false, drive: true, docs: false })
  expect(off.map((service) => service.word)).toEqual(["drive"])
  expect(permissionsOf(off).map((one) => one.scope)).not.toContain(DOCUMENTS)
  expect(permissionsOf(servicesFor({ calendar: false, mail: false, drive: false, docs: true }))).toEqual([{ service: "Docs", scope: DOCUMENTS }])
})
