/**
 * WHAT A MACHINE WITHOUT AGY IS TOLD, that a sign-in card starts nothing, and
 * the rows one on-demand call draws.
 *
 * THESE STEPS ARE THIS ROW'S because the scenarios name this row: the sentence
 * checked is this package's own `OFF`, and the marker read is the one this
 * package's own fake writes. What they assert about is chat's and the plugins
 * panel's DOM, through `olai-plugin-chat/testids`, a declared contract door of
 * a package this one already depends on.
 */
import assert from "node:assert/strict"
import { existsSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { Given, Then } from "@olai/tests/harness/runner.ts"
import { HYDRATION_TIMEOUT, type OlaiWorld } from "@olai/tests/harness/world.ts"
import { selector } from "@olai/ui-primitives/testids.ts"
import { TESTID } from "olai-plugin-chat/testids"
import { NAME, OFF } from "../../src/install.ts"
import { name } from "../../src/index.ts"
import { LOGIN_MARKER, REFUSE_MODE_MARKER } from "../../src/testlib.ts"

/** The absence line on the plugins panel's row for an engine. */
const missing = selector(TESTID.engineMissing)

/** EVERY TOOL ROW'S LINE, IN ORDER. chat's "a tool call named" reads the first
 *  row only, and on `agy` 1.6.4 the first rows of a tool's first call are
 *  `agy`'s own lookups of the tool's description: what a person sees is those
 *  file reads, then the call. `|` separates what each row's line mentions. */
Then("the chat's tool calls mention, in order, {string}", async function(this: OlaiWorld, list: string) {
  const wanted = list.split("|")
  const lines = this.chat(`${selector(TESTID.chatTool)} ${selector(TESTID.chatToolFold)}`)
  await this.waitUntil(async () => (await lines.count()) === wanted.length, `the chat to show ${wanted.length} tool calls`, HYDRATION_TIMEOUT)
  const said = await lines.allInnerTexts()
  wanted.forEach((words, at) => {
    assert.ok(said[at]?.includes(words), `tool call ${at + 1} to mention ${JSON.stringify(words)}, and it reads ${JSON.stringify(said[at])}`)
  })
})

Then("the Antigravity CLI inspector row explains its absence under Needs attention", async function(this: OlaiWorld) {
  const row = this.pluginsPanel().locator(`[data-section="Needs attention"] [data-pref="plugin-${name}"]`)
  const said = row.locator(missing)
  await said.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  // This engine's OWN sentence: `OLAI_AGY` is set empty on this serve, which
  // is a person switching agy off rather than a machine that has not got it.
  assert.ok((await said.innerText()).includes(OFF.why), `the ${name} row to carry ${JSON.stringify(OFF.why)}, and it reads ${JSON.stringify(await said.innerText())}`)
  // NO LINK: `OFF.where` is null, because there is nowhere to send somebody
  // who turned an engine off on purpose.
  assert.equal(await said.getByRole("link").count(), 0)
  assert.equal(await row.getByRole("switch", { name: `Enable ${NAME}` }).getAttribute("aria-checked"), "true")
})

/** NOTHING WAS SPAWNED, said by the fake itself: it writes this file the moment
 *  anybody starts it with `acp --login`, so its ABSENCE is the claim. */
Then("no Antigravity CLI sign-in was started", function(this: OlaiWorld) {
  const ran = join(this.scratch(), LOGIN_MARKER)
  assert.ok(!existsSync(ran), `a sign-in process ran: ${ran} exists`)
})

/** A HOST WHOSE `agy` HAS NO `auto` MODE: the stand-in refuses `session/set_mode`
 *  while this file sits in the served directory. A property of the machine, so
 *  it is written before the conversation opens. */
Given("this machine's agy offers no auto mode", function(this: OlaiWorld) {
  writeFileSync(join(this.scratch(), REFUSE_MODE_MARKER), "")
})
