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

import { Then, When } from "@olai/tests/harness/runner.ts"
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
