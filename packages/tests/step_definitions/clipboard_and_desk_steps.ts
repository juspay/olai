/**
 * The clipboard's two steps and the way back to a desktop window width — the
 * pieces that survived the tabs plugin because they were never about tabs.
 */
import { Then, When } from "@olai/tests/harness/runner.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"

When("I let the page use the clipboard", async function (this: OlaiWorld) {
  await this.context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(this.page.url()).origin })
})

Then("the clipboard holds the link to {string}", async function (this: OlaiWorld, href: string) {
  const wanted = new URL(href, this.page.url()).href
  let held = ""
  try {
    await this.waitUntil(async () => (held = await this.page.evaluate(() => navigator.clipboard.readText())) === wanted,
      `the clipboard to hold ${wanted}`)
  } catch {
    throw new Error(`the clipboard to hold ${wanted}, and it holds ${JSON.stringify(held)}`)
  }
})

When("I widen the window to a desk", async function (this: OlaiWorld) {
  // The laptop the suite lays out at, back from a phone-width visit.
  await this.sizeWindow(1440, 900)
  await this.waitForFrame()
})
