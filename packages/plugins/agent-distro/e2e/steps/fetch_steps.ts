/**
 * WHAT A DOWNLOAD LOOKS LIKE FROM THE OUTSIDE — the steps for the one claim
 * this row makes to a person: an agent nobody installed arrives the first time
 * somebody wants it, and a newer one arrives without moving the conversation
 * they are in.
 *
 * THESE STEPS ARE THIS ROW'S because the scenarios name this row: the index is
 * agent-distro's, the copy on disk is agent-distro's, and the record under the
 * state directory is this package's own file in this package's own layout
 * (`../../src/steps.ts`'s `stateDirectory`). What they assert ABOUT is chat's
 * DOM — the menu row, the fetching line, the trouble line — through
 * `olai-plugin-chat/testids`, which is that row's declared contract door: the
 * download has no face of its own, and the face it borrows is the conversation
 * panel's.
 *
 * WHAT THE HARNESS OWNS, and why none of it is here: the stand-in index, the
 * store paths it publishes and the environment the server reads them through
 * are a RESOURCE with a lifetime, so they belong to the module with the
 * `Before`/`AfterAll` around them (`@olai/tests/harness/agent_distro.ts`,
 * reached through the world's own methods). A step says what a scenario wants
 * of it and nothing about how it is kept.
 */
import assert from "node:assert/strict"
import { statSync } from "node:fs"
import { join } from "node:path"

import { Given, Then, When } from "@olai/tests/harness/runner.ts"
import { FETCH_NOTE } from "@olai/tests/harness/engine_sentences.ts"
import { attr, CHAT_TROUBLE, HYDRATION_TIMEOUT, type OlaiWorld, POLL_TIMEOUT } from "@olai/tests/harness/world.ts"
import { selector } from "@olai/ui-primitives/testids.ts"
import { TESTID } from "olai-plugin-chat/testids"

import { stateDirectory } from "../../src/steps.ts"

const menu = selector(TESTID.agentEngineMenu)
const fetching = selector(TESTID.chatFetching)
const said = selector(TESTID.chatSaid)

/** One menu row, by the engine it offers. */
const engineRow = (world: OlaiWorld, engine: string) =>
  world.page.locator(`${menu} [role="menuitem"]${attr("data-engine", engine)}`)

/** THIS MACHINE'S RECORD OF ONE HARNESS — the file this row writes whole when
 *  it holds a copy and rewrites when a look has been round. Composed from the
 *  spawn's own state root (the harness's, which made it) and this row's own
 *  layout under it (`../../src/steps.ts`), so neither side guesses at the
 *  other's half. */
const recordFile = (world: OlaiWorld, harness: string): string => {
  const state = stateDirectory({ XDG_STATE_HOME: world.serverState })
  assert.ok(state, "this scenario's server must own its state directory: tag it @scratch:<corpus>")
  return join(state, "records", `${harness}.json`)
}

/** When that record was last written, or `null` before there is one. */
const writtenAt = (file: string): number | null => {
  try {
    return statSync(file).mtimeMs
  } catch {
    return null
  }
}

/** What each scenario noted, so the step that waits knows what it is waiting
 *  to stop being true. */
const noted = new WeakMap<OlaiWorld, { readonly file: string; readonly at: number | null }>()

// ── the picker ─────────────────────────────────────────────────────────

Then("the agent menu row for {string} stands {string}", async function(this: OlaiWorld, engine: string, standing: string) {
  const row = engineRow(this, engine)
  await row.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  await this.waitUntil(
    async () => await row.getAttribute("data-standing") === standing,
    `the ${engine} row to stand "${standing}"`,
  )
  // A row a person may press, either way: `to-fetch` is pickable, and a picker
  // that greyed it would be a machine refusing to fetch what it can fetch.
  assert.equal(await row.isEnabled(), true)
})

Then("the agent menu row for {string} says it downloads on first use", async function(this: OlaiWorld, engine: string) {
  const words = await engineRow(this, engine).innerText()
  assert.ok(words.includes(FETCH_NOTE), `the ${engine} row to say ${JSON.stringify(FETCH_NOTE)}, and it reads ${JSON.stringify(words)}`)
})

Then("the agent menu has no row for {string}", async function(this: OlaiWorld, engine: string) {
  await this.page.locator(menu).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  assert.equal(await engineRow(this, engine).count(), 0)
})

// ── the wait a person sees ─────────────────────────────────────────────

/**
 * A DOWNLOAD SLOW ENOUGH TO WATCH, which every real one is and the stand-in's
 * is not: its copies are already in this machine's store, so the whole fetch —
 * index read, realise, `--version`, the engine's own `initialize` — can be
 * over before the panel that would draw the wait has mounted. The index sits
 * on its answer instead, which is the one step a real download spends most of
 * its time in.
 */
Given("the downloads index takes its time over {string}", function(this: OlaiWorld, harness: string) {
  this.agentIndexSlow(harness, SLOW_INDEX_MS)
})

/** Long enough that a panel mounts and draws while it is waiting, short
 *  enough that it costs the scenario nothing else. */
const SLOW_INDEX_MS = 3_000

/** A row of the agent menu, picked by the engine it offers: a `to-fetch`
 *  row's accessible name carries its note, so its name alone does not find it. */
When("I pick {string} in the agent menu", async function(this: OlaiWorld, engine: string) {
  await engineRow(this, engine).click()
})

/** The wait beside the node a conversation is being started on: the place a
 *  person pressed is where the download is drawn, since the conversation has
 *  no fold yet. */
Then("the node {string} says it is downloading the agent", async function(this: OlaiWorld, node: string) {
  const line = this.page.locator(`${fetching}${attr("data-agent", this.nodeId(node))}${attr("data-step", "downloading")}`)
  await line.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  const words = (await line.innerText()).trim()
  // ...AND IT SAYS WHAT IT IS DOING. A line with a `data-step` and no words
  // is a spinner, which is the thing this line exists instead of.
  assert.match(words, /^Downloading /)
})

/** A start that could not download its agent says why, beside the node, and
 *  keeps saying it: a sentence that vanished after a few seconds would leave
 *  a person looking at a pill that did nothing. */
Then("the start on node {string} fails, saying {string}", async function(this: OlaiWorld, node: string, words: string) {
  const line = this.page.locator(`${selector(TESTID.chatStartTrouble)}${attr("data-agent", this.nodeId(node))}`)
  await line.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  const said = await line.innerText()
  assert.ok(said.includes(words), `the start's failure to mention ${JSON.stringify(words)}, and it says ${JSON.stringify(said)}`)
})

Then("the conversation's latest answer is {string}", async function(this: OlaiWorld, text: string) {
  const answers = this.chat(said)
  await this.waitUntil(async () => {
    const count = await answers.count()
    return count > 0 && (await answers.nth(count - 1).innerText()).includes(text)
  }, `this conversation's latest answer to be ${JSON.stringify(text)}`, POLL_TIMEOUT)
    .catch(async (cause: unknown) => {
      // WHAT IT DID SAY, in the message: "no answer at all" and "the wrong
      // copy answered" are two different failures and read identically
      // through a timeout.
      throw new Error(`${String(cause)}\n  it said: ${JSON.stringify(await answers.allInnerTexts())}`)
    })
})

// ── what upstream has published ────────────────────────────────────────

Given("the downloads index cannot be reached for {string}", function(this: OlaiWorld, harness: string) {
  this.agentIndexUnreachable(harness)
})

When("the downloads index can be reached again for {string}", function(this: OlaiWorld, harness: string) {
  this.agentIndexReachable(harness)
})

When("agent-distro publishes copy {int} of {string}", async function(this: OlaiWorld, copy: number, harness: string) {
  await this.publishAgentCopy(harness, copy)
})

/**
 * NOTE WHAT THIS MACHINE HAS WRITTEN DOWN, and wait for upstream's schedule to
 * come round.
 *
 * The second half is not a sleep dressed up: a look for a newer copy is due on
 * a SCHEDULE (`OLAI_AGENT_DISTRO_SCHEDULE`, one second in this suite), so a
 * conversation started inside the same second as the last look is one for
 * which nothing is due — which is the product behaving, not a race. The
 * scenario waits for the boundary the way a person waits for tomorrow, and
 * everything after it is observed rather than timed.
 */
When("the record of the downloaded {string} is noted", async function(this: OlaiWorld, harness: string) {
  const file = recordFile(this, harness)
  const at = writtenAt(file)
  assert.ok(at !== null, `this machine holds no ${harness} yet, so there is no record to note`)
  noted.set(this, { file, at })
  const started = Math.floor(Date.now() / 1000)
  await this.waitUntil(
    async () => Math.floor(Date.now() / 1000) > started,
    "upstream's publishing schedule to come round",
  )
})

/**
 * ...AND WAIT FOR THE BACKGROUND LOOK TO HAVE FINISHED, read off the record
 * this row rewrites as the LAST thing a look does — after the newer copy has
 * been downloaded and checked and is waiting for the next conversation to take
 * it. Waiting on anything earlier (the index being asked, the store path
 * arriving) would be waiting on a step with work still after it, and the
 * conversation this scenario starts next would race it.
 */
Then("a newer {string} has been downloaded in the background", async function(this: OlaiWorld, harness: string) {
  const was = noted.get(this)
  assert.ok(was, `note the record of the downloaded ${harness} first`)
  await this.waitUntil(
    async () => writtenAt(was.file) !== was.at,
    `the background look for a newer ${harness} to finish`,
    HYDRATION_TIMEOUT,
  )
})
