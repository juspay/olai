/**
 * WHAT A MACHINE WITHOUT THIS ENGINE IS TOLD, and what happens when it gets it.
 *
 * THESE STEPS ARE THIS ROW'S because the scenarios name this row: the engine
 * that is missing is Oh My Pi, and the sentence an empty `OLAI_OMP` puts on
 * its row is this package's own `OFF`. A step that lived in chat's `e2e/`
 * would have had to reach into this package for it — so the suite would have
 * been importing an engine's words through a hole in the plugin wall to say
 * something about that engine. Here the sentence is `../../src`.
 *
 * ONE SENTENCE ON THIS ROW IS NOT THIS ROW'S: why an engine that would be
 * DOWNLOADED cannot be offered while the agent downloads plugin is switched
 * off. Which plugin fetches is chat's fact, so the words are chat's, and they
 * arrive through the harness (`@olai/tests/harness/engine_sentences.ts`,
 * which says why they come that way rather than straight off a bench door).
 *
 * WHAT THEY ASSERT ABOUT ON THE OTHER SIDE is chat's DOM, through
 * `olai-plugin-chat/testids` — a declared contract door of a package this one
 * already depends on, because an engine's row IS drawn by the conversation
 * plugin's picker and the plugins panel's row. The ids are the promise; the
 * words are this package's.
 */
import assert from "node:assert/strict"
import { Given, Then, When } from "@olai/tests/harness/runner.ts"
import { FETCHER_OFF } from "@olai/tests/harness/engine_sentences.ts"
import { attr, HYDRATION_TIMEOUT, type OlaiWorld, POLL_TIMEOUT } from "@olai/tests/harness/world.ts"
import { selector } from "@olai/ui-primitives/testids.ts"
import { TESTID } from "olai-plugin-chat/testids"
import { OFF } from "../../src/install.ts"

/** The process this scenario started with: nothing here may restart it. */
const held = new WeakMap<OlaiWorld, { readonly pid: number }>()

/** The absence line on the plugins panel's row for this engine. */
const missing = selector(TESTID.engineMissing)
/** The agent menu, and the absence row it no longer draws. */
const menu = selector(TESTID.agentEngineMenu)
const greyed = selector(TESTID.agentEngineMissing)

/** Read the menu's rows, as `[engine, aria-disabled]` pairs in drawn order —
 *  every row, so a greyed row would show up as one rather than hide among the
 *  pickable ones. */
const drawn = (world: OlaiWorld): Promise<ReadonlyArray<ReadonlyArray<string | null>>> =>
  world.wholeWindow().locator(`${menu} [role="menuitem"]`).evaluateAll(rows =>
    rows.map(row => [row.getAttribute("data-engine"), row.getAttribute("aria-disabled")])
  )

/** THE PROCESS THIS SCENARIO IS SERVED BY, remembered before anything moves.
 *  The claim it is remembered for is at the end: a plugin switched on under a
 *  running serve is a re-probe, so the tab, the page and the child all
 *  survive it — and a harness that quietly restarted the server would satisfy
 *  every other assertion in the feature. */
Given("I note this scenario's serving process", function(this: OlaiWorld) {
  const pid = this.ownServer?.pid
  assert.ok(pid, "this scenario changes what its own server holds, so it must own one (@scratch:)")
  held.set(this, { pid })
})

Then("the agent menu offers what this machine has, and not omp", async function(this: OlaiWorld) {
  const choices = this.wholeWindow().locator(menu)
  await choices.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  // ONLY WHAT WORKS, in bundle order: omp is enabled but missing, so it is not
  // a row here at all — greyed or otherwise.
  assert.deepEqual(await drawn(this), [["claude", null], ["opencode", null]])
  for (const name of ["Claude Code", "OpenCode"]) {
    assert.equal(await choices.getByRole("menuitem", { name, exact: true }).isEnabled(), true)
  }
  assert.equal(await choices.locator(greyed).count(), 0)
  assert.equal(await choices.locator(attr("data-engine", "omp")).count(), 0)
})

/** WHAT AN EMPTY `OLAI_OMP` SAYS — this engine's own sentence, and the one
 *  place a person is told it was switched off rather than merely absent. No
 *  link goes with it: `OFF.where` is null, because there is nowhere to send
 *  somebody who turned an engine off on purpose. */
Then("the omp inspector row explains it is switched off, under Needs attention", async function(this: OlaiWorld) {
  const said = await absence(this)
  assert.ok((await said.innerText()).includes(OFF.why), `the omp row to carry ${JSON.stringify(OFF.why)}, and it reads ${JSON.stringify(await said.innerText())}`)
  assert.equal(await said.getByRole("link").count(), 0)
})

/** ...AND WHAT THE AGENT DOWNLOADS PLUGIN BEING OFF SAYS, which is chat's
 *  sentence rather than this engine's: nothing is wrong with omp, there is
 *  simply nothing on this machine that could fetch it. */
Then("the omp inspector row says the agent downloads plugin is off, under Needs attention", async function(this: OlaiWorld) {
  const said = await absence(this)
  assert.ok((await said.innerText()).includes(FETCHER_OFF), `the omp row to carry ${JSON.stringify(FETCHER_OFF)}, and it reads ${JSON.stringify(await said.innerText())}`)
})

/** The absence line on omp's row under **Needs attention**, with the row's
 *  own switch still ON: an engine a person enabled and this machine cannot
 *  start is a row they are owed, never one that quietly turns itself off. */
const absence = async (world: OlaiWorld) => {
  const row = world.pluginsPanel().locator('[data-section="Needs attention"] [data-pref="plugin-omp"]')
  const said = row.locator(missing)
  await said.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  assert.equal(await row.getByRole("switch", { name: "Enable Oh My Pi" }).getAttribute("aria-checked"), "true")
  return said
}

Then("the omp inspector row is back under Agents", async function(this: OlaiWorld) {
  const row = await this.showPluginRow("omp")
  await this.waitUntil(async () => await row.getByRole("switch", { name: "Enable Oh My Pi" }).getAttribute("aria-checked") === "true", "omp to return")
  await row.locator(missing).waitFor({ state: "detached", timeout: POLL_TIMEOUT })
  assert.equal(await row.evaluate(element => element.closest("[data-section]")?.getAttribute("data-section")), "Agents")
})

Then("the agent menu offers every engine in bundle order", async function(this: OlaiWorld) {
  await this.waitUntil(async () => (await drawn(this)).length === 3, "all three engine choices")
  assert.deepEqual(await drawn(this), [["claude", null], ["opencode", null], ["omp", null]])
})

Then("the engine recovery kept the same server process", function(this: OlaiWorld) {
  assert.equal(this.ownServer?.pid, held.get(this)?.pid)
})

Then("no engine installation advice is drawn in the inspector", async function(this: OlaiWorld) {
  await this.pluginsPanel().locator(missing).waitFor({ state: "detached", timeout: HYDRATION_TIMEOUT })
})

/** Plural advice without coupling this engine's bench to a sibling's name. */
Then("the no-agent face explains multiple missing engines including omp", async function(this: OlaiWorld) {
  const advice = `${selector(TESTID.chatNoAgent)} ${selector(TESTID.chatInstall)}`
  await this.frontLane().locator(`${advice}${attr("data-engine", "omp")}`).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  const rows = this.frontLane().locator(advice)
  assert.ok(await rows.count() > 1, "each missing engine gets its own advice")
  for (const sentence of await rows.allInnerTexts()) assert.match(sentence, /— .+/)
})
