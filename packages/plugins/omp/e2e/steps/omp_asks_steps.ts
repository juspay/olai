/**
 * WHAT A FORM-ASKED QUESTION LEAVES UNDRAWN on this row's wire.
 *
 * omp's `ask` call is announced beside the form that IS its question, and the
 * leg names it (`../../src/leg.ts`'s `asksThroughForm`), so the conversation
 * draws the form and not the call. The claim is an absence, asserted over
 * chat's DOM through `olai-plugin-chat/testids`, the declared door the other
 * steps here use.
 */
import assert from "node:assert/strict"
import { Then } from "@olai/tests/harness/runner.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"
import { selector } from "@olai/ui-primitives/testids.ts"
import { TESTID } from "olai-plugin-chat/testids"

Then("the conversation draws no tool call", async function (this: OlaiWorld) {
  assert.equal(await this.chat(selector(TESTID.chatTool)).count(), 0, "the conversation draws a tool call card")
})
