/**
 * omp's sign-in is a TUI olai only shows as a command: the stand-in marks the
 * served directory the moment anything starts it as its setup
 * (`../fake/marks.ts`), so the mark's absence is the claim that olai did not.
 */
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { Then } from "@olai/tests/harness/runner.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"
import { SETUP_RAN } from "../fake/marks.ts"

Then("omp's own setup was not started", function (this: OlaiWorld) {
  const ran = path.join(this.scratch(), SETUP_RAN)
  assert.ok(!fs.existsSync(ran), `omp's setup ran: ${ran} exists`)
})
