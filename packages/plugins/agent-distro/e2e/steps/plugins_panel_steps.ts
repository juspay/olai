/**
 * WHAT THIS ROW SHOWS A PERSON — the steps for the face agent-distro draws in
 * the Plugins panel: which agents this machine has been given, and the
 * **Look now** button beside each.
 *
 * SEPARATE FROM `./fetch_steps.ts` because they assert about different things.
 * Those read the CONVERSATION panel — the menu row, the download line, the
 * trouble line — through `olai-plugin-chat/testids`, which is the face a
 * download borrows while it runs. These read this plugin's OWN face, through
 * this plugin's own testids, which is the face it keeps afterwards.
 *
 * WHAT THE HARNESS OWNS, and why none of it is here: the stand-in index and
 * the copies it publishes are a resource with a lifetime
 * (`@olai/tests/harness/agent_distro.ts`), and the steps that publish a copy
 * and date a record are `./fetch_steps.ts`'s. A feature calls both.
 */
import assert from "node:assert/strict"

import { Then, When } from "@olai/tests/harness/runner.ts"
import { attr, HYDRATION_TIMEOUT, type OlaiWorld, POLL_TIMEOUT } from "@olai/tests/harness/world.ts"
import { selector } from "@olai/ui-primitives/testids.ts"

import { name } from "../../src/index.ts"
import { TESTID } from "../../src/testids.ts"

/** One agent's line in this plugin's row, open on screen. The row's detail is
 *  two presses in, and `showPluginRow` makes both — the ones a person makes. */
const harnessLine = async (world: OlaiWorld, harness: string) => {
  const row = await world.showPluginRow(name)
  const line = row.locator(`${selector(TESTID.distroHarness)}${attr("data-harness", harness)}`)
  await line.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  return line
}

Then(
  "the agent downloads row lists {string} holding {string}",
  async function(this: OlaiWorld, harness: string, version: string) {
    const line = await harnessLine(this, harness)
    // THE VERSION THE COPY ITSELF ANSWERED, which is the whole of what makes
    // this a reading of the machine rather than of the index: a line drawn
    // from a record with no `--version` in it would say nothing here.
    await this.waitUntil(
      async () => (await line.innerText()).includes(version),
      `the ${harness} line to carry ${JSON.stringify(version)}`,
    )
    const words = await line.innerText()
    assert.match(words, /fetched /, `the ${harness} line to date its copy, and it reads ${JSON.stringify(words)}`)
  },
)

Then("the agent downloads row has no agent in it", async function(this: OlaiWorld) {
  const row = await this.showPluginRow(name)
  await row.getByText("No agent downloaded yet.").waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
})

/** A press of this row's only verb. It waits for the button to be pressable
 *  first: a look started by a conversation that has just begun disables it
 *  while it runs, and that is the product behaving rather than a race. */
When("I press Look now for {string}", async function(this: OlaiWorld, harness: string) {
  const line = await harnessLine(this, harness)
  const button = line.locator(`${selector(TESTID.distroLookNow)}${attr("data-harness", harness)}`)
  await button.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  await this.waitUntil(async () => await button.isEnabled(), `the ${harness} Look now button to be pressable`)
  await button.click()
})

/**
 * ...AND WHAT THE LOOK FOUND, read off the line it belongs to.
 *
 * The outcome is published as the LAST thing a look does — after the newer
 * copy has been downloaded and checked as far as this plugin can check it
 * alone — so a scenario that waits for these words and then starts a
 * conversation is waiting on the step that has work after it, rather than
 * racing one.
 */
Then("the agent downloads row says a newer {string} was downloaded", async function(this: OlaiWorld, harness: string) {
  const line = await harnessLine(this, harness)
  const outcome = line.locator(`${selector(TESTID.distroLookOutcome)}${attr("data-outcome", "newer")}`)
  await outcome.waitFor({ state: "visible", timeout: POLL_TIMEOUT })
  const words = await outcome.innerText()
  assert.ok(
    words.includes("newer copy downloaded"),
    `the ${harness} line to say a newer copy arrived, and it reads ${JSON.stringify(words)}`,
  )
})
