import assert from "node:assert/strict"
import { Then, When } from "@olai/tests/harness/runner.ts"
import { PLUGIN_TESTID } from "@olai/tests/harness/testids.ts"
import { HYDRATION_TIMEOUT, POLL_TIMEOUT } from "@olai/tests/harness/world.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"

const roster = (world: OlaiWorld) =>
  world.frontLane().locator(`[data-testid="${PLUGIN_TESTID.agentRoster}"]`).first()

Then("the chats page lists the chats {string}", async function (this: OlaiWorld, names: string) {
  await roster(this).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  const wanted = names.split(" ").map((name) => this.nodeId(name)).sort()
  await this.waitUntil(async () => {
    const held = await roster(this).locator(`[data-testid="${PLUGIN_TESTID.agentRow}"]`)
      .evaluateAll((rows) => rows.map((row) => row.getAttribute("data-agent")).filter((one): one is string => one !== null).sort())
    return JSON.stringify(held) === JSON.stringify(wanted)
  }, `the Chats page to list ${names}`)
})

When("I press the chat {string} on the Chats page", async function (this: OlaiWorld, name: string) {
  const row = roster(this).locator(`[data-testid="${PLUGIN_TESTID.agentRow}"][data-agent="${this.nodeId(name)}"]`).first()
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT })
  assert.ok(await row.count() === 1, `the Chats page draws one row for ${name}`)
  await this.press(row)
})
