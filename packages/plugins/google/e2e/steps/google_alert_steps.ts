/**
 * THE ALERT ON NEW MAIL, AS A SCENARIO DRIVES IT — the poll setting, a
 * conversation's switch, the mark on disk, mail arriving in the fake's
 * mailbox, and the digests the alert rings a conversation with.
 */

import * as assert from "node:assert"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"

import { Given, Then, When } from "@olai/tests/harness/runner.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"
import { selector } from "@olai/web/testlib"

import { TESTID } from "../../src/testids.ts"
import { fakeGoogle } from "./google_connect_steps.ts"

const SWITCH = selector(TESTID.googleWakeSwitch)
const SETTINGS = "_olai/Settings.olai"
const rang = (world: OlaiWorld) => world.chat('[data-rang-by="google"]')

Given("the Google mail alert looks every {string}", function (this: OlaiWorld, poll: string) {
  const nodes = existsSync(join(this.scratch(), SETTINGS)) ? [...this.servedNodes(SETTINGS)] : []
  const google = nodes.find((node) => node.title === "google")
  if (google) google.custom = { ...(google.custom as object), poll }
  else nodes.push({ id: "google-settings", ord: "a9", title: "google", custom: { on: "yes", poll } })
  this.writeServed(SETTINGS, nodes.map((node) => JSON.stringify(node)).join("\n"))
})

const flip = async (world: OlaiWorld, on: boolean) => {
  const button = world.chat(SWITCH)
  await world.waitUntil(async () => await button.count() === 1, "the Google mail alert switch")
  if ((await button.getAttribute("aria-checked") === "true") !== on) await (await world.uncover(button)).click()
  await world.waitUntil(async () => (await button.getAttribute("aria-checked") === "true") === on, `the Google mail alert ${on ? "on" : "off"}`)
}
When("I switch the Google mail alert on for this conversation", async function (this: OlaiWorld) {
  await flip(this, true)
})
When("I switch the Google mail alert off for this conversation", async function (this: OlaiWorld) {
  await flip(this, false)
})

/** The mark in the plugin's record, in olai's state directory beside the scratch. */
const mark = (world: OlaiWorld): string | null => {
  const dir = join(`${world.scratch()}.xdg`, "state", "olai", "google")
  if (!existsSync(dir)) return null
  const file = readdirSync(dir).find((one) => one.endsWith(".json"))
  return file === undefined ? null : JSON.parse(readFileSync(join(dir, file), "utf8")).mark ?? null
}
/** `<none>` for no mark. */
Then("the Google mail alert's mark is {string}", async function (this: OlaiWorld, expected: string) {
  const want = expected === "<none>" ? null : expected
  await this.waitUntil(async () => mark(this) === want, `the alert's mark to be ${expected}`)
})

When("the fake mailbox receives thread {string} titled {string} at {string}", function (this: OlaiWorld, id: string, subject: string, date: string) {
  fakeGoogle(this).gmail.add({
    id,
    labelIds: ["INBOX", "UNREAD"],
    messages: [{ id: `m-${id}`, subject, sender: "bob@olai.example.com", toRecipients: ["alice@olai.example.com"], date, plaintextBody: `${subject}, in short`, attachments: [] }],
  })
})

Then("this conversation has {int} Google mail alert(s)", async function (this: OlaiWorld, count: number) {
  await this.waitUntil(async () => await rang(this).count() === count, `${count} Google mail alerts`)
})

Then("the latest Google mail alert names {string}", async function (this: OlaiWorld, text: string) {
  await this.waitUntil(async () => await rang(this).count() > 0, "a Google mail alert")
  const latest = rang(this).last()
  const fold = latest.locator('button[aria-expanded="false"]')
  if (await fold.count()) await fold.first().click()
  await this.waitUntil(async () => ((await latest.textContent()) ?? "").includes(text), `the alert naming ${text}`)
  assert.equal(await latest.getAttribute("data-rang-by"), "google")
})

Then("the Google mail alert is off for this conversation", async function (this: OlaiWorld) {
  const button = this.chat(SWITCH)
  await this.waitUntil(async () => await button.count() === 1, "the Google mail alert switch")
  assert.equal(await button.getAttribute("aria-checked"), "false")
})

Then("the Google mail alert switch is not drawn", async function (this: OlaiWorld) {
  await this.waitUntil(async () => await this.chat(SWITCH).count() === 0, "the Google mail alert switch to be gone")
})

/** Nothing the plugin saved lands among the person's notes: no file in the served directory ends with `name`. */
Then("no file named {string} is in the served directory", function (this: OlaiWorld, name: string) {
  const found: string[] = []
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) walk(path)
      else if (entry.name.endsWith(name)) found.push(path)
    }
  }
  walk(this.scratch())
  assert.deepEqual(found, [])
})

/** The files the plugin saved, under its own directory in the serve's runtime directory. */
const savedFiles = (world: OlaiWorld): ReadonlyArray<string> => {
  if (world.serverState === undefined) throw new Error("this scenario's serve has no state directory of its own: tag it @scratch:")
  const runtime = join(dirname(world.serverState), "runtime")
  const found: string[] = []
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) walk(path)
      else found.push(path)
    }
  }
  for (const entry of readdirSync(runtime)) if (entry.startsWith("olai-google-saved-")) walk(join(runtime, entry))
  return found
}

Then("the Google plugin holds {int} saved file(s)", async function (this: OlaiWorld, count: number) {
  await this.waitUntil(async () => savedFiles(this).length === count, `${count} files saved by the Google plugin`)
})
