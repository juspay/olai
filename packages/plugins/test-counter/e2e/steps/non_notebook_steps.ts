import * as assert from "node:assert"
import { Then, When } from "@olai/tests/harness/runner.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"

Then("the non-notebook fixture shows counter {int}", async function(this: OlaiWorld, count: number) {
  await this.wholeWindow().getByRole("main", { name: "Non-notebook fixture" }).waitFor({ state: "visible" })
  await this.page.waitForFunction((value) => document.querySelector('output[aria-label="Counter value"]')?.textContent === String(value), count)
  assert.equal(await this.wholeWindow().getByRole("alert").count(), 0)
})
When("I increment the non-notebook counter", async function(this: OlaiWorld) {
  await this.wholeWindow().getByRole("button", { name: "Increment counter", exact: true }).click()
})
When("I reload the non-notebook fixture", async function(this: OlaiWorld) {
  await this.page.reload()
})
