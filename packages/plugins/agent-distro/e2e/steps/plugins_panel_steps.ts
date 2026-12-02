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
 * WHAT THE HARNESS OWNS, and why none of it is here: the stand-in index is a
 * resource with a lifetime, so the harness starts it, resets it per scenario
 * and stops it with the run; WHAT it publishes is this row's own
 * (`../../src/e2e.testlib.ts`). The steps that publish a copy and date a
 * record are `./fetch_steps.ts`'s. A feature calls both.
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

/**
 * A LOOK THAT CAME BACK WITH NOTHING, and what it says — the same place on the
 * line, under a different outcome. `kind` is asserted beside the words because
 * they are what the panel files the row by: `failed` and `refused` are what
 * put this row under **Needs attention** (`../../src/wire.ts`'s `ASKS`), and a
 * line that said the right sentence under the wrong kind would read correctly
 * and be filed quietly away.
 */
const outcomeOf = async (world: OlaiWorld, harness: string, kind: string) => {
  const line = await harnessLine(world, harness)
  const outcome = line.locator(`${selector(TESTID.distroLookOutcome)}${attr("data-outcome", kind)}`)
  await outcome.waitFor({ state: "visible", timeout: POLL_TIMEOUT })
  return await outcome.innerText()
}

Then("the agent downloads row says the look for {string} failed, saying {string}", async function(this: OlaiWorld, harness: string, quoted: string) {
  const words = await outcomeOf(this, harness, "failed")
  assert.ok(
    words.includes("could not look") && words.includes(quoted),
    `the ${harness} line to say the look failed over ${JSON.stringify(quoted)}, and it reads ${JSON.stringify(words)}`,
  )
})

Then("the agent downloads row says the newer {string} did not answer", async function(this: OlaiWorld, harness: string) {
  const words = await outcomeOf(this, harness, "refused")
  assert.ok(
    words.includes("newer copy did not answer"),
    `the ${harness} line to say the newer copy was refused, and it reads ${JSON.stringify(words)}`,
  )
})

Then("the agent downloads row says {string} is up to date", async function(this: OlaiWorld, harness: string) {
  const words = await outcomeOf(this, harness, "same")
  assert.ok(
    words.includes("up to date"),
    `the ${harness} line to say it is up to date, and it reads ${JSON.stringify(words)}`,
  )
})

/**
 * ...AND A LINE WITH NOTHING TO SAY, which is a claim and not an absence of
 * one: a copy that passed every check olai makes of a copy has nothing filed
 * against it, however badly the DIRECTORY somebody's conversation is in treats
 * it. Read as the two halves a person would read — no refused/failed/broken
 * outcome on the agent's own line, and the row filed with the ordinary ones
 * rather than under **Needs attention** — because either alone passes on a row
 * that is wrong in the other way.
 */
Then("the agent downloads row asks for nothing about {string}", async function(this: OlaiWorld, harness: string) {
  const line = await harnessLine(this, harness)
  for (const kind of ["failed", "refused", "broken"]) {
    const outcome = line.locator(`${selector(TESTID.distroLookOutcome)}${attr("data-outcome", kind)}`)
    assert.equal(
      await outcome.count(),
      0,
      `the ${harness} line to carry no ${kind} outcome, and it reads ${JSON.stringify(await line.innerText())}`,
    )
  }
  const row = await this.showPluginRow(name, { detail: false })
  const section = await row.evaluate((element) => element.closest("[data-section]")?.getAttribute("data-section"))
  assert.notEqual(section, "Needs attention", "the agent downloads row to ask for nothing")
})

/**
 * WHERE THE ROW IS FILED — the group a person finds it in, which is the whole
 * of what "the panel tells somebody" means for a look nobody was watching: a
 * refusal drawn on a row shut inside **Agents** is a sentence nobody reads.
 *
 * Read off the row's own `data-section`, as the engines' steps read theirs,
 * and waited for: the roster republishes when the look lands, which moves the
 * row between groups under the reader.
 */
Then("the agent downloads row is under {string}", async function(this: OlaiWorld, group: string) {
  const row = await this.showPluginRow(name, { detail: false })
  await this.waitUntil(
    async () => await row.evaluate((element) => element.closest("[data-section]")?.getAttribute("data-section")) === group,
    `the agent downloads row to be filed under ${JSON.stringify(group)}`,
    POLL_TIMEOUT,
  )
})
