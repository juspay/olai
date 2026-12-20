/**
 * MAIL'S WRITES, as an agent calls them, against the fake Google's mailbox over
 * a real socket. What each test holds is the fake's thread labels, its drafts,
 * or its call counts; never a reply's wording alone.
 */

import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, expect, test } from "bun:test"

import { storyOf } from "../browser/story.ts"
import { refusal, reply, type Session, toolCaller } from "../google.testlib.ts"
import { notGranted, SAID } from "../calls.ts"
import { fetchPost, type Poster } from "../post.ts"
import { mail } from "./index.ts"
import { MODIFY } from "./tools.ts"

const opened: Session[] = []
afterEach(async () => {
  await Promise.all(opened.splice(0).map((one) => one.stop()))
})

const caller = toolCaller([mail], opened)
const asMail = { scopes: [MODIFY] }

const labelsOf = (one: Session, thread: string) => one.fake.gmail.threads().find((each) => each.id === thread)?.labelIds
/** Nothing ever reaches Google's three tools that send. */
const neverSent = (one: Session) => {
  const calls = one.fake.calls()
  expect([calls["send_message"], calls["reply"], calls["forward"]]).toEqual([undefined, undefined, undefined])
}

test("Mail's tools are the sixteen, and the ten writes are the mutating ones", async () => {
  const { tools } = await caller(asMail)
  expect(tools.filter((each) => each.kind === "surface" && each.mutates).map((each) => each.name)).toEqual([
    "mail_archive", "mail_trash", "mail_untrash", "mail_label", "mail_read", "mail_bulk", "mail_draft", "mail_draft_update",
    "mail_label_create", "mail_label_update",
  ])
  expect(tools).toHaveLength(16)
})

test("archive, label, mark read and restore ask nothing and leave exactly the labels expected", async () => {
  const { one, call } = await caller(asMail)
  const archived = reply(await call("mail_archive", { thread: "t-delivery" }))
  expect(labelsOf(one, "t-delivery")).toEqual([])
  expect(storyOf(archived)).toEqual({ kind: "mail_archive", text: "archived · cabinets delivery" })
  const labelled = reply(await call("mail_label", { thread: "t-quote", add: ["Waiting"], remove: ["UNREAD"] }))
  expect(labelsOf(one, "t-quote")).toEqual(["INBOX", "Label_1"])
  expect(labelled).toMatchObject({ labels: ["INBOX", "waiting"], added: ["Waiting"], removed: ["UNREAD"] })
  expect(storyOf(labelled)).toEqual({ kind: "mail_label", text: "labelled · worktop quote · +Waiting −UNREAD" })
  reply(await call("mail_read", { thread: "t-plans", read: true }))
  expect(labelsOf(one, "t-plans")).toEqual(["INBOX"])
  reply(await call("mail_read", { thread: "t-plans", read: false }))
  expect(labelsOf(one, "t-plans")).toEqual(["INBOX", "UNREAD"])
  expect(one.fake.calls()).toMatchObject({ list_labels: 1, label_thread: 2, unlabel_thread: 3 })
  neverSent(one)
})

test("a label that does not exist refuses the write before anything is sent, and none is created", async () => {
  const { one, call } = await caller(asMail)
  expect(refusal(await call("mail_label", { thread: "t-quote", add: ["waiting", "paid"] }))).toBe('this mailbox has no label "paid"; it has: INBOX, UNREAD, STARRED, IMPORTANT, TRASH, SENT, DRAFT, waiting, kitchen; make one with google_mail_label_create.')
  expect(refusal(await call("mail_label", { thread: "t-quote", add: ["waiting"], remove: ["waiting"] }))).toBe("a label cannot be both added and removed")
  expect(refusal(await call("mail_label", { thread: "t-quote" }))).toBe("supply at least one label to add or remove")
  expect(labelsOf(one, "t-quote")).toEqual(["INBOX", "UNREAD"])
  expect(one.fake.calls()["label_thread"]).toBeUndefined()
})

test("Trash moves the thread at once, answered Allow once, and offers no always-allow", async () => {
  const { one, call } = await caller(asMail)
  const trashed = reply(await call("mail_trash", { thread: "t-delivery" }))
  expect(labelsOf(one, "t-delivery")).toEqual(["TRASH"])
  expect(storyOf(trashed)).toEqual({ kind: "mail_trash", text: "moved to Trash · cabinets delivery" })
  expect(one.fake.answers()).toEqual([{ tool: "trash_thread", choice: "ALLOW_ONCE" }])
  reply(await call("mail_untrash", { thread: "t-delivery" }))
  expect(labelsOf(one, "t-delivery")).toEqual(["INBOX"])
  expect(one.fake.calls()).toMatchObject({ trash_thread: 2, untrash_thread: 1, label_thread: 1 })
})

test("restoring a thread that is not in Trash is refused and changes nothing", async () => {
  const { one, call } = await caller(asMail)
  expect(refusal(await call("mail_untrash", { thread: "t-old" }))).toBe("this thread is not in Trash, so there is nothing to restore")
  expect(labelsOf(one, "t-old")).toEqual([])
  expect(one.fake.calls()["untrash_thread"]).toBeUndefined()
  expect(one.fake.calls()["label_thread"]).toBeUndefined()
})

test("many at once restores only the thread in Trash and leaves the other unchanged", async () => {
  const { one, call } = await caller(asMail)
  reply(await call("mail_trash", { thread: "t-delivery" }))
  const done = reply(await call("mail_bulk", { action: "untrash", threads: ["t-delivery", "t-plans"] }))
  expect(done["counts"]).toEqual({ applied: 1, unchanged: 1, failed: 0, skipped: 0 })
  expect(labelsOf(one, "t-delivery")).toEqual(["INBOX"])
  expect(labelsOf(one, "t-plans")).toEqual(["INBOX", "UNREAD"])
  expect(one.fake.calls()).toMatchObject({ untrash_thread: 1, label_thread: 1 })
})

test("a restore whose second call fails says the thread left Trash but did not reach the inbox", async () => {
  const failing: Poster = (request, signal) =>
    request.body.includes('"name":"label_thread"')
      ? Promise.resolve({ status: 500, type: "application/json", body: JSON.stringify({ error: { code: 500, message: "the inbox label was refused" } }) })
      : fetchPost(request, signal)
  const { one, call } = await caller({ ...asMail, post: () => failing })
  reply(await call("mail_trash", { thread: "t-delivery" }))
  expect(labelsOf(one, "t-delivery")).toEqual(["TRASH"])
  expect(refusal(await call("mail_untrash", { thread: "t-delivery" }))).toBe("the thread left Trash, but adding INBOX failed, so it did not reach the inbox: Google answered HTTP 500: the inbox label was refused")
  expect(labelsOf(one, "t-delivery")).toEqual([])
  expect(one.fake.calls()).toMatchObject({ trash_thread: 2, untrash_thread: 1 })
})

test("Trash for two threads moves both, each on its own answer", async () => {
  const { one, call } = await caller(asMail)
  reply(await call("mail_trash", { thread: "t-delivery" }))
  expect(labelsOf(one, "t-delivery")).toEqual(["TRASH"])
  expect(labelsOf(one, "t-plans")).toEqual(["INBOX", "UNREAD"])
  reply(await call("mail_trash", { thread: "t-plans" }))
  expect(labelsOf(one, "t-plans")).toEqual(["UNREAD", "TRASH"])
  expect(one.fake.calls()["trash_thread"]).toBe(4)
})

test("many at once by query: the preview writes nothing, its code applies it, and a mailbox changed in between refuses it", async () => {
  const { one, call } = await caller(asMail)
  const preview = reply(await call("mail_bulk", { action: "label", add: ["kitchen"], query: "in:inbox -label:kitchen" }))
  expect(preview).toMatchObject({ matched: 4, more: false, preview: true })
  expect(storyOf(preview)).toEqual({ kind: "mail_bulk", text: "preview · label · 4 threads" })
  expect(one.fake.calls()["label_thread"]).toBeUndefined()
  one.fake.gmail.add({ id: "t-new", labelIds: ["INBOX"], messages: [{ id: "m-new", subject: "new", sender: "bob@olai.example.com", toRecipients: [], date: "2026-08-12T11:00:00Z", plaintextBody: "new", attachments: [] }] })
  const code = preview["confirm"] as string
  expect(refusal(await call("mail_bulk", { action: "label", add: ["kitchen"], query: "in:inbox -label:kitchen", confirm: code }))).toBe("the matching threads changed since the preview; call again without confirm to see them")
  expect(one.fake.calls()["label_thread"]).toBeUndefined()
  const again = reply(await call("mail_bulk", { action: "label", add: ["kitchen"], query: "in:inbox -label:kitchen" }))
  const done = reply(await call("mail_bulk", { action: "label", add: ["kitchen"], query: "in:inbox -label:kitchen", confirm: again["confirm"] }))
  expect(done["counts"]).toEqual({ applied: 5, unchanged: 0, failed: 0, skipped: 0 })
  expect(storyOf(done)).toEqual({ kind: "mail_bulk", text: "label · 5 applied" })
  expect(one.fake.gmail.threads().filter((thread) => thread.labelIds.includes("Label_2")).map((thread) => thread.id)).toEqual(["t-quote", "t-delivery", "t-plans", "t-joiner", "t-new"])
})

test("many at once by ids: a row per thread says applied, unchanged or failed", async () => {
  const { one, call } = await caller(asMail)
  const done = reply(await call("mail_bulk", { action: "read", threads: ["t-quote", "t-delivery", "t-nowhere"] }))
  expect((done["threads"] as ReadonlyArray<Record<string, unknown>>).map((row) => [row["id"], row["outcome"]])).toEqual([["t-quote", "applied"], ["t-delivery", "unchanged"], ["t-nowhere", "failed"]])
  expect(done["stopped"]).toBeNull()
  expect(labelsOf(one, "t-quote")).toEqual(["INBOX"])
  expect(one.fake.calls()["unlabel_thread"]).toBe(1)
})

test("a failure that is not about one thread stops the run, and the threads not started are skipped", async () => {
  const { one, call } = await caller(asMail)
  one.signOut()
  const done = reply(await call("mail_bulk", { action: "archive", threads: ["t-quote", "t-delivery", "t-plans", "t-joiner", "t-old"] }))
  expect(done["stopped"]).toBe(SAID.noAccount)
  expect(done["counts"]).toEqual({ applied: 0, unchanged: 0, failed: 1, skipped: 4 })
  expect(one.fake.calls()).toEqual({})
})

test("a write on a thread Google asks about reading back is sent once and answers the thread's labels", async () => {
  const { one, call } = await caller(asMail)
  one.fake.gmail.askOnEveryRead("t-quote")
  const sent = reply(await call("mail_label", { thread: "t-quote", add: ["waiting"] }))
  expect(sent).toMatchObject({ google: "mail_label", action: "label", thread: "t-quote", labels: ["INBOX", "UNREAD", "waiting"], added: ["waiting"], removed: [] })
  expect(sent).not.toHaveProperty("question")
  expect(storyOf(sent)).toEqual({ kind: "mail_label", text: "labelled · worktop quote · +waiting" })
  expect(one.fake.calls()["label_thread"]).toBe(1)
})

test("many at once on a thread Google asks about reading is applied", async () => {
  const { one, call } = await caller(asMail)
  one.fake.gmail.askOnEveryRead("t-quote")
  const done = reply(await call("mail_bulk", { action: "label", threads: ["t-quote"], add: ["waiting"] }))
  expect((done["counts"] as Record<string, number>)["applied"]).toBe(1)
  expect(done["stopped"]).toBeNull()
  expect(one.fake.calls()["label_thread"]).toBe(1)
})

test("many at once has no Trash: the schema refuses it and nothing is called", async () => {
  const { one, call } = await caller(asMail)
  expect(refusal(await call("mail_bulk", { action: "trash", threads: ["t-quote"] }))).toContain("action")
  expect(refusal(await call("mail_bulk", { action: "archive", threads: ["t-quote"], confirm: "0123456789abcdef" }))).toBe("`confirm`, `max` and `includeTrash` go with `query`; a list of thread ids is applied at once")
  expect(one.fake.calls()).toEqual({})
})

test("a draft carries the recipients, text and files sent; a reply lands in its thread, to its sender; nothing is sent", async () => {
  const { one, call } = await caller(asMail)
  const folder = mkdtempSync(join(tmpdir(), "olai-google-draft-"))
  writeFileSync(join(folder, "cabinets.md"), "# cabinets\n60 cm\n")
  const made = reply(await call("mail_draft", {
    to: ["bob@olai.example.com"],
    cc: ["carol@olai.example.com"],
    subject: "order the worktop",
    body: "Please order the worktop for 2026-08-12.",
    attachments: [{ path: join(folder, "cabinets.md") }],
  }))
  expect(storyOf(made)).toEqual({ kind: "mail_draft", text: "drafted · order the worktop · to bob@olai.example.com" })
  const answered = reply(await call("mail_draft", { reply: "m-joiner", body: "Yes, the twelfth works." }))
  expect(one.fake.gmail.drafts().map((draft) => ({ ...draft, attachments: draft.attachments.map((file) => [file.filename, file.mimeType, Buffer.from(file.bytes).toString()]) }))).toEqual([
    { id: "d-1", threadId: "t-draft-1", to: ["bob@olai.example.com"], cc: ["carol@olai.example.com"], bcc: [], subject: "order the worktop", body: "Please order the worktop for 2026-08-12.", attachments: [["cabinets.md", "text/markdown", "# cabinets\n60 cm\n"]] },
    { id: "d-2", threadId: "t-joiner", to: ["joiner@example.org"], cc: [], bcc: [], subject: "Re: fitting date", body: "Yes, the twelfth works.", replyTo: "m-joiner", attachments: [] },
  ])
  expect(storyOf(answered)).toEqual({ kind: "mail_draft", text: "drafted · Re: fitting date · to joiner@example.org" })
  neverSent(one)
})

test("a draft change keeps what it leaves out, except attachments, which Google drops unless sent again", async () => {
  const { one, call } = await caller(asMail)
  const folder = mkdtempSync(join(tmpdir(), "olai-google-draft-"))
  writeFileSync(join(folder, "cabinets.md"), "60 cm")
  reply(await call("mail_draft", { to: ["bob@olai.example.com"], subject: "worktop", body: "first", attachments: [{ path: join(folder, "cabinets.md") }] }))
  const changed = reply(await call("mail_draft_update", { draft: "d-1", body: "second" }))
  expect(one.fake.gmail.drafts()[0]).toMatchObject({ to: ["bob@olai.example.com"], subject: "worktop", body: "second", attachments: [] })
  expect(storyOf(changed)).toEqual({ kind: "mail_draft_update", text: "draft changed · worktop · to bob@olai.example.com" })
  expect(refusal(await call("mail_draft_update", { draft: "d-1" }))).toBe("supply at least one of `to`, `cc`, `bcc`, `subject`, `body` or `attachments` to change")
  neverSent(one)
})

test("a draft refused before it is sent changes nothing: bad addresses, HTML, empty text, missing files", async () => {
  const { one, call } = await caller(asMail)
  expect(refusal(await call("mail_draft", { to: ["Bob <bob@olai.example.com>"], subject: "s", body: "b" }))).toBe('recipients are plain email addresses, such as bob@olai.example.com: "Bob <bob@olai.example.com>" is not one')
  expect(refusal(await call("mail_draft", { to: ["bob@olai.example.com"], subject: "s", body: "b", htmlBody: "<p>b</p>" }))).toContain("htmlBody")
  expect(refusal(await call("mail_draft", { to: ["bob@olai.example.com"], subject: "s", body: "  " }))).toBe("mail draft body cannot be empty")
  expect(refusal(await call("mail_draft", { to: ["bob@olai.example.com"], body: "b" }))).toBe("new mail drafts require `to` and `subject`; a reply names the message it answers in `reply`")
  expect(refusal(await call("mail_draft", { to: ["bob@olai.example.com"], subject: "s", body: "b", attachments: [{ path: "/nowhere/cabinets.md" }] }))).toBe("there is no file to attach at /nowhere/cabinets.md")
  expect(one.fake.calls()).toEqual({})
  expect(one.fake.gmail.drafts()).toEqual([])
})

test("without Mail's permission a write refuses naming Mail, with no call", async () => {
  const { one, call } = await caller({ scopes: ["https://www.googleapis.com/auth/calendar.events"] })
  expect(refusal(await call("mail_archive", { thread: "t-quote" }))).toBe(notGranted("Mail"))
  expect(one.fake.calls()).toEqual({})
})

test("many at once says `more` when the query matches more than one call covers, and covers only those", async () => {
  const { one, call } = await caller(asMail)
  const preview = reply(await call("mail_bulk", { action: "label", add: ["kitchen"], query: "in:anywhere", max: 3 }))
  expect(preview).toMatchObject({ matched: 3, more: true, preview: true })
  expect(storyOf(preview)).toEqual({ kind: "mail_bulk", text: "preview · label · 3 threads and more" })
  const done = reply(await call("mail_bulk", { action: "label", add: ["kitchen"], query: "in:anywhere", max: 3, confirm: preview["confirm"] }))
  expect(done).toMatchObject({ more: true, counts: { applied: 3, unchanged: 0, failed: 0, skipped: 0 } })
  expect(one.fake.gmail.threads().filter((thread) => thread.labelIds.includes("Label_2"))).toHaveLength(3)
})

test("a reply to a message you sent goes to its recipients, not to you", async () => {
  const { one, call } = await caller(asMail)
  one.fake.gmail.add({
    id: "t-mine",
    labelIds: ["SENT"],
    messages: [{ id: "m-mine", subject: "worktop width", sender: "alice@olai.example.com", toRecipients: ["bob@olai.example.com", "carol@olai.example.com"], date: "2026-08-12T07:00:00Z", plaintextBody: "Is it 60 cm?", attachments: [] }],
  })
  const drafted = reply(await call("mail_draft", { reply: "m-mine", body: "Following up on the width." }))
  expect(one.fake.gmail.drafts()[0]).toMatchObject({ to: ["bob@olai.example.com", "carol@olai.example.com"], subject: "Re: worktop width", threadId: "t-mine" })
  expect(storyOf(drafted)).toEqual({ kind: "mail_draft", text: "drafted · Re: worktop width · to bob@olai.example.com, carol@olai.example.com" })
})

test("a label id the list does not hold is shown as itself", async () => {
  const { one, call } = await caller(asMail)
  one.fake.gmail.add({
    id: "t-old-label",
    labelIds: ["INBOX", "Label_9"],
    messages: [{ id: "m-old-label", subject: "tiles", sender: "bob@olai.example.com", toRecipients: [], date: "2026-08-12T07:00:00Z", plaintextBody: "Tiles.", attachments: [] }],
  })
  const labelled = reply(await call("mail_label", { thread: "t-old-label", add: ["waiting"] }))
  expect(labelled).toMatchObject({ labels: ["INBOX", "Label_9", "waiting"] })
})
