/**
 * THE THUMB BAR (`../../src/Frame.tsx`'s `layout.thumbs`): the bar itself —
 * where it is, how tall, what it holds, what the page clears for it — and a
 * tap on a door. What each door DOES is the owning plugin's claim (a day
 * opens, the agenda opens, the drawer opens, the palette opens), and those are
 * the steps those plugins already have; what is here is the bar's own shape
 * and the thumbs' shared face (`contracts/Thumb.tsx`): its label, whether it
 * is lit, what it counts.
 */

import * as assert from "node:assert";
import { Given, Then, When } from "@olai/tests/harness/runner.ts";
import { PLUGIN_TESTID } from "@olai/tests/harness/testids.ts";
import { selector } from "@olai/web/testlib";
import { keysSettled } from "@olai/tests/harness/settling.ts";
import {
  PALETTE_INPUT,
  POLL_TIMEOUT,
  SIDEBAR_BODY,
  ZOOM,
} from "@olai/tests/harness/world.ts";
import type { ElementHandle } from "@olai/tests/harness/playwright.ts";
import type { Box, OlaiWorld } from "@olai/tests/harness/world.ts";

import { TESTID } from "../../src/testids.ts";

const BAR = selector(TESTID.thumbs);
const CHATS = selector(PLUGIN_TESTID.thumbChats);
const ROSTER = selector(PLUGIN_TESTID.agentRoster);
const NOW_PAGE = selector(PLUGIN_TESTID.nowPage);

/** What the frame reserves under every page for the bar, as it RESOLVES. */
const reserved = (world: OlaiWorld): Promise<number> => world.lengthOf("var(--height-bottom-chrome, 0px)");

/** A door, by the word under its icon — the one thing a person reads. */
const thumb = (world: OlaiWorld, label: string) =>
  world.wholeWindow().locator(BAR).getByRole("link", { name: label, exact: true })
    .or(world.wholeWindow().locator(BAR).getByRole("button", { name: label, exact: true }));

Then("the thumb bar holds {string}", async function (this: OlaiWorld, labels: string) {
  await this.wholeWindow().locator(BAR).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const doors = await this.wholeWindow().locator(`${BAR} > *`).evaluateAll((elements) =>
    elements.map((element) => element.getAttribute("aria-label") ?? ""));
  assert.deepStrictEqual(doors, labels.split(" "), "the bar's doors, left to right");
});

/** ...and with no bar the page keeps no room for one: the frame's own reading
 *  of the bar (`../../src/layout/live.ts`'s `thumbBar`) is what both the bar
 *  and `--height-bottom-chrome` follow, so they go together. */
Then("there is no thumb bar", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(BAR).waitFor({ state: "hidden", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => await reserved(this) === 0, "the frame to reserve nothing under the page");
});

/** The bar on the page now, and its first door, held as elements so a later
 *  step can ask whether they are still the ones on the page; and the box it
 *  had, the strip it comes back to. */
const noted = new WeakMap<OlaiWorld, { bar: ElementHandle; door: ElementHandle; box: Box }>();

When("I note which thumb bar is drawn", async function (this: OlaiWorld) {
  const bar = await this.wholeWindow().locator(BAR).elementHandle({ timeout: POLL_TIMEOUT });
  const door = await this.wholeWindow().locator(`${BAR} > *`).first().elementHandle({ timeout: POLL_TIMEOUT });
  assert.ok(bar !== null && door !== null, "no thumb bar to note");
  noted.set(this, { bar, door, box: await this.box(this.wholeWindow().locator(BAR), "the thumb bar") });
});

// ── a tap where the bar comes back ─────────────────────────────────────
//
// A THUMB TYPING HAS NO BAR, and a tap that takes the caret out of the field
// brings it back. The focus leaves the field on the tap's way down, and the
// browser asks again what is under the finger on its way up: a bar drawn
// between the two took the tap from whatever stood in its strip
// (`../../src/layout/thumb-owner.ts`). The strip is the bar's own box, noted
// while it was drawn, and the control stood in it is an outline row's bullet:
// in no pane, a link, and what a tap on it does is plain to see.

/** AN OUTLINE TOO LONG FOR A PHONE'S SCREEN: twenty rows under one, so the
 *  page scrolls and a row can be stood anywhere on it. */
Given("an outline too long for a phone's screen", function (this: OlaiWorld) {
  this.writeServed("too-long.olai", [
    JSON.stringify({ id: "long-root", ord: "a0", title: "A long list" }),
    ...Array.from({ length: 20 }, (_, i) => JSON.stringify({
      id: `long-row-${i}`, parent: "long-root", ord: `a${String(i).padStart(2, "0")}`,
      title: `Row ${i}`,
    })),
  ].join("\n"));
});

const middle = (box: Box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });

/** THE PAGE MOVED, AS A THUMB WOULD MOVE IT, until the row's bullet stands in
 *  the strip the bar was noted in. Setting the stage, before the tap: the
 *  step after it asserts where everything stands. */
When("the page is scrolled so the bullet of {string} stands where the thumb bar was", async function (this: OlaiWorld, id: string) {
  const strip = (noted.get(this) ?? assert.fail("no thumb bar was noted")).box;
  const bullet = await this.box(this.within(id, ZOOM), `the bullet of "${id}"`);
  await this.page.evaluate((by) => window.scrollBy({ top: by, behavior: "instant" }), middle(bullet).y - middle(strip).y);
  await this.waitForFrame();
});

/** WHAT MAKES THE TAP A TEST OF THE BAR'S RETURN, asserted before it: a field
 *  has the caret, no bar is drawn, and the bullet's middle — where a finger
 *  lands on it — is inside the box the bar had, with nothing over it. */
Then("the bullet of {string} stands where the thumb bar was, with the caret in a field", async function (this: OlaiWorld, id: string) {
  const strip = (noted.get(this) ?? assert.fail("no thumb bar was noted")).box;
  assert.strictEqual(await this.wholeWindow().locator(BAR).isVisible(), false, "the thumb bar is drawn");
  const typing = await this.page.evaluate(() => {
    const at = document.activeElement;
    return at instanceof HTMLInputElement || at instanceof HTMLTextAreaElement || (at instanceof HTMLElement && at.isContentEditable);
  });
  assert.ok(typing, "no field has the caret");
  const bullet = this.within(id, ZOOM);
  const at = middle(await this.box(bullet, `the bullet of "${id}"`));
  assert.ok(at.x >= strip.x && at.x <= strip.x + strip.width && at.y >= strip.y && at.y <= strip.y + strip.height,
    `the bullet's middle ${JSON.stringify(at)} is outside the bar's strip ${JSON.stringify(strip)}`);
  assert.ok(await bullet.evaluate((element, at) => element.contains(document.elementFromPoint(at.x, at.y)), at),
    "something else is over the bullet's middle");
});

/** THE SAME ELEMENTS, still on the page: shown again rather than built again. */
Then("the thumb bar is the one drawn before the keyboard went up", async function (this: OlaiWorld) {
  const held = noted.get(this) ?? assert.fail("no thumb bar was noted");
  const now = await this.wholeWindow().locator(BAR).elementHandle({ timeout: POLL_TIMEOUT });
  assert.ok(now !== null, "no thumb bar is drawn");
  assert.ok(await held.bar.evaluate((was, is) => was === is && was.isConnected, now), "the thumb bar was built again");
  assert.ok(await held.door.evaluate((was) => was.isConnected), "a door in the thumb bar was built again");
});

/** A HIDDEN BAR IS OUT OF EVERY REACH: not laid out, no door in the tab order,
 *  and nothing of it in the tree a screen reader reads. */
Then("the thumb bar is out of reach of the keyboard and a screen reader", async function (this: OlaiWorld) {
  const bar = this.wholeWindow().locator(BAR);
  assert.strictEqual(await bar.count(), 1, "the thumb bar left the page rather than being hidden");
  assert.strictEqual(await bar.isVisible(), false, "the thumb bar is still drawn");
  const reach = await bar.evaluate((nav) => ({
    focusable: [...nav.querySelectorAll<HTMLElement>("a[href], button, [tabindex]")].filter((one) => one.checkVisibility()).length,
  }));
  assert.strictEqual(reach.focusable, 0, "a door in the hidden bar can still be reached");
  const tree = await this.wholeWindow().getByRole("navigation", { name: "Quick access" }).count();
  assert.strictEqual(tree, 0, "the hidden bar is still in the tree a screen reader reads");
});

/** The bar is drawn, at the foot of the screen, and the page keeps its room. */
Then("the thumb bar is drawn", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(BAR).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const bar = await this.box(this.wholeWindow().locator(BAR), "the thumb bar");
  await this.waitUntil(async () => Math.abs(await reserved(this) - bar.height) <= 1,
    "the frame to reserve the thumb bar's height under the page");
});

/** A finger's height (the 44px both platforms print), pinned to the foot of
 *  the viewport, edge to edge, each door at least a finger wide. */
Then("the thumb bar is a finger's height at the foot of the screen", async function (this: OlaiWorld) {
  const bar = await this.box(this.wholeWindow().locator(BAR), "the thumb bar");
  const viewport = this.viewport();
  assert.ok(bar.height >= 44, `the bar is ${Math.round(bar.height)}px tall, under a finger's 44`);
  assert.ok(Math.abs(bar.y + bar.height - viewport.height) <= 1,
    `the bar's foot is at ${Math.round(bar.y + bar.height)}px on a ${viewport.height}px screen — it is not pinned to the foot`);
  assert.ok(bar.x <= 1 && Math.abs(bar.x + bar.width - viewport.width) <= 1,
    `the bar spans ${Math.round(bar.x)}–${Math.round(bar.x + bar.width)}px of a ${viewport.width}px screen`);
  for (const door of await this.wholeWindow().locator(`${BAR} > *`).all()) {
    const box = await this.box(door, "a thumb");
    assert.ok(box.width >= 44 && box.height >= 44,
      `${await door.getAttribute("aria-label")} is ${Math.round(box.width)}×${Math.round(box.height)}px, under a finger's size`);
  }
});

/** `--height-bottom-chrome` (`../../src/layout/css.ts`) is what every page's
 *  clearance adds under its last row, so the bar never covers one. Measured
 *  through a box sized by the token rather than read as text: the token is a
 *  `var()` reference, and what matters is what it RESOLVES to. */
Then("the frame reserves the thumb bar's height under the page", async function (this: OlaiWorld) {
  const bar = await this.box(this.wholeWindow().locator(BAR), "the thumb bar");
  const room = await reserved(this);
  assert.ok(Math.abs(room - bar.height) <= 1,
    `the frame reserves ${Math.round(room)}px under the page for a bar ${Math.round(bar.height)}px tall`);
});

When("I tap the thumb {string}", async function (this: OlaiWorld, label: string) {
  await this.press(thumb(this, label), "tap");
});

Then("the thumb {string} is current", async function (this: OlaiWorld, label: string) {
  await this.waitUntil(async () => (await thumb(this, label).getAttribute("aria-current")) === "page",
    `the thumb ${label} to be lit as the page`);
});

Then("the thumb {string} is not current", async function (this: OlaiWorld, label: string) {
  await this.waitUntil(async () => (await thumb(this, label).getAttribute("aria-current")) === null,
    `the thumb ${label} to be unlit`);
});

Then("no thumb is current", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(BAR).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.strictEqual(await this.wholeWindow().locator(`${BAR} [aria-current="page"]`).count(), 0, "a thumb is lit on a page none of them opens");
});

/** The Now page, which is where what is owed is drawn since the Agenda page
 *  was retired — the thumb beside **Today** is the **Now** button now. */
Then("the Now page is open from the bar", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(NOW_PAGE).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

/** The badge is `data-waiting`, the count of conversations that need a person
 *  — the chats standing `needs-you`, and nothing else: a chat whose agent has
 *  gone is owed no answer. It is drawn only while it is not zero. */
Then("the Chats thumb counts {int} waiting", async function (this: OlaiWorld, count: number) {
  await this.waitUntil(async () => (await this.wholeWindow().locator(CHATS).getAttribute("data-waiting")) === String(count),
    `the Chats thumb to count ${count} waiting`);
  assert.strictEqual((await this.wholeWindow().locator(CHATS).innerText()).replace(/\s+/g, " ").trim(), `${count} Chats`, "the badge is the count and nothing else");
});

Then("the Chats thumb counts nobody", async function (this: OlaiWorld) {
  await this.waitUntil(async () => (await this.wholeWindow().locator(CHATS).getAttribute("data-waiting")) === "0",
    "the Chats thumb to count nobody");
  assert.strictEqual((await this.wholeWindow().locator(CHATS).innerText()).trim(), "Chats", "a zero is a number nobody acts on, so none is drawn");
});

/** The caret is on the Chats list, and the drawer has scrolled it onto the
 *  screen — whether or not a chat waits on an answer, the list is where the
 *  thumb lands. */
Then("the caret is on Chats, in view", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(SIDEBAR_BODY).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(
    () => this.page.evaluate((roster) => {
      const list = document.querySelector(roster);
      if (list === null || !list.contains(document.activeElement)) return false;
      const box = list.getBoundingClientRect();
      return box.top < innerHeight && box.bottom > 0;
    }, ROSTER),
    "the caret to land on the Chats list, scrolled into view",
  );
});

Then("the palette box reads {string}", async function (this: OlaiWorld, text: string) {
  const input = this.wholeWindow().locator(PALETTE_INPUT);
  await input.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => (await input.inputValue()) === text, `the palette box to read ${JSON.stringify(text)}`);
  assert.ok(await input.evaluate((element) => element === document.activeElement), "the palette box has the caret");
});

/** Typed after what is already there — a `fill` would replace the prefix the
 *  thumb primed, which is the thing the scenario is about. */
When("I type {string} into the palette box", async function (this: OlaiWorld, text: string) {
  const input = this.wholeWindow().locator(PALETTE_INPUT);
  await input.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await input.pressSequentially(text);
});

When("I press {string} in the palette", async function (this: OlaiWorld, key: string) {
  await this.wholeWindow().locator(PALETTE_INPUT).press(key);
  await keysSettled(this);
});

/** A LINE OF ROOM at the foot of the page, and nothing for a bar: what a
 *  desktop keeps whether or not anything is being typed. */
Then("the page keeps a line of room at its foot", async function (this: OlaiWorld) {
  const kept = {
    tall: await this.lengthOf("var(--clearance)"),
    rem: await this.page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize)),
  };
  assert.ok(Math.abs(kept.tall - kept.rem) <= 1, `the page keeps ${JSON.stringify(kept)} at its foot`);
  assert.strictEqual(await reserved(this), 0, "a desktop reserves room for a bar of buttons");
});
