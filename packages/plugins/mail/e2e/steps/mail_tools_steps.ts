import { TESTID } from "../../src/testids.ts"
import * as assert from "node:assert"
import { createHash } from "node:crypto"
import { existsSync, readFileSync } from "node:fs"
import { basename, dirname, join } from "node:path"
import { attr } from "@olai/tests/harness/selectors.ts"
import { Then, When } from "@olai/tests/harness/runner.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"

Then("the mail {word} story says {string}", async function(this: OlaiWorld, kind: string, text: string) {
  await this.waitUntil(async () => {
    const stories = this.frontLane().locator(`${attr("data-testid", TESTID.mailStory)}${attr("data-mail-story", kind)}`)
    return (await stories.allTextContents()).some(t => t.includes(text))
  }, `mail ${kind} story to say ${text}`)
})
Then("the fake mailbox has received no {word} calls", async function(this: OlaiWorld, verb: string) {
  const file = join(dirname(this.mailHimalaya!.path), "calls.ndjson")
  const calls = existsSync(file) ? readFileSync(file, "utf8").trim().split("\n").filter(Boolean).map(line => JSON.parse(line)) : []
  assert.equal(calls.filter(c => verb === "tool" ? c.verb !== "profile.get" : verb === "send" ? c.verb.endsWith(".send") : c.verb === (verb.includes(".") ? verb : `threads.${verb}`)).length, 0)
})
/** Moves the fake to the `limited` mailbox: every verb from here on refuses
 *  with Gmail's rate-limit sentence, as a child that exits non-zero. Its
 *  mirror moves it back to `mailbox`, with every thread as the run left it. */
When("Gmail refuses every mail call with its rate limit", function(this: OlaiWorld) { this.mailHimalaya!.rewrite("limited") })
When("Gmail answers mail calls again", function(this: OlaiWorld) { this.mailHimalaya!.rewrite("mailbox") })
const saved = new WeakMap<OlaiWorld, string>()
Then("the mail attachment is outside the vault under the runtime directory", async function(this: OlaiWorld) {
  const log = join(dirname(this.mailHimalaya!.path), "calls.ndjson")
  await this.waitUntil(async () => existsSync(log) && readFileSync(log, "utf8").includes("attachments.get"), "attachment download")
  const calls = readFileSync(log, "utf8").trim().split("\n").map(line => JSON.parse(line))
  const args: string[] = calls.findLast(c => c.verb === "attachments.get").args
  const path = args[args.indexOf("-o") + 1]!
  assert.ok(path.includes("/runtime/olai-mail-attachments-"), path)
  assert.ok(!path.startsWith(this.scratch() + "/"), path)
  assert.equal(readFileSync(path).length, 12288)
  saved.set(this, path)
})
/** A Gmail attachment id is longer than a path component may be, so the saved
 *  file is named by a digest of it. The id this asserts against is the one the
 *  call itself carried, so the feature and the fixture cannot drift apart. */
Then("the saved mail attachment file is named by a digest, not by the Gmail id", async function(this: OlaiWorld) {
  const log = join(dirname(this.mailHimalaya!.path), "calls.ndjson")
  await this.waitUntil(async () => existsSync(log) && readFileSync(log, "utf8").includes("attachments.get"), "attachment download")
  const calls = readFileSync(log, "utf8").trim().split("\n").map(line => JSON.parse(line))
  const args: string[] = calls.findLast(c => c.verb === "attachments.get").args
  const id = args[1]!
  const path = args[args.indexOf("-o") + 1]!
  const name = basename(path)
  assert.ok(id.length > 255, `this scenario needs an id longer than a path component: ${id.length}`)
  assert.ok(Buffer.byteLength(name) <= 255, name)
  assert.equal(name, `${createHash("sha256").update(id).digest("hex").slice(0, 16)}-contract.png`)
  assert.ok(!path.includes(id.slice(0, 40)), path)
  assert.equal(readFileSync(path).length, 2048)
})
Then("the saved mail attachment is gone", async function(this: OlaiWorld) {
  const path = saved.get(this)
  assert.ok(path)
  await this.waitUntil(async () => !existsSync(path), "mail attachment cleanup")
})

Then("the conversation has {int} mail refusal stories", async function(this: OlaiWorld, count: number) {
  await this.waitUntil(async () => (await this.frontLane().locator(`${attr("data-testid", TESTID.mailStory)}${attr("data-mail-story", "refused")}`).count()) === count, `${count} mail refusal stories`)
})

const draftOf = (world: OlaiWorld, id: string) => JSON.parse(readFileSync(join(dirname(world.mailHimalaya!.path), `draft-${id}.json`), "utf8"))
Then("the saved mail draft {string} has header {string} equal to {string}", async function(this: OlaiWorld, id: string, header: string, value: string) {
  assert.equal(draftOf(this, id).headers[header], value)
})
Then("the saved mail draft {string} has no {string} header", async function(this: OlaiWorld, id: string, header: string) {
  assert.equal(draftOf(this, id).headers[header], undefined)
})
Then("the saved mail draft {string} has body {string}", async function(this: OlaiWorld, id: string, body: string) {
  assert.equal(draftOf(this, id).body, body)
})
Then("the mail draft {string} was passed as a message file after the separator", async function(this: OlaiWorld, id: string) {
  const draft = draftOf(this, id)
  assert.equal(draft.args.at(-2), "--")
  assert.equal(draft.args.at(-1), draft.file)
})
Then("the mail draft {string} message file is gone", async function(this: OlaiWorld, id: string) {
  const draft = draftOf(this, id)
  await this.waitUntil(async () => !existsSync(draft.file), "draft message file cleanup")
})
Then("the mail draft {string} message file is under the runtime directory", async function(this: OlaiWorld, id: string) {
  const draft = draftOf(this, id)
  assert.ok(draft.file.includes("/runtime/olai-mail-"), draft.file)
})
interface SavedEnclosure { filename: string; type: string; bytes: number; sha256: string }
const enclosuresOf = (world: OlaiWorld, id: string): SavedEnclosure[] => draftOf(world, id).attachments ?? []
/** WAITS, unlike its neighbours, and for a reason: every replacement of one
 *  draft writes the same story sentence, so "the story says draft updated" is
 *  not evidence that THIS update has landed. What a draft carries is, and a
 *  scenario puts this step first for exactly that. */
Then("the saved mail draft {string} has {int} attachments", async function(this: OlaiWorld, id: string, count: number) {
  await this.waitUntil(async () => enclosuresOf(this, id).length === count,
    `the saved mail draft ${id} to carry ${count} attachments, not ${JSON.stringify(enclosuresOf(this, id).map(one => one.filename))}`)
})
Then("the saved mail draft {string} has attachment {string} of type {string}", async function(this: OlaiWorld, id: string, filename: string, type: string) {
  await this.waitUntil(async () => enclosuresOf(this, id).some(one => one.filename === filename),
    `the saved mail draft ${id} to carry ${filename}, not ${JSON.stringify(enclosuresOf(this, id).map(one => one.filename))}`)
  assert.equal(enclosuresOf(this, id).find(one => one.filename === filename)!.type, type)
})
/** The bytes Gmail would have received, against the bytes in the vault: the
 *  saved record carries a digest, so this compares content rather than size. */
Then("the saved mail draft {string} attachment {string} is the vault file {string}", async function(this: OlaiWorld, id: string, filename: string, file: string) {
  await this.waitUntil(async () => enclosuresOf(this, id).some(one => one.filename === filename),
    `the saved mail draft ${id} to carry ${filename}, not ${JSON.stringify(enclosuresOf(this, id).map(one => one.filename))}`)
  const found = enclosuresOf(this, id).find(one => one.filename === filename)!
  const bytes = readFileSync(join(this.scratch(), file))
  assert.equal(found.bytes, bytes.length)
  assert.equal(found.sha256, createHash("sha256").update(bytes).digest("hex"))
})
Then("the saved mail draft {string} belongs to thread {string}", async function(this: OlaiWorld, id: string, thread: string) {
  const draft = draftOf(this, id)
  assert.equal(draft.args[draft.args.indexOf("--thread-id") + 1], thread)
})
