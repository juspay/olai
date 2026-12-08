/**
 * MAIL'S LABELS, as an agent calls them, against the fake Google's mailbox
 * over a real socket. What each test holds is the fake's labels and thread
 * labels, or its call counts; never a reply's wording alone.
 */

import { afterEach, expect, test } from "bun:test"

import { storyOf } from "../browser/story.ts"
import { refusal, reply, type Session, toolCaller } from "../google.testlib.ts"
import { isSystem } from "./mailbox.ts"
import { mail } from "./index.ts"
import { MODIFY } from "./tools.ts"

const opened: Session[] = []
afterEach(async () => {
  await Promise.all(opened.splice(0).map((one) => one.stop()))
})

const caller = toolCaller([mail], opened)
const asMail = { scopes: [MODIFY] }

const threadLabels = (one: Session, thread: string) => one.fake.gmail.threads().find((each) => each.id === thread)?.labelIds
const messageLabels = (one: Session, message: string) =>
  one.fake.gmail.threads().flatMap((thread) => thread.messages).find((each) => each.id === message)?.labelIds
const labelNamed = (one: Session, name: string) => one.fake.gmail.labels().find((each) => each.name === name)

test("list answers Gmail's system labels and the person's, and a later label write makes no second list_labels call", async () => {
  const { one, call } = await caller(asMail)
  const found = reply(await call("mail_labels"))
  const labels = (found as { labels: ReadonlyArray<{ name: string; labelType: string }> }).labels
  expect(labels.map((label) => [label.name, label.labelType])).toEqual([
    ["INBOX", "SYSTEM"], ["UNREAD", "SYSTEM"], ["STARRED", "SYSTEM"], ["IMPORTANT", "SYSTEM"], ["TRASH", "SYSTEM"], ["SENT", "SYSTEM"], ["DRAFT", "SYSTEM"],
    ["waiting", "USER"], ["kitchen", "USER"],
  ])
  expect(storyOf(found)).toEqual({ kind: "mail_labels", text: "9 labels" })
  reply(await call("mail_label", { thread: "t-delivery", add: ["waiting"] }))
  expect(threadLabels(one, "t-delivery")).toEqual(["INBOX", "Label_1"])
  expect(one.fake.calls()).toMatchObject({ list_labels: 1, label_thread: 1 })
})

test("a made label can be put on a thread, a nested name makes its parents, and an existing name in another case makes nothing", async () => {
  const { one, call } = await caller(asMail)
  const made = reply(await call("mail_label_create", { name: "paid" }))
  expect(made).toMatchObject({ created: true, name: "paid", labelType: "USER" })
  expect(storyOf(made)).toEqual({ kind: "mail_label_create", text: "made label · paid" })
  const id = made["labelId"] as string
  expect(labelNamed(one, "paid")?.labelId).toBe(id)
  reply(await call("mail_label", { thread: "t-delivery", add: ["paid"] }))
  expect(threadLabels(one, "t-delivery")).toEqual(["INBOX", id])

  const nested = reply(await call("mail_label_create", { name: "house/kitchen" }))
  expect(nested["name"]).toBe("house/kitchen")
  expect(one.fake.gmail.labels().map((label) => label.name)).toContain("house")
  expect(one.fake.gmail.labels().map((label) => label.name)).toContain("house/kitchen")
  expect(labelNamed(one, "house")?.name).toBe("house")

  const exists = reply(await call("mail_label_create", { name: "PAID" }))
  expect(exists).toMatchObject({ created: false, name: "paid" })
  expect(storyOf(exists)).toEqual({ kind: "mail_label_create", text: "label exists · paid" })
  expect(one.fake.calls()["create_label"]).toBe(2)
})

test("a label goes by its id and a system label in any case, and a star comes off again", async () => {
  const { one, call } = await caller(asMail)
  reply(await call("mail_label", { thread: "t-quote", add: ["Label_1"] }))
  expect(threadLabels(one, "t-quote")).toEqual(["INBOX", "UNREAD", "Label_1"])
  reply(await call("mail_label", { thread: "t-quote", add: ["starred"] }))
  expect(threadLabels(one, "t-quote")).toEqual(["INBOX", "UNREAD", "Label_1", "STARRED"])
  reply(await call("mail_label", { thread: "t-quote", remove: ["STARRED"] }))
  expect(threadLabels(one, "t-quote")).toEqual(["INBOX", "UNREAD", "Label_1"])
  reply(await call("mail_archive", { thread: "t-delivery" }))
  expect(threadLabels(one, "t-delivery")).toEqual([])
  reply(await call("mail_label", { thread: "t-delivery", add: ["inbox"] }))
  expect(threadLabels(one, "t-delivery")).toEqual(["INBOX"])
})

test("Gmail's own Trash, spam, draft and sent labels are refused in words, before anything is sent", async () => {
  const { one, call } = await caller(asMail)
  for (const [name, words] of [
    ["TRASH", "google_mail_untrash"],
    ["SPAM", "spam"],
    ["DRAFT", "drafts"],
    ["SENT", "mail you send"],
  ] as const) {
    expect(refusal(await call("mail_label", { thread: "t-quote", add: [name] })), name).toContain(words)
  }
  expect(refusal(await call("mail_label", { thread: "t-quote", add: ["waiting"], remove: ["waiting"] }))).toBe("a label cannot be both added and removed")
  expect(one.fake.calls()["label_thread"]).toBeUndefined()
  expect(one.fake.calls()["unlabel_thread"]).toBeUndefined()
})

test("exactly one of thread or message: both or neither is refused with no call", async () => {
  const { one, call } = await caller(asMail)
  expect(refusal(await call("mail_label", { add: ["waiting"] }))).toBe("supply exactly one of `thread` or `message`")
  expect(refusal(await call("mail_label", { thread: "t-quote", message: "m-quote", add: ["waiting"] }))).toBe("supply exactly one of `thread` or `message`")
  expect(one.fake.calls()).toEqual({})
})

test("isSystem reads Gmail's reserved ids when labelType is absent", () => {
  expect(isSystem({ id: "INBOX" })).toBe(true)
  expect(isSystem({ id: "Label_7", type: "SYSTEM" })).toBe(true)
  expect(isSystem({ id: "Label_7" })).toBe(false)
  expect(isSystem({ id: "CHAT" })).toBe(true)
  expect(isSystem({ id: "SPAM" })).toBe(true)
})

test("one message of a two-message thread carries the label and the other does not; a thread write then reaches both", async () => {
  const { one, call } = await caller(asMail)
  one.fake.gmail.add({
    id: "t-two",
    labelIds: ["INBOX"],
    messages: [
      { id: "m-two-1", subject: "first", sender: "bob@olai.example.com", toRecipients: [], date: "2026-08-12T07:00:00Z", plaintextBody: "first", attachments: [] },
      { id: "m-two-2", subject: "second", sender: "bob@olai.example.com", toRecipients: [], date: "2026-08-12T07:05:00Z", plaintextBody: "second", attachments: [] },
    ],
  })
  const oneMessage = reply(await call("mail_label", { message: "m-two-1", add: ["waiting"] }))
  expect(oneMessage).toMatchObject({ action: "label", message: "m-two-1", labels: ["INBOX", "waiting"], added: ["waiting"], removed: [] })
  expect(storyOf(oneMessage)).toEqual({ kind: "mail_label", text: "labelled · one message · +waiting" })
  expect(messageLabels(one, "m-two-1")).toEqual(["INBOX", "Label_1"])
  expect(messageLabels(one, "m-two-2")).toEqual(["INBOX"])
  expect(threadLabels(one, "t-two")).toEqual(["INBOX", "Label_1"])
  expect(one.fake.calls()["update_message_labels"]).toBe(1)
  reply(await call("mail_label", { thread: "t-two", add: ["kitchen"] }))
  expect(messageLabels(one, "m-two-1")).toEqual(["INBOX", "Label_1", "Label_2"])
  expect(messageLabels(one, "m-two-2")).toEqual(["INBOX", "Label_2"])
  expect(threadLabels(one, "t-two")).toEqual(["INBOX", "Label_1", "Label_2"])
  reply(await call("mail_trash", { thread: "t-two" }))
  reply(await call("mail_untrash", { thread: "t-two" }))
  expect(messageLabels(one, "m-two-1")).toEqual(["Label_1", "Label_2", "INBOX"])
  expect(messageLabels(one, "m-two-2")).toEqual(["Label_2", "INBOX"])
  expect(messageLabels(one, "m-two-2")).not.toContain("Label_1")
})

test("a rename reaches the label the mail already carries, and the old name is refused as missing", async () => {
  const { one, call } = await caller(asMail)
  const made = reply(await call("mail_label_create", { name: "paid" }))
  const id = made["labelId"] as string
  reply(await call("mail_label", { thread: "t-quote", add: ["paid"] }))
  expect(threadLabels(one, "t-quote")).toEqual(["INBOX", "UNREAD", id])

  const renamed = reply(await call("mail_label_update", { label: "paid", name: "invoices" }))
  expect(renamed).toMatchObject({ labelId: id, name: "invoices", was: "paid" })
  expect(storyOf(renamed)).toEqual({ kind: "mail_label_update", text: "renamed label · paid → invoices" })
  expect(labelNamed(one, "invoices")?.labelId).toBe(id)
  expect(labelNamed(one, "paid")).toBeUndefined()
  // The thread kept the label, and Gmail now shows its new name for the same id.
  expect(threadLabels(one, "t-quote")).toEqual(["INBOX", "UNREAD", id])
  const listed = reply(await call("mail_labels"))
  expect((listed as { labels: ReadonlyArray<{ name: string; labelId: string }> }).labels.find((label) => label.labelId === id)?.name).toBe("invoices")

  reply(await call("mail_label", { thread: "t-delivery", add: ["invoices"] }))
  expect(threadLabels(one, "t-delivery")).toEqual(["INBOX", id])
  expect(refusal(await call("mail_label", { thread: "t-delivery", add: ["paid"] }))).toContain('this mailbox has no label "paid"')
  expect(one.fake.calls()["label_thread"]).toBe(2)
})

test("a colour reaches Gmail as its own preset name, list_labels shows it, and a word outside the 21 is refused by the schema", async () => {
  const { one, call } = await caller(asMail)
  const recoloured = reply(await call("mail_label_update", { label: "waiting", colour: "dark_green" }))
  expect(recoloured).toMatchObject({ name: "waiting", colorPreset: "LABEL_COLOR_PRESET_DARK_GREEN" })
  expect(storyOf(recoloured)).toEqual({ kind: "mail_label_update", text: "recoloured label · waiting · dark_green" })
  expect(labelNamed(one, "waiting")?.colorPreset).toBe("LABEL_COLOR_PRESET_DARK_GREEN")
  const listed = reply(await call("mail_labels"))
  expect((listed as { labels: ReadonlyArray<{ name: string; colorPreset?: string }> }).labels.find((label) => label.name === "waiting")?.colorPreset)
    .toBe("LABEL_COLOR_PRESET_DARK_GREEN")
  expect(refusal(await call("mail_label_update", { label: "waiting", colour: "chartreuse" }))).toContain("colour")
  expect(one.fake.calls()["update_label"]).toBe(1)
})

test("a same-name call with no colour is refused, and a rename-only line says nothing about a colour already there", async () => {
  const { one, call } = await caller(asMail)
  reply(await call("mail_label_update", { label: "waiting", colour: "red" }))
  const renamed = reply(await call("mail_label_update", { label: "waiting", name: "invoices" }))
  expect(storyOf(renamed)).toEqual({ kind: "mail_label_update", text: "renamed label · waiting → invoices" })
  expect(renamed["colour"]).toBeUndefined()
  expect(refusal(await call("mail_label_update", { label: "invoices", name: "invoices" }))).toBe('the label is already named "invoices"; supply a different name or a colour')
  expect(one.fake.calls()["update_label"]).toBe(2)
})

test("both a rename and a colour are one call, and its line says both", async () => {
  const { one, call } = await caller(asMail)
  const both = reply(await call("mail_label_update", { label: "waiting", name: "invoices", colour: "red" }))
  expect(both).toMatchObject({ name: "invoices", was: "waiting", colorPreset: "LABEL_COLOR_PRESET_RED" })
  expect(storyOf(both)).toEqual({ kind: "mail_label_update", text: "renamed label · waiting → invoices · red" })
  expect(one.fake.calls()["update_label"]).toBe(1)
})

test("nothing to change, a system label, and a name another label holds are each refused before a call", async () => {
  const { one, call } = await caller(asMail)
  expect(refusal(await call("mail_label_update", { label: "waiting" }))).toBe("supply `name`, `colour`, or both: there is nothing to change")
  expect(refusal(await call("mail_label_update", { label: "INBOX", name: "the inbox" }))).toContain("system label")
  reply(await call("mail_label_create", { name: "paid" }))
  expect(refusal(await call("mail_label_update", { label: "paid", name: "kitchen" }))).toBe('the label named "kitchen" already exists; choose another name')
  expect(refusal(await call("mail_label_update", { label: "nowhere", name: "anywhere" }))).toContain('this mailbox has no label "nowhere"')
  expect(one.fake.calls()["update_label"]).toBeUndefined()
})
