/**
 * WHICH COPY A PERSON IS TALKING TO — the steps for the one line that says it
 * out loud. A download is otherwise invisible after it finishes: the copy is a
 * store path nobody draws, and `which copy` is a question only a stand-in
 * agent answers. The agent line names the version of the program the
 * conversation started on, so the claim "olai keeps your agent up to date" is
 * one a person can check without a terminal.
 *
 * THESE STEPS ARE THIS ROW'S for the reason `./fetch_steps.ts` argues: what
 * puts a version on the line is this row's download, and the face it borrows
 * is the conversation panel's, read through `olai-plugin-chat/testids` — that
 * row's declared contract door. The locator is the world's own conversation
 * scope, so a step says "the agent line" and finds it in the fold, in a node
 * page's head or on a chat page's status bar, wherever the scenario put it.
 */
import assert from "node:assert/strict"

import { Then } from "@olai/tests/harness/runner.ts"
import { HYDRATION_TIMEOUT, type OlaiWorld, POLL_TIMEOUT } from "@olai/tests/harness/world.ts"
import { selector } from "@olai/ui-primitives/testids.ts"
import { TESTID } from "olai-plugin-chat/testids"

const agent = selector(TESTID.chatAgent)
const version = selector(TESTID.agentVersion)

/** The version the agent line names, waited for rather than read once: the
 *  line is drawn as soon as the conversation has an agent, and the version
 *  arrives on the frame that says which copy the start landed on. */
Then("the agent line names the version {string}", async function(this: OlaiWorld, words: string) {
  const line = this.chat(version)
  await this.waitUntil(async () => {
    if (await line.count() === 0) return false
    return (await line.first().innerText()).includes(words)
  }, `the agent line to name the version ${JSON.stringify(words)}`, POLL_TIMEOUT)
    .catch(async (cause: unknown) => {
      // WHAT IT DID SAY. "no version at all" and "an older copy's version"
      // read identically through a timeout, and they are different bugs.
      throw new Error(`${String(cause)}\n  the line says: ${JSON.stringify(await this.chat(agent).allInnerTexts())}`)
    })
})

/** NO VERSION AT ALL, which is the whole of what a program olai did not
 *  download says about itself. Asserted only once the agent's own name is on
 *  the line: an empty page passes "there is no version" for the wrong
 *  reason. */
Then("the agent line names no version", async function(this: OlaiWorld) {
  const named = this.chat(agent)
  await named.first().waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  const said = await named.first().innerText()
  assert.equal(
    await this.chat(version).count(),
    0,
    `the agent line to name no version, and it says ${JSON.stringify(said)}`,
  )
})
