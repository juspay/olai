/**
 * GOOGLE'S TOOLS AND QUESTIONS, AS A SCENARIO DRIVES THEM — the story line
 * under a call, Google's question on the Google line, the person's choice, and
 * what the fake Google holds afterwards.
 *
 * An agent's calls are made by the scripted agent's `call tool <name> with
 * <json>`; what a step reads back is the page's `data-` attributes or the fake's
 * own record (its call counts and its calendar), never a model's words.
 */

import * as assert from "node:assert"

import { After, Then, When } from "@olai/tests/harness/runner.ts"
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

// ── Google's questions on the line ────────────────────────────────────

const questionAbout = async (world: OlaiWorld, tool: string) =>
  (await world.showPluginRow("google")).locator(`${attr("data-testid", TESTID.googleQuestion)}${attr("data-google-tool", tool)}`)

Then("the Google line asks about {string} with the choices {string}", async function (this: OlaiWorld, tool: string, choices: string) {
  const question = await questionAbout(this, tool)
  await question.waitFor({ state: "visible", timeout: POLL_TIMEOUT })
  const labels = await question.locator(attr("data-testid", TESTID.googleChoice)).allTextContents()
  assert.deepEqual(labels.map((label) => label.trim()), choices.split(" | "))
})

Then("the Google question about {string} shows Google's words {string}", async function (this: OlaiWorld, tool: string, words: string) {
  const question = await questionAbout(this, tool)
  await this.waitUntil(async () => (await question.innerText()).includes(words), `the question about ${tool} to show ${JSON.stringify(words)}`)
})

When("I choose {string} on the Google question about {string}", async function (this: OlaiWorld, label: string, tool: string) {
  const question = await questionAbout(this, tool)
  await this.press(question.locator(attr("data-testid", TESTID.googleChoice)).filter({ hasText: label }))
})

Then("the Google question about {string} shows {string} chosen", async function (this: OlaiWorld, tool: string, choice: string) {
  const question = await questionAbout(this, tool)
  await this.waitUntil(async () => (await question.getAttribute("data-google-chosen")) === choice, `${choice} to show as chosen`)
  await question.locator(attr("data-testid", TESTID.googleWithdraw)).waitFor({ state: "visible", timeout: POLL_TIMEOUT })
})

When("I withdraw the choice on the Google question about {string}", async function (this: OlaiWorld, tool: string) {
  const question = await questionAbout(this, tool)
  await this.press(question.locator(attr("data-testid", TESTID.googleWithdraw)))
  await this.waitUntil(async () => (await question.getAttribute("data-google-chosen")) === null, "the choice to be withdrawn")
})

Then("the Google line asks nothing", async function (this: OlaiWorld) {
  const row = await this.showPluginRow("google")
  await this.waitUntil(async () => (await row.locator(attr("data-testid", TESTID.googleQuestion)).count()) === 0, "no question on the Google line")
})

/** Questions told apart by Google's own words, for when two are about the same tool. */
const questionSaying = async (world: OlaiWorld, words: string) =>
  (await world.showPluginRow("google")).locator(attr("data-testid", TESTID.googleQuestion)).filter({ hasText: words })

Then("the Google line holds {int} question(s)", async function (this: OlaiWorld, count: number) {
  const row = await this.showPluginRow("google")
  await this.waitUntil(async () => (await row.locator(attr("data-testid", TESTID.googleQuestion)).count()) === count, `${count} questions on the Google line`)
})

When("I choose {string} on the Google question that says {string}", async function (this: OlaiWorld, label: string, words: string) {
  const question = await questionSaying(this, words)
  await this.press(question.locator(attr("data-testid", TESTID.googleChoice)).filter({ hasText: label }))
  await this.waitUntil(async () => (await question.getAttribute("data-google-chosen")) !== null, `a choice on the question saying ${words}`)
})

When("I dismiss the Google question that says {string}", async function (this: OlaiWorld, words: string) {
  const question = await questionSaying(this, words)
  await this.press(question.locator(attr("data-testid", TESTID.googleDismiss)))
  await this.waitUntil(async () => (await question.count()) === 0, `the question saying ${words} to be gone`)
})

// ── Google's questions under the call, and on the header line ─────────

/** The words left under a call once its question is gone (`browser/story.tsx`'s
 *  `ASKED_BEFORE`), spelled here so the browser half stays off this graph. */
const ASKED_BEFORE = "Google asked before this call ran."

const asked = (world: OlaiWorld) =>
  world.frontLane().locator(`${attr("data-testid", TESTID.googleStory)}${attr("data-google-story", "asked")}`)

const askedAbout = (world: OlaiWorld, tool: string) =>
  asked(world).locator(`${attr("data-testid", TESTID.googleQuestion)}${attr("data-google-tool", tool)}`).last()

Then("Google's question about {string} stands under the call", async function (this: OlaiWorld, tool: string) {
  await askedAbout(this, tool).waitFor({ state: "visible", timeout: POLL_TIMEOUT })
})

When("I choose {string} under the call on Google's question about {string}", async function (this: OlaiWorld, label: string, tool: string) {
  const question = askedAbout(this, tool)
  await this.press(question.locator(attr("data-testid", TESTID.googleChoice)).filter({ hasText: label }))
  await this.waitUntil(async () => (await question.getAttribute("data-google-chosen")) !== null, `a choice under the call on the question about ${tool}`)
})

When("I dismiss Google's question about {string} under the call", async function (this: OlaiWorld, tool: string) {
  const question = askedAbout(this, tool)
  await this.press(question.locator(attr("data-testid", TESTID.googleDismiss)))
})

Then("every call Google asked about says Google asked before it ran", async function (this: OlaiWorld) {
  await this.waitUntil(async () => {
    const all = await asked(this).allInnerTexts()
    return all.length > 0 && all.every((said) => said.trim() === ASKED_BEFORE)
  }, `every call Google asked about to say ${JSON.stringify(ASKED_BEFORE)}`)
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

When("I choose {string} in the Google header line's panel on the question about {string}", async function (this: OlaiWorld, label: string, tool: string) {
  await this.readStatus(async () => {
    await this.press(headerLine(this))
    const panel = this.page.locator(attr("data-testid", TESTID.googlePanel))
    await panel.waitFor({ state: "visible", timeout: POLL_TIMEOUT })
    const question = panel.locator(`${attr("data-testid", TESTID.googleQuestion)}${attr("data-google-tool", tool)}`)
    await this.press(question.locator(attr("data-testid", TESTID.googleChoice)).filter({ hasText: label }))
    await this.waitUntil(async () => (await question.getAttribute("data-google-chosen")) !== null, `a choice in the Google panel on the question about ${tool}`)
  })
})

// ── the fake's record ─────────────────────────────────────────────────

Then("the fake Google received {int} {word} call(s)", function (this: OlaiWorld, count: number, tool: string) {
  assert.equal(fakeGoogle(this).calls()[tool] ?? 0, count)
})

Then("the fake Google received no calls at all", function (this: OlaiWorld) {
  assert.deepEqual(fakeGoogle(this).calls(), {})
})

// ── the fake's calendar ───────────────────────────────────────────────

const titled = (world: OlaiWorld, title: string) => fakeGoogle(world).calendar.events().filter((event) => event.summary === title).length

Then("the fake calendar holds {int} event(s) titled {string}", async function (this: OlaiWorld, count: number, title: string) {
  await this.waitUntil(async () => titled(this, title) === count, `the fake calendar to hold ${count} events titled ${title}`)
})

Then("the fake calendar still holds the event {string}", function (this: OlaiWorld, id: string) {
  assert.ok(fakeGoogle(this).calendar.events().some((event) => event.id === id), `the fake calendar holds no event ${id}`)
})

Then("the fake calendar no longer holds the event {string}", async function (this: OlaiWorld, id: string) {
  await this.waitUntil(async () => !fakeGoogle(this).calendar.events().some((event) => event.id === id), `the event ${id} to be gone`)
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
