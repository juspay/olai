import * as assert from "node:assert"
import { Then, When } from "@olai/tests/harness/runner.ts"
import { attr, PALETTE, PALETTE_INPUT, PALETTE_ITEM, POLL_TIMEOUT } from "@olai/tests/harness/world.ts"
import { answered } from "@olai/tests/harness/shortlist.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"
import { wireHoldOf } from "@olai/tests/harness/wire_hold.ts"

Then("the last palette row is {string}", async function (this: OlaiWorld, label: string) {
  const rows = this.wholeWindow().locator(PALETTE_ITEM)
  await rows.first().waitFor({ state: "visible", timeout: POLL_TIMEOUT })
  const last = rows.last()
  await this.waitUntil(
    async () => (await last.innerText()).replace(/\s+/g, " ").includes(label),
    `the last palette row to read ${JSON.stringify(label)}`,
  )
})

When("I remember the palette row {string}", async function (this: OlaiWorld, id: string) {
  const row = this.wholeWindow().locator(`${PALETTE_ITEM}${attr("data-id", id)}`)
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT })
  await row.evaluate((element) => {
    (window as unknown as { __olaiPaletteRow?: Element }).__olaiPaletteRow = element
  })
})

Then("the palette row {string} is still the same element", async function (this: OlaiWorld, id: string) {
  const row = this.wholeWindow().locator(`${PALETTE_ITEM}${attr("data-id", id)}`)
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT })
  const same = await row.evaluate((element) =>
    (window as unknown as { __olaiPaletteRow?: Element }).__olaiPaletteRow === element,
  )
  assert.ok(same, `the palette row ${JSON.stringify(id)} was drawn again while the text changed`)
})

When("the answers to this tab's search requests are held", function (this: OlaiWorld) {
  const hold = wireHoldOf(this)
  assert.ok(hold, "this tab's socket was never routed through a hold")
  hold.holdAnswersTo((tag) => tag === "surface/search/searchResults/get")
})

When("the tab's search question is in flight", async function (this: OlaiWorld) {
  const hold = wireHoldOf(this)
  assert.ok(hold, "this tab's socket was never routed through a hold")
  await this.waitUntil(() => Promise.resolve(hold.asked), "the tab's search question to be waiting")
})

When("the held search answers reach the page", async function (this: OlaiWorld) {
  const hold = wireHoldOf(this)
  assert.ok(hold, "this tab's socket was never routed through a hold")
  hold.release()
  await this.waitForFrame()
})

When("the palette has answered its search", async function (this: OlaiWorld) {
  const input = this.wholeWindow().locator(PALETTE_INPUT)
  await answered(this.wholeWindow(), PALETTE, await input.inputValue())
})
