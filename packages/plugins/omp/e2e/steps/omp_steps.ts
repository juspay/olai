/**
 * TWO ABSENCES this row's wire is held to.
 *
 * omp's `ask` call is announced beside the form that IS its question, and the
 * leg names it (`../../src/leg.ts`'s `asksThroughForm`), so the conversation
 * draws the form and not the call — asserted over chat's DOM through
 * `olai-plugin-chat/testids`, the declared door the other steps here use.
 *
 * And omp's sign-in is a TUI olai only shows as a command: the stand-in marks
 * the served directory the moment anything starts it as its setup
 * (`../fake/marks.ts`), so the mark's absence is the claim that olai did not.
 */
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { Then } from "@olai/tests/harness/runner.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"
import { selector } from "@olai/ui-primitives/testids.ts"
import { TESTID } from "olai-plugin-chat/testids"
import { SETUP_RAN } from "../fake/marks.ts"

Then("the conversation draws no tool call", async function (this: OlaiWorld) {
  assert.equal(await this.chat(selector(TESTID.chatTool)).count(), 0, "the conversation draws a tool call card")
})

Then("omp's own setup was not started", function (this: OlaiWorld) {
  const ran = path.join(this.scratch(), SETUP_RAN)
  assert.ok(!fs.existsSync(ran), `omp's setup ran: ${ran} exists`)
})
