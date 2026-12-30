/**
 * MAIL'S READ TOOLS, as an agent calls them: arguments decoded by the tool's
 * own schema, then the call made against the fake Google over a real socket.
 * What each test holds is the reply, the saved file, or the fake's call counts.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs"
import { dirname } from "node:path"

import { afterEach, expect, test } from "bun:test"
import { Duration, Effect, Fiber } from "effect"
import { TestClock } from "effect/testing"

import { QUOTE_PDF } from "../appliance/testlib/fake-gmail.ts"
import { storyOf } from "../browser/story.ts"
import { calendar } from "../calendar/index.ts"
import { CALENDAR_LIST, EVENTS, holding, refusal, reply, type Session, toolCaller, until } from "../google.testlib.ts"
import { CONCURRENT_CALLS, notGranted, SAID } from "../calls.ts"
import { permissionsOf, servicesFor } from "../services.ts"
import { NOT_SEEN, TOO_BIG } from "./attachment.ts"
import { mail } from "./index.ts"
import { BODY_LIMIT, capped, MODIFY, NOTICE } from "./tools.ts"
import { DOWNLOAD, fetchPost, type Poster } from "../post.ts"
import { STOPPED } from "../tools.ts"

const opened: Session[] = []
afterEach(async () => {
  await Promise.all(opened.splice(0).map((one) => one.stop()))
})

const caller = toolCaller([mail], opened)
const asMail = { scopes: [MODIFY] }

const subjects = (outcome: Parameters<typeof reply>[0]): ReadonlyArray<string> => {
  const content = reply(outcome) as { threads: ReadonlyArray<{ messages: ReadonlyArray<{ subject: string }> }> }
  return content.threads.map((thread) => thread.messages[0]!.subject)
}

test("Mail's read tools are the six, none of them mutating", async () => {
  const { tools } = await caller(asMail)
  const reads = tools.filter((each) => each.kind === "surface" && !each.mutates)
  expect(reads.map((each) => each.name)).toEqual(["mail_inbox", "mail_search", "mail_drafts", "mail_thread", "mail_attachment", "mail_labels"])
})

test("the inbox is Gmail's in:inbox, and unread narrows it to is:unread", async () => {
  const { one, call } = await caller(asMail)
  const inbox = await call("mail_inbox")
  expect(subjects(inbox)).toEqual(["worktop quote", "cabinets delivery", "kitchen plans", "fitting date"])
  expect(storyOf(reply(inbox))).toEqual({ kind: "mail_inbox", text: "4 threads in INBOX" })
  expect(subjects(await call("mail_inbox", { unread: true }))).toEqual(["worktop quote", "kitchen plans"])
  expect(one.fake.calls()).toEqual({ search_threads: 2 })
})

test("a search passes Gmail's query as written, and pages with Google's token", async () => {
  const { call } = await caller(asMail)
  expect(subjects(await call("mail_search", { query: "from:bob@olai.example.com" }))).toEqual(["worktop quote", "cabinets delivery"])
  const first = reply(await call("mail_search", { query: "in:anywhere", max: 3 }))
  const content = first as { threads: ReadonlyArray<unknown>; nextPageToken: string }
  expect(content.threads).toHaveLength(3)
  expect(subjects(await call("mail_search", { query: "in:anywhere", max: 3, page: content.nextPageToken }))).toEqual(["fitting date", "old newsletter"])
  expect(storyOf(first)).toEqual({ kind: "mail_search", text: "3 threads" })
})

test("the drafts list shows what was drafted, narrows by a query, pages, and cuts a long body with the notice", async () => {
  const { one, call } = await caller(asMail)
  reply(await call("mail_draft", { to: ["bob@olai.example.com"], subject: "order the worktop", body: "Please order it." }))
  reply(await call("mail_draft", { to: ["carol@olai.example.com"], subject: "tiles", body: "Which tiles?" }))
  const all = reply(await call("mail_drafts"))
  const drafts = (all as { drafts: ReadonlyArray<{ id: string; subject: string; plaintextBody: string }> }).drafts
  expect(drafts.map((draft) => [draft.id, draft.subject, draft.plaintextBody])).toEqual([
    ["d-1", "order the worktop", "Please order it."],
    ["d-2", "tiles", "Which tiles?"],
  ])
  expect(storyOf(all)).toEqual({ kind: "mail_drafts", text: "2 drafts" })
  const narrowed = reply(await call("mail_drafts", { query: "subject:tiles" }))
  expect((narrowed as { drafts: ReadonlyArray<{ id: string }> }).drafts.map((draft) => draft.id)).toEqual(["d-2"])
  const first = reply(await call("mail_drafts", { max: 1 }))
  expect((first as { drafts: ReadonlyArray<{ id: string }> }).drafts.map((draft) => draft.id)).toEqual(["d-1"])
  const second = reply(await call("mail_drafts", { max: 1, page: (first as { nextPageToken: string }).nextPageToken }))
  expect((second as { drafts: ReadonlyArray<{ id: string }> }).drafts.map((draft) => draft.id)).toEqual(["d-2"])
  expect(one.fake.calls()["list_drafts"]).toBe(4)
  expect(one.fake.calls()["send_message"]).toBeUndefined()

  const long = "é".repeat(BODY_LIMIT)
  reply(await call("mail_draft", { to: ["bob@olai.example.com"], subject: "the long one", body: long }))
  const cut = reply(await call("mail_drafts", { query: "subject:long" }))
  const [message] = (cut as { drafts: ReadonlyArray<{ plaintextBody: string }> }).drafts
  expect(message?.plaintextBody).toBe("é".repeat(BODY_LIMIT / 2) + NOTICE)
})

test("reading a thread answers its messages and the attachments they list", async () => {
  const { call } = await caller(asMail)
  const thread = reply(await call("mail_thread", { thread: "t-quote" }))
  const [message] = (thread as { messages: ReadonlyArray<Record<string, unknown>> }).messages
  expect(message?.["plaintextBody"]).toBe("The quote for the worktop is attached.")
  expect(message?.["attachments"]).toEqual([{ id: "att-quote", mimeType: "application/pdf", filename: "quote.pdf", partId: "1" }])
  expect(storyOf(thread)).toEqual({ kind: "mail_thread", text: "worktop quote · bob@olai.example.com · 1 message" })
})

test("a body over 64 KiB is cut on a character boundary with the notice, in the text the agent reads too", async () => {
  const { one, call } = await caller(asMail)
  const long = "é".repeat(BODY_LIMIT)
  one.fake.gmail.add({
    id: "t-long",
    labelIds: ["INBOX"],
    messages: [{ id: "m-long", subject: "the long one", sender: "bob@olai.example.com", toRecipients: [], date: "2026-08-12T10:00:00Z", plaintextBody: long, htmlBody: "<p>short</p>", attachments: [] }],
  })
  const thread = reply(await call("mail_thread", { thread: "t-long" }))
  const [message] = (thread as { messages: ReadonlyArray<Record<string, string>> }).messages
  expect(message?.["plaintextBody"]).toBe("é".repeat(BODY_LIMIT / 2) + NOTICE)
  expect(message?.["htmlBody"]).toBe("<p>short</p>")
  // ONE COPY: the agent's reply holds the body once, with no second text of it.
  expect(JSON.stringify(thread).split(NOTICE.trim()).length - 1).toBe(1)
  expect(thread["content"]).toBeUndefined()
  expect(capped("short")).toBe("short")
})

test("a thread from somebody outside the organization is read at once", async () => {
  const { one, call } = await caller(asMail)
  const thread = reply(await call("mail_thread", { thread: "t-joiner" }))
  expect(one.fake.calls()["get_thread"]).toBe(2)
  expect(storyOf(thread)).toEqual({ kind: "mail_thread", text: "fitting date · joiner@example.org · 1 message" })
})

test("an attachment no thread read has shown, or not on that message, is refused before any request", async () => {
  const { one, call } = await caller(asMail)
  expect(refusal(await call("mail_attachment", { message: "m-quote", attachment: "att-quote" }))).toBe(NOT_SEEN)
  expect(one.fake.calls()).toEqual({})
  reply(await call("mail_thread", { thread: "t-quote" }))
  expect(refusal(await call("mail_attachment", { message: "m-quote", attachment: "att-plans" }))).toBe(NOT_SEEN)
  expect(one.fake.calls()).toEqual({ get_thread: 1 })
})

test("a save cut by the plugin stopping answers that Google stopped, and leaves no file", async () => {
  let begin = (): void => undefined
  const begun = new Promise<void>((resolve) => {
    begin = resolve
  })
  // The download never answers: only the stop's abort ends it.
  const held: Poster = (request, signal) => {
    if (request.method !== "GET") return fetchPost(request, signal)
    begin()
    return new Promise((_, reject) => signal.addEventListener("abort", () => reject(new Error("aborted"))))
  }
  const { one, call } = await caller({ ...asMail, post: () => held })
  reply(await call("mail_thread", { thread: "t-quote" }))
  const pending = call("mail_attachment", { message: "m-quote", attachment: "att-quote" })
  await begun
  await one.stop()
  expect(refusal(await pending)).toBe(STOPPED)
  expect(existsSync(one.saved.root)).toBe(false)
})

test("a seen attachment is saved under the plugin's directory with its own bytes, and stopping removes it", async () => {
  const { one, call } = await caller(asMail)
  reply(await call("mail_thread", { thread: "t-quote" }))
  const saved = reply(await call("mail_attachment", { message: "m-quote", attachment: "att-quote" }))
  expect(saved).toMatchObject({ filename: "quote.pdf", mimeType: "application/pdf", bytes: QUOTE_PDF.length, google: "mail_attachment" })
  const path = saved["path"] as string
  expect(path.startsWith(one.saved.root)).toBe(true)
  expect(path).toMatch(/\/m-quote\/[0-9a-f]{16}-quote\.pdf$/)
  expect(new Uint8Array(readFileSync(path))).toEqual(QUOTE_PDF)
  expect(storyOf(saved)).toEqual({ kind: "mail_attachment", text: `quote.pdf · ${QUOTE_PDF.length} bytes` })
  expect(one.fake.calls()).toEqual({ get_thread: 1, "attachments.get": 1 })
  const renamed = reply(await call("mail_attachment", { message: "m-quote", attachment: "att-quote", filename: "../the quote?.pdf" }))
  expect(renamed["filename"]).toBe(".._the_quote_.pdf")
  expect(dirname(renamed["path"] as string)).toBe(dirname(path))
  await one.stop()
  expect(existsSync(one.saved.root)).toBe(false)
})

test("an attachment over 50 MB is refused and nothing is written", async () => {
  const { one, call } = await caller(asMail)
  reply(await call("mail_thread", { thread: "t-plans" }))
  expect(refusal(await call("mail_attachment", { message: "m-plans", attachment: "att-plans" }))).toBe(TOO_BIG)
  expect(readdirSync(one.saved.root)).toEqual([])
})

test("a save refused with 401 refreshes once and saves with the new token", async () => {
  const { one, call } = await caller(asMail)
  reply(await call("mail_thread", { thread: "t-quote" }))
  one.fake.expire(1)
  const saved = reply(await call("mail_attachment", { message: "m-quote", attachment: "att-quote" }))
  expect(saved["bytes"]).toBe(QUOTE_PDF.length)
  expect(one.renewals()).toBe(1)
  expect(one.fake.calls()["attachments.get"]).toBe(2)
})

test("without Mail's permission every Mail tool refuses naming Mail, with no call", async () => {
  const { one, call } = await caller({ scopes: [EVENTS, CALENDAR_LIST] })
  expect(refusal(await call("mail_inbox"))).toBe(notGranted("Mail"))
  expect(refusal(await call("mail_attachment", { message: "m-quote", attachment: "att-quote" }))).toBe(NOT_SEEN)
  expect(one.fake.calls()).toEqual({})
})

test("a service switched off has no tools and its permission is not asked for", () => {
  expect(servicesFor({ calendar: true, mail: true, drive: false, docs: false })).toEqual([calendar, mail])
  const calendarOnly = servicesFor({ calendar: true, mail: false, drive: false, docs: false })
  expect(calendarOnly).toEqual([calendar])
  expect(permissionsOf(calendarOnly).map((one) => one.scope)).not.toContain(MODIFY)
  expect(permissionsOf(servicesFor({ calendar: false, mail: true, drive: false, docs: false }))).toEqual([{ service: "Mail", scope: MODIFY }])
})

test("an answer carried only as text works the same: a thread read, a label write and an attachment save", async () => {
  const { one, call } = await caller({ ...asMail, fixture: { textOnly: true } })
  const thread = reply(await call("mail_thread", { thread: "t-quote" }))
  expect((thread as { messages: ReadonlyArray<{ plaintextBody: string }> }).messages[0]?.plaintextBody).toBe("The quote for the worktop is attached.")
  expect(storyOf(thread)).toEqual({ kind: "mail_thread", text: "worktop quote · bob@olai.example.com · 1 message" })
  const labelled = reply(await call("mail_label", { thread: "t-quote", add: ["waiting"] }))
  expect(labelled).toMatchObject({ labels: ["INBOX", "UNREAD", "waiting"] })
  expect(one.fake.gmail.threads().find((each) => each.id === "t-quote")?.labelIds).toEqual(["INBOX", "UNREAD", "Label_1"])
  const saved = reply(await call("mail_attachment", { message: "m-quote", attachment: "att-quote" }))
  expect(new Uint8Array(readFileSync(saved["path"] as string))).toEqual(QUOTE_PDF)
})

test("an attachment Gmail no longer has is refused in Google's words, and no file is written", async () => {
  const { one, call } = await caller(asMail)
  reply(await call("mail_thread", { thread: "t-quote" }))
  one.fake.gmail.lose("m-quote", "att-quote")
  expect(refusal(await call("mail_attachment", { message: "m-quote", attachment: "att-quote" }))).toBe("Google refused: Requested entity was not found.")
  expect(readdirSync(one.saved.root)).toEqual([])
})

test("an attachment Google takes a minute to send is saved; ones never sent are refused at five minutes and give their places back", async () => {
  const slow = holding((request) => request.url.includes("/attachments/"))
  const { calling, call } = await caller({ ...asMail, post: () => slow.post })
  reply(await call("mail_thread", { thread: "t-quote" }))
  const save = calling("mail_attachment", { message: "m-quote", attachment: "att-quote" })
  const outcome = await Effect.runPromise(Effect.gen(function*() {
    const first = yield* Effect.forkChild(save)
    yield* until(() => slow.held() === 1)
    yield* TestClock.adjust(Duration.toMillis(Duration.minutes(1)))
    slow.release(1)
    const saved = yield* Fiber.join(first)
    const stuck = yield* Effect.forEach(Array.from({ length: CONCURRENT_CALLS }), () => Effect.forkChild(save))
    yield* until(() => slow.held() === 1 + CONCURRENT_CALLS)
    // A fifth call waits for a place while the four downloads hold them.
    const inbox = yield* Effect.forkChild(calling("mail_inbox"))
    yield* TestClock.adjust(Duration.toMillis(DOWNLOAD) - 1)
    yield* until(() => true)
    const early = [...slow.aborted]
    expect(inbox.pollUnsafe()).toBeUndefined()
    yield* TestClock.adjust(1)
    return { saved, early, refused: yield* Effect.forEach(stuck, Fiber.join), inbox: yield* Fiber.join(inbox) }
  }).pipe(Effect.provide(TestClock.layer())))
  expect(new Uint8Array(readFileSync(reply(outcome.saved)["path"] as string))).toEqual(QUOTE_PDF)
  expect(outcome.early).toEqual([])
  expect(outcome.refused.map(refusal)).toEqual(Array.from({ length: CONCURRENT_CALLS }, () => SAID.slow))
  expect(slow.aborted.sort()).toEqual([2, 3, 4, 5])
  expect(reply(outcome.inbox)["threads"]).toBeDefined()
})
