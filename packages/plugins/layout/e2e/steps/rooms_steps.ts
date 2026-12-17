import assert from "node:assert/strict"
import { Then, When } from "@olai/tests/harness/runner.ts"
import { attr } from "@olai/tests/harness/selectors.ts"
import { POLL_TIMEOUT, SHORTCUTS, SIDEBAR } from "@olai/tests/harness/world.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"
import { selector } from "@olai/web/testlib"
import { TESTID } from "../../src/testids.ts"

const ROOM = selector(TESTID.room)
const roomsNav = (world: OlaiWorld) => world.wholeWindow().getByRole("navigation", { name: "Main" }).first()
const roomOf = (world: OlaiWorld, name: string) =>
  roomsNav(world).locator(`${ROOM}${attr("data-room", name.toLowerCase())}`).first()

Then("the header names the rooms {string}", async function (this: OlaiWorld, names: string) {
  const wanted = names.split(" ").map((one) => one.toLowerCase())
  await this.waitUntil(async () => {
    const held = await roomsNav(this).locator(ROOM).evaluateAll((links) => links.map((link) => link.getAttribute("data-room")))
    return JSON.stringify(held) === JSON.stringify(wanted)
  }, `the header to name ${names}`)
})

Then("the room {string} is marked", async function (this: OlaiWorld, name: string) {
  await this.waitUntil(async () => await roomOf(this, name).getAttribute("aria-current") === "page",
    `${name} to be the marked room`)
})

When("I press the room {string}", async function (this: OlaiWorld, name: string) {
  await this.press(roomOf(this, name))
})

Then("the room {string} links to {string}", async function (this: OlaiWorld, name: string, href: string) {
  await this.waitUntil(async () => await roomOf(this, name).getAttribute("href") === href,
    `${name} to link to ${href}`)
})

Then("the room {string} waits on {int}", async function (this: OlaiWorld, name: string, count: number) {
  await this.waitUntil(async () => await roomOf(this, name).getAttribute("data-waiting") === String(count),
    `${name} to carry data-waiting="${count}"`)
})

Then("the room {string} is named {string}", async function (this: OlaiWorld, name: string, said: string) {
  await this.waitUntil(async () => await roomOf(this, name).getAttribute("aria-label") === said,
    `${name} to be named ${JSON.stringify(said)}`)
})

Then("the Files list is the page", async function (this: OlaiWorld) {
  await this.frontLane().locator(SIDEBAR).waitFor({ state: "visible", timeout: POLL_TIMEOUT })
})

Then("the shortcuts list says {string} as {string}", async function (this: OlaiWorld, said: string, keys: string) {
  await this.wholeWindow().locator(SHORTCUTS).first().waitFor({ state: "visible", timeout: POLL_TIMEOUT })
  const rows = await this.wholeWindow().locator(`${SHORTCUTS} li`).evaluateAll((items) =>
    items.map((item) => [item.querySelector("span")?.textContent?.trim(), item.querySelector("kbd")?.textContent?.trim()]))
  assert.ok(rows.some(([what, spelled]) => what === said && spelled === keys),
    `the shortcuts list does not say "${said}" as "${keys}"; it lists ${JSON.stringify(rows)}`)
})
