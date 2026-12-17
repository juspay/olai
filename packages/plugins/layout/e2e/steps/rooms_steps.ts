import assert from "node:assert/strict"
import { Then, When } from "@olai/tests/harness/runner.ts"
import { attr } from "@olai/tests/harness/selectors.ts"
import { PLUGIN_TESTID } from "@olai/tests/harness/testids.ts"
import { POLL_TIMEOUT, SIDEBAR, WORDMARK } from "@olai/tests/harness/world.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"
import { selector } from "@olai/web/testlib"
import { TESTID } from "../../src/testids.ts"

const ROOM = selector(TESTID.room)
const COLUMN = selector(TESTID.column)
const ROSTER = selector(PLUGIN_TESTID.agentRoster)
const roomsNav = (world: OlaiWorld) => world.wholeWindow().getByRole("navigation", { name: "Main" }).first()
const roomOf = (world: OlaiWorld, name: string) =>
  roomsNav(world).locator(`${ROOM}${attr("data-room", name.toLowerCase())}`).first()

Then("the app's name stands over the list column and the room words start where the page does", async function (this: OlaiWorld) {
  await this.waitUntil(async () => {
    const side = await this.box(this.wholeWindow().locator(COLUMN), "the list column");
    const name = await this.box(this.wholeWindow().locator(WORDMARK).locator(".."), "the name's cell");
    const words = await this.box(this.wholeWindow().locator(ROOM).first(), "the room words");
    const page = await this.box(this.frontLane(), "the page in front");
    return Math.abs(name.x - side.x) <= 1
      && Math.abs(name.width - side.width) <= 1
      && Math.abs(words.x - page.x) <= 1
      && Math.abs(name.x + name.width - page.x) <= 1;
  }, "the app's name to stand over the list column and the room words to start at the page's left edge");
});

Then("the search door overlaps no room word", async function (this: OlaiWorld) {
  const overlapping = await this.page.evaluate(([doorSelector, roomSelector]) => {
    const door = document.querySelector<HTMLElement>(doorSelector);
    const words = [...document.querySelectorAll<HTMLElement>(roomSelector)];
    if (door === null) return ["search door missing"];
    const box = door.getBoundingClientRect();
    return words.flatMap((word) => {
      const other = word.getBoundingClientRect();
      if (other.width === 0 || other.height === 0) return [];
      const overlaps = box.left < other.right && other.left < box.right && box.top < other.bottom && other.top < box.bottom;
      return overlaps ? [word.getAttribute("data-room") ?? "room"] : [];
    });
  }, [selector(PLUGIN_TESTID.headerSearchOpen), ROOM] as const);
  assert.deepEqual(overlapping, [], `the search door covers ${JSON.stringify(overlapping)}`);
});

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

Then("there is no list column", async function (this: OlaiWorld) {
  await this.waitUntil(async () => await this.wholeWindow().locator(COLUMN).count() === 0, "no list column to be drawn")
})

Then("the column beside the page is the {string} list", async function (this: OlaiWorld, room: string) {
  await this.wholeWindow().locator(`${COLUMN}${attr("data-room", room.toLowerCase())}`)
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT })
})

Then("the Files list column holds Today, Inbox, the files and Trash", async function (this: OlaiWorld) {
  const column = this.wholeWindow().locator(`${COLUMN}${attr("data-room", "files")}`)
  for (const id of [PLUGIN_TESTID.calendarToday, PLUGIN_TESTID.inboxLink, PLUGIN_TESTID.sidebarFiles, PLUGIN_TESTID.trashLink]) {
    await column.locator(selector(id)).first().waitFor({ state: "visible", timeout: POLL_TIMEOUT })
  }
})

Then("the column draws no Now row and no Chats heading", async function (this: OlaiWorld) {
  const column = this.wholeWindow().locator(`${COLUMN}${attr("data-room", "files")}`)
  assert.equal(await column.getByRole("link", { name: "Now", exact: true }).count(), 0, "the column draws a Now row")
  assert.equal(await column.getByRole("heading", { name: "Chats", exact: true }).count(), 0, "the column draws a Chats heading")
})

Then("the Chats list is drawn in the column", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(`${COLUMN}${attr("data-room", "chats")} ${ROSTER}`).first()
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT })
})

Then("a phone has no menu button and no drawer", async function (this: OlaiWorld) {
  assert.equal(await this.wholeWindow().getByRole("button", { name: "Show sidebar" }).count(), 0, "the phone bar draws a menu button")
  assert.equal(await this.wholeWindow().getByRole("button", { name: "Hide sidebar" }).count(), 0, "the phone bar draws a hide button")
  assert.equal(await this.wholeWindow().getByRole("button", { name: "Close sidebar" }).count(), 0, "the phone draws a drawer scrim")
})

Then("the column has no resize handle or collapse button", async function (this: OlaiWorld) {
  const column = this.wholeWindow().locator(`${COLUMN}${attr("data-room", "files")}`)
  assert.equal(await column.getByRole("button", { name: /collapse/i }).count(), 0, "the column draws a collapse button")
  assert.equal(await column.getByRole("button", { name: /resize/i }).count(), 0, "the column draws a resize handle")
})

