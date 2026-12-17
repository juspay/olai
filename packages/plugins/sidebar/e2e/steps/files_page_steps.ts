import assert from "node:assert/strict"
import { Then, When } from "@olai/tests/harness/runner.ts"
import { attr } from "@olai/tests/harness/selectors.ts"
import { PLUGIN_TESTID } from "@olai/tests/harness/testids.ts"
import { HYDRATION_TIMEOUT, POLL_TIMEOUT, SIDEBAR, SIDEBAR_BODY, SIDEBAR_FOOT } from "@olai/tests/harness/world.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"
import { selector } from "@olai/web/testlib"

Then("the Files page lists Today, Inbox, the files, the olai group, Plugins and Trash in that order", async function (this: OlaiWorld) {
  const root = this.frontLane().locator(SIDEBAR)
  await root.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  // The list scrolls when the groups outgrow the column: reach the end so
  // every part is in view before their order is measured.
  await root.locator(SIDEBAR_BODY).evaluate((body) => { body.scrollTop = body.scrollHeight })
  const parts = [
    PLUGIN_TESTID.calendarToday,
    PLUGIN_TESTID.inboxLink,
    PLUGIN_TESTID.sidebarFiles,
    PLUGIN_TESTID.vaultGroup,
    PLUGIN_TESTID.section,
    PLUGIN_TESTID.trashLink,
  ].map(selector)
  await this.waitUntil(async () => {
    const tops = await root.evaluate((element, selectors) =>
      selectors.map((one) => element.querySelector(one)?.getBoundingClientRect().top ?? null), parts)
    if (tops.some((top) => top === null)) return false
    for (let i = 1; i < tops.length; i += 1) if (!(tops[i]! > tops[i - 1]!)) return false
    return await root.locator(`${SIDEBAR_FOOT} ${selector(PLUGIN_TESTID.trashLink)}`).count() === 1
  }, "the Files page to list its parts in order").catch(async () => {
    const shown = await root.evaluate((element, selectors) =>
      selectors.map((one) => [one, element.querySelector(one)?.getBoundingClientRect().top ?? null]), parts)
    assert.fail(`the Files page lists ${JSON.stringify(shown)}`)
  })
})

When("I press the file {string} in the Files page", async function (this: OlaiWorld, file: string) {
  const link = this.frontLane()
    .locator(`${selector(PLUGIN_TESTID.outlineLink)}${attr("data-file", file)}`).first()
  await link.waitFor({ state: "visible", timeout: POLL_TIMEOUT })
  await this.press(link)
})
