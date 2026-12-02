/**
 * THE DIRECTORY A DOWNLOADED COPY IS STARTED IN — one step, which leaves
 * agent-distro's own profile format (`plugin.json`, the `asia.nixos.agent-distro`
 * extension) in the directory olai serves.
 *
 * WHY THIS IS HERE AT ALL. Everything olai does to a fetched copy happens in a
 * directory: `<program> --version` in the one olai itself was started in, and
 * the engine's `initialize` check in the SERVED one (`olai-plugin-chat`'s
 * `server.ts`). agent-distro's real launchers read that directory: a
 * `plugin.json` there, anywhere up to the git root, is the profile in effect,
 * and a `secret` variable of its `env` that the environment does not set is
 * prompted for — which, with no terminal on stdin, is a refusal before the
 * harness is started at all:
 *
 *     agent-distro: error: cannot prompt for OLAI_MEASURE_KEY (stdin is not a terminal).
 *
 * WHAT THE STAND-IN CAN AND CANNOT DO WITH THAT. A `@fetch:` copy is this
 * plugin's own wrapper around a scripted fake (`../../src/e2e.testlib.ts`),
 * and it CAN be published as one that refuses the check (`Manners`'
 * `refuses`) — but that refusal rides on the copy, and no fake has a
 * launcher, a profile, or any reading of the directory it was started in. So
 * the file this step writes changes nothing for the copy — which is itself
 * the claim the scenario beside it makes about a stand-in, and it is written
 * rather than imagined so the scenario is about a directory that really
 * carries one.
 *
 * What the fakes DO give is the other half, and the half the review asked
 * about: the answer check asks `initialize` and NOTHING else, so anything a
 * directory does to a conversation is met after the copy has been checked and
 * held, and no refusal is filed against the copy. `the next agent boot will
 * hang` (`olai-plugin-chat`'s steps) is that, told through the one directory
 * lever the fakes have.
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
  const fold = this.page.locator(
    `${selector(TESTID.agentFold)}${attr("data-agent", this.nodeId(node))}`,
  )
  assert.equal(await fold.count(), 0, `node ${JSON.stringify(node)} to have no conversation open yet`)
})
