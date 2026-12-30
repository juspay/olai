/**
 * GOOGLE'S TOOLS, AS A SCENARIO DRIVES THEM — the story line under a call, the
 * Google header line, and what the fake Google holds afterwards.
 *
 * An agent's calls are made by the scripted agent's `call tool <name> with
 * <json>`; what a step reads back is the page's `data-` attributes or the fake's
 * own record (its call counts, its answers and its calendar), never a model's
 * words.
 */

import * as assert from "node:assert"

import { After, Given, Then, When } from "@olai/tests/harness/runner.ts"
import { attr } from "@olai/tests/harness/selectors.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"
import { POLL_TIMEOUT } from "@olai/tests/harness/world.ts"

import { TESTID } from "../../src/testids.ts"
import { fakeGoogle } from "./google_connect_steps.ts"

// ── the story line ────────────────────────────────────────────────────

Then("the Google {word} story says {string}", async function (this: OlaiWorld, kind: string, text: string) {
  const stories = this.frontLane().locator(`${attr("data-testid", TESTID.googleStory)}${attr("data-google-story", kind)}`)
  await this.waitUntil(async () => (await stories.allTextContents()).some((said) => said.includes(text)), `a Google ${kind} story saying ${text}`)
})

Then("the conversation has {int} Google {word} stories", async function (this: OlaiWorld, count: number, kind: string) {
  const stories = this.frontLane().locator(`${attr("data-testid", TESTID.googleStory)}${attr("data-google-story", kind)}`)
  await this.waitUntil(async () => (await stories.count()) === count, `${count} Google ${kind} stories`)
})

const headerLine = (world: OlaiWorld) => world.wholeWindow().locator(attr("data-testid", TESTID.google)).first()

Then("the Google header line says {string} in tone {word}", async function (this: OlaiWorld, words: string, tone: string) {
  await this.readStatus(async () => {
    const line = headerLine(this)
    await this.waitUntil(async () => {
      const dot = await line.locator("[data-health]").getAttribute("data-health")
      return dot === tone && (await line.innerText()).includes(words)
    }, `the Google header line to say ${JSON.stringify(words)} in tone ${tone}`)
  })
})

Given("the fake Google asks before every read of the thread {string}", function (this: OlaiWorld, thread: string) {
  fakeGoogle(this).gmail.askOnEveryRead(thread)
})

// ── the fake's record ─────────────────────────────────────────────────

Then("the fake Google received {int} {word} call(s)", function (this: OlaiWorld, count: number, tool: string) {
  assert.equal(fakeGoogle(this).calls()[tool] ?? 0, count)
})

Then("the fake Google received no calls at all", function (this: OlaiWorld) {
  assert.deepEqual(fakeGoogle(this).calls(), {})
})

/** The choices olai answered Google's questions about one of Google's tools with, in order. */
Then("olai answered Google's question(s) about {word} with {string}", async function (this: OlaiWorld, tool: string, choices: string) {
  const sent = () => fakeGoogle(this).answers().filter((one) => one.tool === tool).map((one) => one.choice).join(", ")
  await this.waitUntil(async () => sent() === choices, `olai to answer Google about ${tool} with ${choices}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; it answered ${JSON.stringify(sent())}`)
  })
})

// ── the fake's calendar ───────────────────────────────────────────────

const titled = (world: OlaiWorld, title: string) => fakeGoogle(world).calendar.events().filter((event) => event.summary === title).length

Then("the fake calendar holds {int} event(s) titled {string}", async function (this: OlaiWorld, count: number, title: string) {
  await this.waitUntil(async () => titled(this, title) === count, `the fake calendar to hold ${count} events titled ${title}`)
})

Then("the fake calendar no longer holds the event {string}", async function (this: OlaiWorld, id: string) {
  await this.waitUntil(async () => !fakeGoogle(this).calendar.events().some((event) => event.id === id), `the event ${id} to be gone`)
})

Then("the fake calendar's event titled {string} repeats {string} with a video link", function (this: OlaiWorld, title: string, rule: string) {
  const event = fakeGoogle(this).calendar.events().find((one) => one.summary === title)
  assert.deepEqual([event?.recurrence, event?.conferenceData?.videoEntryPoint?.uri], [[rule], "https://meet.google.com/olai-example"])
})

// ── the fake's documents ──────────────────────────────────────────────

Then("the fake document {string} holds the comment {string} on {string}", async function (this: OlaiWorld, document: string, comment: string, passage: string) {
  const quoted = () => fakeGoogle(this).docs.comments(document).find((one) => one.commentId === comment)?.plainTextQuote
  await this.waitUntil(async () => quoted() === passage, `the comment ${comment} on ${JSON.stringify(passage)} in ${document}`)
})

Then("the fake document {string} has the comment {string} resolved after the reply {string}", function (this: OlaiWorld, document: string, comment: string, reply: string) {
  const thread = fakeGoogle(this).docs.comments(document).find((one) => one.commentId === comment)
  assert.deepEqual([thread?.status, thread?.replies.map((post) => post.content)], ["RESOLVED", [reply, ""]])
})

Then("the fake document {string} holds {int} open suggestion(s)", async function (this: OlaiWorld, document: string, count: number) {
  const open = () => fakeGoogle(this).docs.suggestions(document).filter((one) => one.status === "OPEN").length
  await this.waitUntil(async () => open() === count, `${count} open suggestions in ${document}`)
})

/** The text as Google keeps it while suggestions wait: what the document held before any. */
Then("the fake document {string} still reads as it did", function (this: OlaiWorld, document: string) {
  const found = fakeGoogle(this).drive.find(document)
  if ("error" in found || found.file.document === undefined) throw new Error(`the fake Drive holds no document ${document}`)
  const seeded = found.file.document.paragraphs.map((paragraph) => `${typeof paragraph === "string" ? paragraph : paragraph.join("")}\n`).join("")
  assert.equal(fakeGoogle(this).docs.text(document), seeded)
})

Then("accepting every suggestion in the fake document {string} would make it read {string}", function (this: OlaiWorld, document: string, text: string) {
  assert.equal(fakeGoogle(this).docs.accepted(document), text.replaceAll("\\n", "\n"))
})

// ── the tools olai offers ─────────────────────────────────────────────

/** The tools olai's MCP face lists, by name, asked the way an agent asks. */
const listed = async (world: OlaiWorld): Promise<ReadonlyArray<string>> => {
  const response = await fetch(new URL("/mcp", world.baseUrl), {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  })
  const reply = await response.json() as { result?: { tools?: ReadonlyArray<{ name: string }> } }
  return (reply.result?.tools ?? []).map((tool) => tool.name)
}

Then("olai offers {int} Google {word} tool(s)", async function (this: OlaiWorld, count: number, service: string) {
  await this.waitUntil(
    async () => (await listed(this)).filter((tool) => tool.startsWith(`google_${service}_`)).length === count,
    `olai to offer ${count} google_${service}_ tools`,
  )
})

// ── the fake's mailbox ────────────────────────────────────────────────

const threadLabels = (world: OlaiWorld, thread: string): ReadonlyArray<string> => {
  const found = fakeGoogle(world).gmail.threads().find((one) => one.id === thread)
  if (found === undefined) throw new Error(`the fake mailbox holds no thread ${thread}`)
  return found.labelIds
}

/** `none`, or the label ids as Gmail keeps them, comma-separated, in order. */
Then("the fake mailbox thread {string} carries the labels {string}", async function (this: OlaiWorld, thread: string, labels: string) {
  const expected = labels === "none" ? [] : labels.split(",").map((one) => one.trim())
  await this.waitUntil(async () => threadLabels(this, thread).join(",") === expected.join(","), `thread ${thread} to carry ${labels}`)
})

Given("the fake mailbox holds a thread {string} with messages {string} and {string}", function (this: OlaiWorld, thread: string, first: string, second: string) {
  fakeGoogle(this).gmail.add({
    id: thread,
    labelIds: ["INBOX"],
    messages: [
      { id: first, subject: "first message", sender: "bob@olai.example.com", toRecipients: ["alice@olai.example.com"], date: "2026-08-12T07:00:00Z", plaintextBody: "first", attachments: [] },
      { id: second, subject: "second message", sender: "bob@olai.example.com", toRecipients: ["alice@olai.example.com"], date: "2026-08-12T07:05:00Z", plaintextBody: "second", attachments: [] },
    ],
  })
})

/** A message's own labels, as Gmail keeps them: per message, not the thread's union. */
const messageLabels = (world: OlaiWorld, message: string): ReadonlyArray<string> => {
  const found = fakeGoogle(world).gmail.threads().flatMap((thread) => thread.messages).find((one) => one.id === message)
  if (found === undefined) throw new Error(`the fake mailbox holds no message ${message}`)
  return found.labelIds ?? []
}

Then("the fake mailbox's message {string} carries the labels {string}", async function (this: OlaiWorld, message: string, labels: string) {
  const expected = labels === "none" ? [] : labels.split(",").map((one) => one.trim())
  await this.waitUntil(async () => messageLabels(this, message).join(",") === expected.join(","), `message ${message} to carry ${labels}`)
})

/** The thread carries the label a person names, by the id the fake's labels hold for it. */
Then("the fake mailbox thread {string} carries the label named {string}", async function (this: OlaiWorld, thread: string, name: string) {
  const label = fakeGoogle(this).gmail.labels().find((one) => one.name === name)
  if (label === undefined) throw new Error(`the fake mailbox holds no label ${name}`)
  await this.waitUntil(async () => threadLabels(this, thread).includes(label.labelId), `thread ${thread} to carry the label ${name}`)
})

Then("the fake mailbox's label {string} is coloured {string}", function (this: OlaiWorld, name: string, preset: string) {
  assert.equal(fakeGoogle(this).gmail.labels().find((one) => one.name === name)?.colorPreset, preset)
})

Then("the fake mailbox holds {int} draft(s)", function (this: OlaiWorld, count: number) {
  assert.equal(fakeGoogle(this).gmail.drafts().length, count)
})

Then("the fake mailbox's draft {int} is to {string} in thread {string}", function (this: OlaiWorld, at: number, to: string, thread: string) {
  const draft = fakeGoogle(this).gmail.drafts()[at - 1]
  assert.deepEqual([draft?.to.join(", "), draft?.threadId], [to, thread])
})

/** NOTHING SENDS MAIL: after every scenario with a fake Google, Google's three
 *  sending tools were never called. */
After(function (this: OlaiWorld) {
  if (this.google === undefined) return
  const calls = this.google.calls()
  assert.deepEqual([calls["send_message"] ?? 0, calls["reply"] ?? 0, calls["forward"] ?? 0], [0, 0, 0], "olai asked the fake Google to send mail")
})

// ── answering an invitation ───────────────────────────────────────────

Then("the fake calendar's event {string} carries my answer {string} with the comment {string}", function (this: OlaiWorld, id: string, answer: string, comment: string) {
  const mine = fakeGoogle(this).calendar.events().find((event) => event.id === id)?.attendees?.find((attendee) => attendee.self === true)
  assert.deepEqual([mine?.responseStatus, mine?.comment], [answer, comment])
})

Then("Google mailed {string} about the answer to {string}", function (this: OlaiWorld, level: string, id: string) {
  const told = fakeGoogle(this).calendar.notified().filter((one) => one.tool === "respond_to_event" && one.event === id)
  assert.deepEqual(told.map((one) => one.level), [level])
})
