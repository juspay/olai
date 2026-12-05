/**
 * WHERE A DOWNLOADED PROGRAM IS STARTED FROM — the steps for the claim this
 * row makes about a fetched agent that is the PANEL'S rather than the
 * fetcher's: every start of such a program goes through one door, the one-off
 * question "what has this agent got stored here" included.
 *
 * The door leaves a line in this serve's own log (`../../src/server.ts`'s
 * `prepare`), and the listing leaves the client's own stop reason, so what a
 * scenario asserts is that a question about stored conversations went through
 * the door before it was answered — COUNTED rather than looked for, because
 * every conversation goes through the same door and this serve has already had
 * one.
 */
import assert from "node:assert/strict"

import { Given, Then, When } from "@olai/tests/harness/runner.ts"
import { attr, HYDRATION_TIMEOUT, type OlaiWorld } from "@olai/tests/harness/world.ts"
import { selector } from "@olai/ui-primitives/testids.ts"
import { TESTID } from "olai-plugin-chat/testids"

/** THE LINE THE DOOR WRITES, once per start it has made sure of, and the one a
 *  one-off listing writes when it has finished with the copy it started
 *  (`@kolu/acp-client`'s own stop reason). */
const PREPARED = "chat agent prepared"
const LISTED = "session list complete"

/** How many of those lines name `harness` — the annotations ride with the line
 *  the logger wrote, so the window is this file's one bet about the shape. */
const preparedFor = (world: OlaiWorld, harness: string): number => {
  const log = world.serverLog.text
  let found = 0
  for (let at = log.indexOf(PREPARED); at !== -1; at = log.indexOf(PREPARED, at + 1)) {
    if (log.slice(at, at + 400).includes(harness)) found += 1
  }
  return found
}

/** What this scenario noted, so the step that waits knows what it is waiting to
 *  stop being true. */
const noted = new WeakMap<OlaiWorld, { readonly prepared: number; readonly listed: number }>()

When("what this serve has made sure of {string} is counted", function(this: OlaiWorld, harness: string) {
  noted.set(this, {
    prepared: preparedFor(this, harness),
    listed: this.serverLog.text.split(LISTED).length - 1,
  })
})

Then(
  "the downloaded {string} was made sure of again before it was listed from",
  async function(this: OlaiWorld, harness: string) {
    const was = noted.get(this)
    assert.ok(was, "count what this serve has made sure of first")
    await this.waitUntil(
      async () => preparedFor(this, harness) > was.prepared,
      `a listing of ${harness}'s stored conversations to go through the agent door`,
      HYDRATION_TIMEOUT,
    )
    // ...AND IT WAS A LISTING that started it, which is the half that says the
    // door was used for THIS question rather than for a conversation: the copy
    // was stopped again with the listing's own word.
    await this.waitUntil(
      async () => this.serverLog.text.split(LISTED).length - 1 > was.listed,
      `the listing of ${harness}'s stored conversations to finish`,
      HYDRATION_TIMEOUT,
    )
  },
)

// ── a download, and a person who changes their mind during it ──────────

/**
 * A DOWNLOAD SLOW ENOUGH TO CHANGE YOUR MIND DURING, which every real one is.
 * Longer than agent-distro's own slow index (which only has to outlive a panel
 * mounting): what this one has to outlive is a second gesture being SERVED,
 * which is a conversation opening on another agent.
 */
const LONG_INDEX_MS = 25_000

/** How long "at once" may be: long enough for a menu, a confirmation and a
 *  handshake on a loaded machine, and far short of the download it is being
 *  told apart from. */
const AT_ONCE_MS = 12_000

Given("the downloads index takes a long time over {string}", function(this: OlaiWorld, harness: string) {
  this.agentIndexSlow(harness, LONG_INDEX_MS)
})

/** PRESS THE FRESH SESSION AND PICK A ROW BY THE ENGINE IT OFFERS — the
 *  `to-fetch` form of *I start a fresh session with `<name>`*, which finds its
 *  row by the words a person reads. A row that DOWNLOADS carries its note in
 *  those words, so the engine's own name alone does not find it; agent-distro's
 *  own steps pick by `data-engine` for the same reason. */
When("I start a fresh session with the {string} agent", async function(this: OlaiWorld, engine: string) {
  await freshStart(this, engine)
})

/**
 * ...AND THE SECOND PICK, TIMED — which is how "at once" is said in a scenario.
 * The gesture and the conversation opening are ONE step on purpose: what the
 * defect did was make the second press wait out the first start's download, and
 * a step that only pressed would pass against it and leave the waiting to
 * whichever assertion came next.
 */
When("I pick the {string} agent in this conversation and it opens at once", async function(this: OlaiWorld, engine: string) {
  const began = Date.now()
  await freshStart(this, engine)
  await this.waitUntil(
    async () => await this.chat(selector(TESTID.chatAgent)).getAttribute("data-agent") === engine,
    `the conversation to open on ${engine}`,
    HYDRATION_TIMEOUT,
  )
  const took = Date.now() - began
  assert.ok(
    took < AT_ONCE_MS,
    `opening ${engine} took ${took}ms while a download of ${LONG_INDEX_MS}ms was in flight, `
      + "so it waited for that download rather than being served beside it",
  )
})

/** The gesture both of those are: the agent line's *Fresh start*, the engine
 *  picked out of its menu by id, and the confirmation it asks. */
const freshStart = async (world: OlaiWorld, engine: string): Promise<void> => {
  const fresh = world.chat(selector(TESTID.chatFreshSession))
  await fresh.first().waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  await fresh.first().click()
  const menu = selector(TESTID.agentEngineMenu)
  await world.wholeWindow().locator(`${menu} [role="menuitem"]${attr("data-engine", engine)}`).click()
  await world.wholeWindow().getByRole("group", { name: "Confirm fresh start", exact: true })
    .getByRole("button", { name: "Start fresh chat", exact: true }).click()
}

/**
 * ...AND WHAT THE FIRST PRESS DOES WHEN ITS DOWNLOAD LANDS — nothing, since a
 * later gesture overtook it (`../../src/chat.ts`'s `gesture`). Read once the
 * agent line's *Fresh start* stops saying it is busy, which is when the last
 * start request this conversation made has come back: an overtaken start that
 * did open would have done so before answering.
 */
Then(
  "once every start on this conversation has ended, it is still on {string}",
  async function(this: OlaiWorld, engine: string) {
    await this.waitUntil(
      async () =>
        await this.chat(`${selector(TESTID.chatFreshSession)}[aria-busy="true"]`).count() === 0,
      "every start on this conversation to have come back",
      LONG_INDEX_MS + HYDRATION_TIMEOUT,
    )
    const on = await this.chat(selector(TESTID.chatAgent)).getAttribute("data-agent")
    assert.equal(on, engine, `the conversation the person picked last (${engine}) to stand, and it is on ${on}`)
  },
)

/** The wait as the open conversation draws it
 *  (`../../src/browser/chat/Fetching.tsx`), which is the face a person who
 *  pressed inside a conversation reads — the outline row's own line is the
 *  other one, and agent-distro's steps assert that. */
Then("the chat panel says it is downloading {string}", async function(this: OlaiWorld, name: string) {
  const line = this.chat(`${selector(TESTID.chatFetching)}${attr("data-step", "downloading")}`)
  await line.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  const words = (await line.innerText()).trim()
  assert.ok(
    words.startsWith(`Downloading ${name}`),
    `the panel to say it is downloading ${JSON.stringify(name)}, and it says ${JSON.stringify(words)}`,
  )
})
