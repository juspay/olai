/**
 * THE GOOGLE LINE, AS A SCENARIO DRIVES IT — the header line, the Plugins line,
 * the two presses and the tab a Connect opens.
 *
 * The vocabulary is the `data-` attributes `../../src/testids.ts` declares; a
 * sentence is read only where it names something a person must act on (a
 * variable, Google's own error word, a permission).
 *
 * The tab a Connect opens is followed, and its landing kept in a `WeakMap`
 * keyed by the world, because it is one step file's memory of one gesture.
 */

import * as assert from "node:assert"

import { Then, When } from "@olai/tests/harness/runner.ts"
import { attr } from "@olai/tests/harness/selectors.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"
import { POLL_TIMEOUT } from "@olai/tests/harness/world.ts"

import { TESTID } from "../../src/testids.ts"

/** The redirect path, spelled here rather than imported from `../../src/wire.ts`,
 *  which would put the surface's runtime on a cucumber process's graph. */
const REDIRECT_PATH = "/_olai/google/oauth"

const rowFace = async (world: OlaiWorld) =>
  (await world.showPluginRow("google")).locator(attr("data-testid", TESTID.googleRow))

const rowButton = async (world: OlaiWorld, action: string) =>
  (await rowFace(world)).locator(`${attr("data-testid", TESTID.googleAction)}${attr("data-google-action", action)}`)

interface Landing {
  readonly url: string
  readonly heading: string
}
const landings = new WeakMap<OlaiWorld, Landing>()

/** The fake the scenario started, or the sentence naming the missing tag. */
export const fakeGoogle = (world: OlaiWorld) => {
  const google = world.google
  if (google === undefined) {
    throw new Error("this scenario has no fake Google: it did not tag @google:<fixture>, so its serve talks to the harness's un-routable default")
  }
  return google
}

// ── the header line ───────────────────────────────────────────────────

const readout = (world: OlaiWorld) => world.wholeWindow().locator(attr("data-testid", TESTID.google)).first()

Then("the Google line reads {word}", async function (this: OlaiWorld, status: string) {
  await this.readStatus(async () => {
    await readout(this).waitFor({ state: "visible", timeout: POLL_TIMEOUT })
    await this.waitUntil(async () => (await readout(this).getAttribute("data-google")) === status, `the Google line to read ${status}`)
  })
})

Then("the Google line names the address {string}", async function (this: OlaiWorld, address: string) {
  await this.readStatus(async () => {
    await readout(this).waitFor({ state: "visible", timeout: POLL_TIMEOUT })
    await this.waitUntil(async () => (await readout(this).getAttribute("data-address")) === address, `the Google line to name ${address}`)
  })
})

Then("the Google line is not drawn", async function (this: OlaiWorld) {
  await this.readStatus(() => this.waitUntil(
    async () => (await this.wholeWindow().locator(`${attr("data-testid", TESTID.google)}:visible`).count()) === 0,
    "the Google line to be gone",
  ))
})

// ── the Plugins line ──────────────────────────────────────────────────

Then("the Google row's sentence names {string}", async function (this: OlaiWorld, words: string) {
  const face = await rowFace(this)
  await this.waitUntil(async () => (await face.innerText()).includes(words), `the Google row's sentence to name ${JSON.stringify(words)}`)
})

/** Google's own words for refusing a service, on the line under the account's sentence. */
Then("the Google row says Google refused {word} with {string}", async function (this: OlaiWorld, service: string, words: string) {
  const said = (await rowFace(this)).locator(`${attr("data-testid", TESTID.googleServiceRefused)}${attr("data-google-service", service)}`)
  await this.waitUntil(async () => (await said.count()) === 1 && (await said.innerText()).includes(words), `the Google row to say Google refused ${service} with ${JSON.stringify(words)}`)
})

Then("the Google row says no service was refused", async function (this: OlaiWorld) {
  const said = (await rowFace(this)).locator(attr("data-testid", TESTID.googleServiceRefused))
  await this.waitUntil(async () => (await said.count()) === 0, "no service refused on the Google row")
})

/** The few words the Plugins panel shows beside a row's name, here the row's own `needs`. */
Then("the plugins panel's {string} row says {string}", async function (this: OlaiWorld, plugin: string, words: string) {
  const status = this.pluginsPanel().locator(`${attr("data-pref", `plugin-${plugin}`)} .plugins-status`).first()
  await this.waitUntil(async () => (await status.count()) === 1 && (await status.innerText()).trim() === words, `the ${plugin} row to say ${JSON.stringify(words)}`)
})

Then("the Google row offers the {word} action", async function (this: OlaiWorld, action: string) {
  await (await rowButton(this, action)).waitFor({ state: "visible", timeout: POLL_TIMEOUT })
})

Then("the Google row offers no Connect action", async function (this: OlaiWorld) {
  const face = await rowFace(this)
  await face.waitFor({ state: "visible", timeout: POLL_TIMEOUT })
  assert.equal(await (await rowButton(this, "connect")).count(), 0, "the Google row offers a Connect that can only fail")
})

Then("the Google row draws the redirect address", async function (this: OlaiWorld) {
  const drawn = (await rowFace(this)).locator(attr("data-testid", TESTID.googleRedirect))
  await drawn.waitFor({ state: "visible", timeout: POLL_TIMEOUT })
  assert.equal(await drawn.getAttribute("data-google-redirect"), `${new URL(this.baseUrl).origin}${REDIRECT_PATH}`)
})

Then("the Google row says Google did not grant {string}", async function (this: OlaiWorld, permission: string) {
  const face = await rowFace(this)
  await this.waitUntil(
    async () => (await face.getAttribute("data-google-missing"))?.split(" ").includes(permission) === true,
    `the Google row to say ${permission} was not granted`,
  )
})

// ── the presses ───────────────────────────────────────────────────────

When("I press Connect in the Google row", async function (this: OlaiWorld) {
  // The tab is awaited across the press: a `waitForEvent` armed afterwards
  // races a window that has already opened.
  const opened = this.page.context().waitForEvent("page")
  await this.press(await rowButton(this, "connect"))
  const tab = await opened
  const heading = await tab.locator("h1").innerText({ timeout: POLL_TIMEOUT })
  landings.set(this, { url: tab.url(), heading })
})

When("I press Disconnect in the Google row", async function (this: OlaiWorld) {
  await this.press(await rowButton(this, "disconnect"))
})

Then("the Google consent tab says it connected as {string}", async function (this: OlaiWorld, address: string) {
  const landed = landings.get(this)
  assert.ok(landed !== undefined, "no tab has been followed: this step belongs after `I press Connect in the Google row`")
  assert.equal(new URL(landed.url).origin, new URL(this.baseUrl).origin, `the consent tab landed on ${landed.url}`)
  assert.equal(new URL(landed.url).pathname, REDIRECT_PATH)
  assert.equal(landed.heading, `Connected as ${address}`)
})

// ── the fake, and the route ───────────────────────────────────────────

When("the Google fixture is {word}", function (this: OlaiWorld, fixture: string) {
  fakeGoogle(this).rewrite(fixture)
})

Then("the fake Google revoked the sign-in", async function (this: OlaiWorld) {
  await this.waitUntil(async () => fakeGoogle(this).revoked().length === 1, "Disconnect to revoke the refresh token at Google")
})

Then("Google's consent screen was shown {int} time(s)", async function (this: OlaiWorld, count: number) {
  const shown = () => fakeGoogle(this).requests().filter((request) => request.path === "/o/oauth2/v2/auth").length
  assert.equal(shown(), count)
})

Then("Google's tool servers were called {int} time(s)", function (this: OlaiWorld, count: number) {
  // A tool server's address is `/<host>/mcp/v1` on the fake's origin.
  assert.equal(fakeGoogle(this).requests().filter((request) => request.path.endsWith("/mcp/v1")).length, count)
})

Then("a Google callback with a state this serve did not mint is refused", async function (this: OlaiWorld) {
  const answered = await this.fetch(`${REDIRECT_PATH}?code=olai-fake-code-1&state=somebody-elses`)
  assert.equal(answered.status, 400)
  assert.ok(answered.body.toString("utf8").includes("not waiting for that sign-in"))
})

Then("the Google callback route answers {int}", async function (this: OlaiWorld, status: number) {
  assert.equal((await this.fetch(REDIRECT_PATH)).status, status)
})
