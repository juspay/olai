/**
 * THE DIRECTORY A DOWNLOADED COPY IS STARTED IN — one step, which leaves
 * agent-distro's own profile format (`plugin.json`, the `asia.nixos.agent-distro`
 * extension) in the directory olai serves.
 *
 * WHY THIS IS HERE AT ALL. olai starts a fetched copy in TWO directories, and
 * only one of them is anybody else's: both of its checks — `<program>
 * --version` and the engine's `initialize` check — run in a directory of
 * olai's own that carries no profile (`@olai/plugin-api`'s
 * `HarnessAsk.answers`), and only the conversation runs in the SERVED one.
 * agent-distro's real launchers read the directory they are started in: a
 * `plugin.json` there, anywhere up to the git root, is the profile in effect,
 * and a `secret` variable of its `env` that the environment does not set is
 * prompted for — which, with no terminal on stdin, is a refusal before the
 * harness is started at all, on every invocation including `--version`:
 *
 *     agent-distro: error: cannot prompt for OLAI_MEASURE_KEY (stdin is not a terminal).
 *
 * WHAT THE STAND-IN DOES WITH THAT. A `@fetch:` copy is this plugin's own
 * launcher around a scripted fake (`../../src/e2e.testlib.ts`), and one
 * published as `needs-profile` reads the directory it is started in exactly
 * as the real launcher does: it refuses in a directory carrying such a
 * `plugin.json` and answers everything anywhere else. So the file this step
 * writes is what the scenario beside it turns on, in both halves — the copy
 * that is held because olai's own directory carries no profile, and the
 * conversation that cannot start because the served one does.
 *
 * The second scenario tells the same shape through an ORDINARY copy and the
 * one directory lever every fake has: `the next agent boot will hang`
 * (`olai-plugin-chat`'s steps), which holds the start open long enough to read
 * that the copy was checked and held before the served directory had reached
 * anything at all.
 */
import assert from "node:assert/strict"
import * as fs from "node:fs"
import * as path from "node:path"

import { Given, Then } from "@olai/tests/harness/runner.ts"
import { attr, type OlaiWorld } from "@olai/tests/harness/world.ts"
import { selector } from "@olai/ui-primitives/testids.ts"
import { TESTID } from "olai-plugin-chat/testids"

/** A profile in agent-distro's format: an Agent Plugins manifest whose
 *  `asia.nixos.agent-distro` extension declares one `secret` variable. The
 *  hint is what a real launcher prints above the prompt it cannot make. */
const PROFILE = {
  $schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
  name: "olai-e2e-directory",
  description: "a served directory that asks every launch for one secret",
  extensions: {
    "asia.nixos.agent-distro": {
      env: {
        OLAI_E2E_PROFILE_KEY: { secret: true, hint: "Any value; this profile only asks to be asked" },
      },
    },
  },
}

Given("the served directory carries a profile that asks for a secret", function(this: OlaiWorld) {
  fs.writeFileSync(path.join(this.scratch(), "plugin.json"), `${JSON.stringify(PROFILE, null, 2)}\n`)
})

/** NOT YET, read at this instant rather than waited for: the point of the
 *  step before it is the window it holds open, and a step that waited would
 *  pass just as well on a conversation that had already opened and closed.
 *  A held boot draws no fold at all — the node is not bound to an agent until
 *  one is open — so the fold's absence is the whole of the claim. */
Then("node {string} has no conversation open yet", async function(this: OlaiWorld, node: string) {
  const fold = this.wholeWindow().locator(
    `${selector(TESTID.agentFold)}${attr("data-agent", this.nodeId(node))}`,
  )
  assert.equal(await fold.count(), 0, `node ${JSON.stringify(node)} to have no conversation open yet`)
})
