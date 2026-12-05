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
 * WHAT THE HARNESS OWNS, and why none of it is here: the stand-in index is a
 * RESOURCE with a lifetime, so the module with the `Before`/`AfterAll` around
 * it starts it, resets it per scenario and stops it with the run. WHAT it
 * publishes is this row's own (`../../src/e2e.testlib.ts`, the door the
 * harness imports), and a step reaches the live one through the world's
 * methods: a step says what a scenario wants of the index and nothing about
 * how it is kept.
 */
import assert from "node:assert/strict"
import { existsSync, readlinkSync, statSync } from "node:fs"
import { join } from "node:path"

import { Given, Then, When } from "@olai/tests/harness/runner.ts"
import { FETCH_NOTE, FETCHER_OFF } from "@olai/tests/harness/engine_sentences.ts"
import { attr, CHAT_TROUBLE, HYDRATION_TIMEOUT, type OlaiWorld, POLL_TIMEOUT } from "@olai/tests/harness/world.ts"
import { selector } from "@olai/ui-primitives/testids.ts"
import { TESTID } from "olai-plugin-chat/testids"

import { stateDirectory } from "../../src/steps.ts"

const menu = selector(TESTID.agentEngineMenu)
const fetching = selector(TESTID.chatFetching)
const said = selector(TESTID.chatSaid)

/** One menu row, by the engine it offers. */
const engineRow = (world: OlaiWorld, engine: string) =>
  world.wholeWindow().locator(`${menu} [role="menuitem"]${attr("data-engine", engine)}`)

/** WHERE THIS SCENARIO'S SERVER KEEPS WHAT THIS ROW WROTE DOWN — the spawn's
 *  own state root (the harness's, which made it) read through this row's own
 *  layout (`../../src/steps.ts`), so neither side guesses at the other's
 *  half. */
const stateOf = (world: OlaiWorld): string => {
  const state = stateDirectory({ XDG_STATE_HOME: world.serverState })
  assert.ok(state, "this scenario's server must own its state directory: tag it @scratch:<corpus>")
  return state
}

/**
 * WHICH COPY THIS MACHINE HOLDS, or `null` for a machine that holds none —
 * read off the held ROOT, which is this row's own answer to that question
 * (`../../src/steps.ts`: the root is what says which copy is held, so no note
 * can name a copy the root does not keep).
 */
const heldCopy = (world: OlaiWorld, harness: string): string | null => {
  try {
    return readlinkSync(join(stateOf(world), "roots", "held", harness))
  } catch {
    return null
  }
}

/** WHEN A LOOK LAST READ THE INDEX for one harness — the file this row stamps
 *  as the LAST thing a look does, whatever the look found. */
const lookedFile = (world: OlaiWorld, harness: string): string =>
  join(stateOf(world), "notes", harness, "looked.json")

/** When a file was last written, or `null` before there is one. */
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
  await this.wholeWindow().locator(menu).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  assert.equal(await engineRow(this, engine).count(), 0)
})

/**
 * ...AND WHAT THE ENGINE'S OWN ROW SAYS while nothing on this machine can
 * fetch it: not that the engine is broken — nothing is — but that the plugin
 * which downloads it is off, which is chat's sentence (`FETCHER_OFF`) and the
 * one place a person is told what to do about it.
 *
 * Read on the PLUGINS PANEL rather than in the picker, because the picker with
 * one engine left does not open: the pill starts that engine. The row is
 * expected under **Needs attention**, open, which is where an engine a person
 * enabled and this machine cannot start belongs.
 */
Then("the {string} row says nothing on this machine can fetch it", async function(this: OlaiWorld, engine: string) {
  const row = this.pluginsPanel().locator(`[data-section="Needs attention"] [data-pref="plugin-${engine}"]`)
  const said = row.locator(selector(TESTID.engineMissing))
  await said.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  const words = await said.innerText()
  assert.ok(words.includes(FETCHER_OFF), `the ${engine} row to say ${JSON.stringify(FETCHER_OFF)}, and it reads ${JSON.stringify(words)}`)
})

/**
 * ...AND THE SAME ROW BACK UNDER **Agents**, with nothing missing on it: what
 * a person must see before an engine the fetcher gave back can be picked. A
 * start pressed before it lands finds the engine not offered — the pill of a
 * machine with one other engine then starts that one, with no menu at all.
 */
Then("the {string} row is back under Agents", async function(this: OlaiWorld, engine: string) {
  const row = await this.showPluginRow(engine)
  await row.locator(selector(TESTID.engineMissing)).waitFor({ state: "detached", timeout: HYDRATION_TIMEOUT })
  await this.waitUntil(
    async () => await row.evaluate((element) => element.closest("[data-section]")?.getAttribute("data-section")) === "Agents",
    `the ${engine} row to be back under Agents`,
  )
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

/**
 * ...AND ONE THAT WILL NOT FINISH ON ITS OWN, for the scenarios about what
 * ENDS a wait: a person switching the agent downloads plugin off, a reader
 * leaving. The index sits on its answer for longer than the scenario lasts,
 * so whatever the scenario does next is the only thing that can end the
 * download — and the stand-in drops the wait the moment olai stops asking,
 * which is what keeps a scenario like that from costing twenty seconds.
 */
Given("the downloads index does not answer for {string}", function(this: OlaiWorld, harness: string) {
  this.agentIndexSlow(harness, NEVER_INDEX_MS)
})

const NEVER_INDEX_MS = 20_000

/** A row of the agent menu, picked by the engine it offers: a `to-fetch`
 *  row's accessible name carries its note, so its name alone does not find it. */
When("I pick {string} in the agent menu", async function(this: OlaiWorld, engine: string) {
  await engineRow(this, engine).click()
})

/**
 * ...AND THE SAME CHOICE MADE FROM INSIDE AN OPEN CONVERSATION — *Fresh
 * session* in the agent line, which is where a person who is already talking
 * to one agent picks another.
 *
 * It is here rather than borrowed from chat's own steps for the one reason
 * this scenario exists: the row is picked by `data-engine` rather than by its
 * name, because an engine this machine would DOWNLOAD carries a note beside
 * its name and an exact-name press would stop finding it.
 */
When("I start a fresh conversation on {string} in the open panel", async function(this: OlaiWorld, engine: string) {
  await this.chat(selector(TESTID.chatFreshSession)).first().click()
  await engineRow(this, engine).click()
  await this.wholeWindow().getByRole("group", { name: "Confirm fresh start", exact: true })
    .getByRole("button", { name: "Start fresh chat", exact: true }).click()
})

/** The wait beside the node a conversation is being started on: the place a
 *  person pressed is where the download is drawn, since the conversation has
 *  no fold yet. */
Then("the node {string} says it is downloading the agent", async function(this: OlaiWorld, node: string) {
  const line = this.wholeWindow().locator(`${fetching}${attr("data-agent", this.nodeId(node))}${attr("data-step", "downloading")}`)
  await line.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  const words = (await line.innerText()).trim()
  // ...AND IT SAYS WHAT IT IS DOING. A line with a `data-step` and no words
  // is a spinner, which is the thing this line exists instead of.
  assert.match(words, /^Downloading /)
})

/** ...AND THE SECOND HALF OF THE SAME WAIT, which is a different sentence and
 *  a different thing being waited on: the copy is on this machine and the
 *  engine is being asked whether it answers on it. A scenario reads it on a
 *  copy published slow enough to answer to be read. */
Then("the node {string} says it is checking the agent", async function(this: OlaiWorld, node: string) {
  const line = this.wholeWindow().locator(`${fetching}${attr("data-agent", this.nodeId(node))}${attr("data-step", "checking")}`)
  await line.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  const words = (await line.innerText()).trim()
  assert.match(words, /^Checking that /)
})

/**
 * THE SAME WAIT, SEEN FROM AN OPEN CONVERSATION — the panel's own line rather
 * than the outline row's (`olai-plugin-chat`'s `Fetching.tsx` draws both from
 * one component, and a person who pressed either must read the same words).
 *
 * Told apart by the node: the row's line carries the node it belongs to and
 * the panel's carries none, because the panel IS the conversation this wait is
 * for. A selector that did not say `:not([data-agent])` would pass on the
 * row's line and never find out whether the panel draws one.
 */
const panelFetching = (world: OlaiWorld, step: string) =>
  world.chat(`${fetching}${attr("data-step", step)}:not([data-agent])`)

Then("the conversation panel says it is downloading the agent", async function(this: OlaiWorld) {
  const line = panelFetching(this, "downloading")
  await line.first().waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  assert.match((await line.first().innerText()).trim(), /^Downloading /)
})

Then("the conversation panel says it is checking the agent", async function(this: OlaiWorld) {
  const line = panelFetching(this, "checking")
  await line.first().waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  assert.match((await line.first().innerText()).trim(), /^Checking that /)
})

/** A start that could not download its agent says why, beside the node, and
 *  keeps saying it: a sentence that vanished after a few seconds would leave
 *  a person looking at a pill that did nothing. */
Then("the start on node {string} fails, saying {string}", async function(this: OlaiWorld, node: string, words: string) {
  const line = this.wholeWindow().locator(`${selector(TESTID.chatStartTrouble)}${attr("data-agent", this.nodeId(node))}`)
  await line.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  const said = await line.innerText()
  assert.ok(said.includes(words), `the start's failure to mention ${JSON.stringify(words)}, and it says ${JSON.stringify(said)}`)
})

/**
 * ...AND THE SAME LINE WITHOUT QUOTING ANYBODY — a start that failed over
 * something only the CLIENT can describe (a program that exited before it
 * spoke ACP). What olai owes a person there is that the line is DRAWN, says
 * something, and STAYS: the sentence inside it is `@kolu/acp-client`'s, in
 * another repository, and a scenario that pinned its words would be asserting
 * about a pin rather than about this panel.
 *
 * The durability is the second reading, a second apart: a `SaidLine` would
 * have cleared itself by then, and "the person who pressed is told why" is
 * exactly the claim a line that vanishes breaks.
 */
Then("the start on node {string} fails and keeps saying so", async function(this: OlaiWorld, node: string) {
  const line = this.wholeWindow().locator(`${selector(TESTID.chatStartTrouble)}${attr("data-agent", this.nodeId(node))}`)
  await line.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  const first = (await line.innerText()).trim()
  assert.ok(first.length > 0, "the start's failure to say something")
  await this.page.waitForTimeout(1_000)
  await line.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  assert.equal((await line.innerText()).trim(), first, "the start's failure to still say the same thing")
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

/** NOTHING IS PUBLISHED FOR THIS MACHINE — the 404 a person on an
 *  architecture agent-distro builds nothing for reads, and the one state
 *  whose sentence has to name the agent's own variable: there is no other way
 *  to run it on such a machine. */
Given("agent-distro publishes no {string} for this machine", function(this: OlaiWorld, harness: string) {
  this.agentIndexPublishesNothing(harness)
})

/** A COPY THAT DOWNLOADS AND THEN WILL NOT ANSWER — `--version` answers (so
 *  the policy holds it a candidate) and the engine's own `initialize` check
 *  is refused, which is the one failure only a downloaded copy can have. */
When("agent-distro publishes copy {int} of {string} that does not answer", async function(this: OlaiWorld, copy: number, harness: string) {
  await this.publishAgentCopy(harness, copy, "refuses")
})

/** ...and one that answers, slowly: the check a person has time to read. */
When("agent-distro publishes copy {int} of {string} that is slow to answer", async function(this: OlaiWorld, copy: number, harness: string) {
  await this.publishAgentCopy(harness, copy, "slow")
})

/** A COPY OF A MACHINE NOBODY HAS SIGNED IN ON — the state the real Codex and
 *  Antigravity CLI are in with no account: the copy downloads, answers
 *  `--version`, SHAKES HANDS, and refuses what needs an account
 *  (`session/list`, `session/new`) in every directory it is started in. What
 *  olai must do with it is hold it, because signing in happens in a
 *  conversation and a copy nothing holds opens none. */
When("agent-distro publishes copy {int} of {string} that nobody is signed in to", async function(this: OlaiWorld, copy: number, harness: string) {
  await this.publishAgentCopy(harness, copy, "signed-out")
})

/** ...AND ONE THAT READS THE DIRECTORY IT IS STARTED IN, as agent-distro's
 *  real launchers do: a `plugin.json` up to the git root is the profile in
 *  effect, and a `secret` variable of its `env` that nothing exported is
 *  prompted for — which over pipes is a refusal before the harness is started,
 *  on EVERY invocation, `--version` included. Elsewhere it answers normally,
 *  which is what makes that refusal the DIRECTORY's and not the copy's. */
When("agent-distro publishes copy {int} of {string} that reads the directory's profile", async function(this: OlaiWorld, copy: number, harness: string) {
  await this.publishAgentCopy(harness, copy, "needs-profile")
})

/**
 * HOW MANY TIMES THIS SERVER WENT TO THE INDEX — the one reading that tells
 * one download shared by two conversations from two downloads that both
 * happened to work, and a copy taken from this machine from a copy fetched
 * again. Every index read of a harness counts: the first use, a look, and a
 * second asker that did not share.
 */
Then("the downloads index has been asked for {string} {int} time(s)", function(this: OlaiWorld, harness: string, times: number) {
  assert.equal(this.agentIndexAsked(harness), times, `the number of index reads for ${harness}`)
})

/**
 * NOTE WHEN THIS MACHINE LAST LOOKED, and wait for upstream's schedule to come
 * round.
 *
 * The second half is not a sleep dressed up: a look for a newer copy is due on
 * a SCHEDULE (`OLAI_AGENT_DISTRO_SCHEDULE`, one second in this suite), so a
 * conversation started inside the same second as the last look is one for
 * which nothing is due — which is the product behaving, not a race. The
 * scenario waits for the boundary the way a person waits for tomorrow, and
 * everything after it is observed rather than timed.
 */
When("the record of the downloaded {string} is noted", async function(this: OlaiWorld, harness: string) {
  assert.ok(heldCopy(this, harness) !== null, `this machine holds no ${harness} yet, so there is nothing to note`)
  const file = lookedFile(this, harness)
  noted.set(this, { file, at: writtenAt(file) })
  const started = Math.floor(Date.now() / 1000)
  await this.waitUntil(
    async () => Math.floor(Date.now() / 1000) > started,
    "upstream's publishing schedule to come round",
  )
})

/**
 * ...AND WAIT FOR THE BACKGROUND LOOK TO HAVE FINISHED, read off the stamp
 * this row writes as the LAST thing a look does — after the newer copy has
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

/**
 * THE DOWNLOAD THE PERSON WALKED AWAY FROM, FINISHED — read off the candidate
 * root this row writes around a copy that is on disk and not held yet
 * (`../../src/steps.ts`'s layout: `roots/candidates/<pid>/<name>`).
 *
 * It is the right thing to wait on precisely because a candidate is what a
 * download leaves when nobody is waiting for it any more: the record is
 * written at the next start, when the copy is checked and held, so a scenario
 * that waited for a record would be waiting for the thing it is about to
 * provoke.
 */
Then("the download of {string} has finished", async function(this: OlaiWorld, harness: string) {
  const pid = this.ownServer?.pid
  assert.ok(pid, "this scenario downloads an agent, so it must own its server: tag it @scratch:<corpus>")
  const root = join(stateOf(this), "roots", "candidates", String(pid), harness)
  await this.waitUntil(
    async () => existsSync(root),
    `the download of ${harness} to finish and be rooted`,
    HYDRATION_TIMEOUT,
  )
})

/** NOTHING IS HELD: no copy of `harness` is kept by this machine — the state a
 *  refused first copy must leave, because a copy that did not answer is not an
 *  agent this machine has. */
Then("this machine holds no {string}", function(this: OlaiWorld, harness: string) {
  const held = heldCopy(this, harness)
  assert.equal(held, null, `this machine to hold no ${harness}, and its held root names ${held}`)
})
