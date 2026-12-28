/**
 * pi's sign-in is its own screen, which olai only shows as a command: the
 * adapter stand-in marks the served directory the moment anything starts it
 * as its sign-in (`../fake/marks.ts`), so the mark's absence is the claim that
 * olai did not.
 */
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { Then } from "@olai/tests/harness/runner.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"
import { LOGIN_RAN } from "../fake/marks.ts"

Then("pi's own sign-in was not started", function (this: OlaiWorld) {
  const ran = path.join(this.scratch(), LOGIN_RAN)
  assert.ok(!fs.existsSync(ran), `pi's sign-in ran: ${ran} exists`)
})
