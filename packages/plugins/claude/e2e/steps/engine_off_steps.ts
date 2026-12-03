/**
 * WHAT AN EMPTY `OLAI_CLAUDE` SAYS ON THE PLUGINS PANEL.
 *
 * THIS STEP IS THIS ROW'S because the sentence is: an engine owns every word
 * about itself, and `OFF` is the one a person reads when they set this engine's
 * own variable empty rather than leaving it to be downloaded. It is the same
 * shape opencode's and antigravity's steps have, and it lives beside this
 * engine for the same reason.
 *
 * What it asserts about on the other side is chat's DOM, through
 * `olai-plugin-chat/testids` — a declared contract door of a package this one
 * already depends on, because an engine's row is drawn by the conversation
 * plugin.
 */
import assert from "node:assert/strict"
import { Then } from "@olai/tests/harness/runner.ts"
import { HYDRATION_TIMEOUT, type OlaiWorld } from "@olai/tests/harness/world.ts"
import { selector } from "@olai/ui-primitives/testids.ts"
import { TESTID } from "olai-plugin-chat/testids"

import { NAME, OFF } from "../../src/install.ts"
import { name } from "../../src/index.ts"

Then("the Claude Code inspector row explains it is switched off, under Needs attention", async function(this: OlaiWorld) {
  const row = this.pluginsPanel().locator(`[data-section="Needs attention"] [data-pref="plugin-${name}"]`)
  const said = row.locator(selector(TESTID.engineMissing))
  await said.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  const read = await said.innerText()
  assert.ok(read.includes(OFF.why), `the ${name} row to carry ${JSON.stringify(OFF.why)}, and it reads ${JSON.stringify(read)}`)
  // NO LINK: `OFF.where` is null, because there is nowhere to send somebody
  // who switched an engine off on purpose.
  assert.equal(await said.getByRole("link").count(), 0)
  // ...and the ROW is still enabled: what is off is the engine's variable, not
  // the plugin, and a panel that conflated them would be answering a question
  // nobody asked.
  assert.equal(await row.getByRole("switch", { name: `Enable ${NAME}` }).getAttribute("aria-checked"), "true")
})
