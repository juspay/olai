import * as assert from "node:assert"
import { Then, When } from "@olai/tests/harness/runner.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"
import { PALETTE_ITEM, attr } from "@olai/tests/harness/world.ts"

Then("node {string} ranks before the outline hit {string}", async function(this: OlaiWorld, node: string, file: string) {
  const ids = await this.wholeWindow().locator(PALETTE_ITEM).evaluateAll(rows => rows.map(row => row.getAttribute("data-id")))
  const outline = ids.indexOf(`hit-${file}`)
  const record = ids.indexOf(`hit-#${node}`)
  assert.ok(record >= 0 && outline > record, `${node} to rank ahead of ${file}`)
})

Then("the hit {string} ranks before the hit {string}", async function(this: OlaiWorld, first: string, second: string) {
  const ids = await this.wholeWindow().locator(PALETTE_ITEM).evaluateAll(rows => rows.map(row => row.getAttribute("data-id")))
  const one = ids.indexOf(`hit-${first}`)
  const two = ids.indexOf(`hit-${second}`)
  assert.ok(one >= 0 && two >= 0, `both hits ${first} and ${second} to be listed: ${JSON.stringify(ids)}`)
  assert.ok(one < two, `${first} to rank before ${second}: ${JSON.stringify(ids)}`)
})

When("I point the palette at outline {string}", async function(this: OlaiWorld, file: string) {
  const row = this.wholeWindow().locator(`${PALETTE_ITEM}${attr("data-id", `hit-${file}`)}`)
  await row.hover()
  await this.waitUntil(async () => await row.getAttribute("data-active") === "true", "the outline hit to hold the palette cursor")
})
