import assert from "node:assert/strict"
type ElementHandle = NonNullable<Awaited<ReturnType<ReturnType<OlaiWorld["pane"]>["elementHandle"]>>>
import { Then, When } from "@olai/tests/harness/runner.ts"
import { FILTER_INPUT } from "@olai/tests/harness/world.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"

const remembered = new WeakMap<OlaiWorld, Map<string, ElementHandle>>()
When("I remember pane {int} as {string}", async function (this: OlaiWorld, index: number, name: string) {
  const node = await this.pane(index).elementHandle()
  assert.ok(node)
  let panes = remembered.get(this)
  if (!panes) { panes = new Map(); remembered.set(this, panes) }
  panes.set(name, node)
})
Then("pane {int} is still {string}", async function (this: OlaiWorld, index: number, name: string) {
  const old = remembered.get(this)?.get(name)
  assert.ok(old)
  assert.equal(await this.pane(index).evaluate((node, old) => node === old, old), true)
})
Then("pane {int} keeps the filter {string}", async function (this: OlaiWorld, index: number, text: string) {
  await this.waitUntil(async () => await this.pane(index).locator(FILTER_INPUT).inputValue() === text, `pane ${index} to retain its filter`)
})
When("I filter pane {int} by {string}", async function (this: OlaiWorld, index: number, text: string) {
  await this.pane(index).locator(FILTER_INPUT).fill(text)
  await this.waitForFrame()
})
