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
import { Then, When } from "@olai/tests/harness/runner.ts";
import { PLUGIN_TESTID } from "@olai/tests/harness/testids.ts";
import { selector } from "@olai/web/testlib";
import { keysSettled } from "@olai/tests/harness/settling.ts";
import {
  PALETTE_INPUT,
  POLL_TIMEOUT,
  SIDEBAR_BODY,
} from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

import { TESTID } from "../../src/testids.ts";

const BAR = selector(TESTID.thumbs);
const CHATS = selector(PLUGIN_TESTID.thumbChats);
const ROSTER = selector(PLUGIN_TESTID.agentRoster);
const NOW_PAGE = selector(PLUGIN_TESTID.nowPage);

/** What the frame reserves under every page for the bar, as it RESOLVES:
 *  `--height-bottom-chrome` is a `var()` reference, so it is measured through
 *  a box sized by it rather than read as text. */
const reserved = (world: OlaiWorld): Promise<number> => world.page.evaluate(() => {
  const probe = document.createElement("div");
  probe.style.height = "var(--height-bottom-chrome, 0px)";
  probe.style.position = "absolute";
  document.body.append(probe);
  const height = probe.getBoundingClientRect().height;
  probe.remove();
  return height;
});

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
  await this.wholeWindow().locator(BAR).waitFor({ state: "detached", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => await reserved(this) === 0, "the frame to reserve nothing under the page");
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
  const kept = await this.page.evaluate(() => {
    const box = document.createElement("div");
    box.style.cssText = "position:absolute;height:var(--clearance)";
    document.body.append(box);
    const tall = box.getBoundingClientRect().height;
    box.remove();
    return { tall, rem: parseFloat(getComputedStyle(document.documentElement).fontSize) };
  });
  assert.ok(Math.abs(kept.tall - kept.rem) <= 1, `the page keeps ${JSON.stringify(kept)} at its foot`);
  assert.strictEqual(await reserved(this), 0, "a desktop reserves room for a bar of buttons");
});
