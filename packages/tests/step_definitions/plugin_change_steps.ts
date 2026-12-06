/**
 * A PLUGIN CHANGE, AS A PAGE LIVES THROUGH IT — the steps of
 * `features/a_plugin_change_keeps_the_page.feature`.
 *
 * A switch ends on a live wire with the plugin card down (`OlaiWorld`'s
 * `connectionLive`), so what happened DURING it is read off the watcher a step
 * plants before it (`../support/cards.ts`). The card's own words, and what it
 * does with a key, a press and typing, are read while it is up.
 */

import * as assert from "node:assert";
import fs from "node:fs";
import path from "node:path";

import { Given, Then, When } from "@cucumber/cucumber";

import { cardsSeen, watchCards } from "../support/cards.ts";
import { NODE, NODE_TITLE, nodeSelector, PLUGIN_CHANGE, POLL_TIMEOUT, TITLE_EDITOR } from "../support/world.ts";
import type { OlaiWorld } from "../support/world.ts";

When("I watch the connection and the cards", async function (this: OlaiWorld) {
  await watchCards(this);
});

Then("the connection never left {string}", async function (this: OlaiWorld, state: string) {
  const { connection } = await cardsSeen(this);
  assert.ok(connection.length > 0, "the connection card published no state while it was watched");
  assert.deepStrictEqual(
    connection.filter((one) => one !== state),
    [],
    `the connection went ${connection.join(" → ")} while it was watched`,
  );
});

Then("the connection never read {string}", async function (this: OlaiWorld, state: string) {
  const { connection } = await cardsSeen(this);
  assert.ok(connection.length > 0, "the connection card published no state while it was watched");
  assert.ok(!connection.includes(state), `the connection went ${connection.join(" → ")} while it was watched`);
});

Then("the {string} card went up once", async function (this: OlaiWorld, title: string) {
  const { ups } = await cardsSeen(this);
  assert.strictEqual(
    ups.filter((one) => one.title === title).length,
    1,
    `the cards that went up: ${JSON.stringify(ups)}`,
  );
});

Then("no modal dialog opened", async function (this: OlaiWorld) {
  const { modal, ups } = await cardsSeen(this);
  assert.strictEqual(modal, false, `a modal element stood while a card was up; the cards: ${JSON.stringify(ups)}`);
});

// ── the card, while it is up ──────────────────────────────────────────

const card = (world: OlaiWorld) => world.wholeWindow().locator(PLUGIN_CHANGE).first();

const cardUp = async (world: OlaiWorld): Promise<void> => {
  await card(world).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
};

Then("the plugin card is up, reading {string} over {string}", async function (this: OlaiWorld, title: string, line: string) {
  await cardUp(this);
  assert.strictEqual(await card(this).locator("h2").innerText(), title);
  assert.strictEqual(await card(this).locator("p").innerText(), line);
});

Then("the plugin card reads {string}", async function (this: OlaiWorld, line: string) {
  await this.waitUntil(
    async () => (await card(this).locator("p").innerText().catch(() => "")) === line,
    `the plugin card to read ${JSON.stringify(line)}`,
  );
});

Then("the plugin card goes down", async function (this: OlaiWorld) {
  await this.connectionLive("the plugin card to come down");
});

/** UNDER THE CARD, a real key: the keyboard of the browser, not an event the
 *  page's own script sent. The card must be up first, or the claim that it
 *  stopped the key is about nothing. */
When("I press {string} under the plugin card", async function (this: OlaiWorld, key: string) {
  await cardUp(this);
  await this.page.keyboard.press(key);
});

When("I type {string} under the plugin card", async function (this: OlaiWorld, words: string) {
  await cardUp(this);
  await this.page.keyboard.type(words);
});

/** A KEY GOING DOWN NOW and coming up later — under the card, if a change
 *  begins between the two. */
When("I hold down {string}", async function (this: OlaiWorld, key: string) {
  await this.page.keyboard.down(key);
});
When("I let go of {string} under the plugin card", async function (this: OlaiWorld, key: string) {
  await cardUp(this);
  await this.page.keyboard.up(key);
});

/** HOW MANY TIMES THE PLUGIN CARD CHANGED TO A LINE while it was watched. */
Then("the plugin card said {string} {int} time(s)", async function (this: OlaiWorld, line: string, times: number) {
  const { lines } = await cardsSeen(this);
  assert.strictEqual(lines.filter((one) => one === line).length, times, `the plugin card's lines: ${JSON.stringify(lines)}`);
});

// ── what the card leaves to the browser ───────────────────────────────

const KEPT = "__olaiKeysKept";

/** EVERY KEY GOING DOWN UNDER THE CARD, and whether its browser default was
 *  cancelled — read on the window after the card's own listener has run (a
 *  listener added later on the same target runs later). Planted once the card
 *  is up, so the card's listener is the earlier one. A key the browser acts
 *  on itself cannot be made to act by a scripted keyboard in this browser, so
 *  what is held here is what the page does to decide it: leave it alone. */
When("I watch which keys keep the browser's default", async function (this: OlaiWorld) {
  await cardUp(this);
  await this.page.evaluate((name) => {
    const seen: Array<{ key: string; kept: boolean }> = [];
    (window as unknown as Record<string, unknown>)[name] = seen;
    const modifiers = new Set(["Shift", "Control", "Alt", "Meta"]);
    window.addEventListener("keydown", (event) => {
      if (modifiers.has(event.key)) return;
      const chord = `${event.ctrlKey ? "Control+" : ""}${event.metaKey ? "Meta+" : ""}${event.altKey ? "Alt+" : ""}${event.key}`;
      seen.push({ key: chord, kept: !event.defaultPrevented });
    }, true);
  }, KEPT);
});

Then("the keys that kept the browser's default were {string}, and {string} did not", async function (this: OlaiWorld, kept: string, prevented: string) {
  const seen = await this.page.evaluate((name) => (window as unknown as Record<string, Array<{ key: string; kept: boolean }> | undefined>)[name] ?? null, KEPT);
  assert.ok(seen !== null, "nothing watched the keys: plant `I watch which keys keep the browser's default` first");
  const list = (text: string): ReadonlyArray<string> => text.split(",").map((one) => one.trim()).filter((one) => one !== "");
  assert.deepStrictEqual(seen.filter((one) => one.kept).map((one) => one.key), list(kept), `the keys seen: ${JSON.stringify(seen)}`);
  assert.deepStrictEqual(seen.filter((one) => !one.kept).map((one) => one.key), list(prevented), `the keys seen: ${JSON.stringify(seen)}`);
});

// ── the page's loads ──────────────────────────────────────────────────

const loads = new WeakMap<OlaiWorld, { count: number }>();

/** COUNT EVERY LOAD of the page in front from here on: a reload the browser
 *  makes is one, whatever asked for it. */
Given("I count the page's loads", function (this: OlaiWorld) {
  const counter = { count: 0 };
  loads.set(this, counter);
  this.page.on("load", () => { counter.count += 1 });
});

Then("the page loaded {int} time(s)", async function (this: OlaiWorld, times: number) {
  const counter = loads.get(this);
  assert.ok(counter !== undefined, "nothing is counting this page's loads: plant `I count the page's loads` first");
  await this.waitUntil(() => Promise.resolve(counter.count >= times), `the page to load ${times} time(s)`);
  assert.strictEqual(counter.count, times);
});

/** A PRESS WHERE THE CONTROL IS DRAWN, with the mouse, because the card is
 *  over it: a locator's own click would wait for the control to be uncovered,
 *  and a person's hand does not. */
When("I press the sidebar file {string} under the plugin card", async function (this: OlaiWorld, file: string) {
  await cardUp(this);
  const box = await this.outlineLink(file).boundingBox();
  assert.ok(box !== null, `the sidebar does not draw ${file}`);
  await this.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
});

// ── the page under it ─────────────────────────────────────────────────

When("I put the caret in the title of node {string}", async function (this: OlaiWorld, id: string) {
  const title = this.frontLane().locator(`${nodeSelector(id)} ${NODE_TITLE}`).first();
  await this.press(title);
  await this.waitUntil(
    async () => await title.evaluate((element) => element.contains(document.activeElement)),
    `the caret to be in the title of ${id}`,
  );
});

/** WHAT THE TITLE HOLDS, read where it is: the editor's value while the row
 *  is being typed in (an input, where the title span was), the span's words
 *  otherwise. */
Then("the title of node {string} still reads {string}", async function (this: OlaiWorld, id: string, words: string) {
  const row = this.frontLane().locator(nodeSelector(id)).first();
  const editor = row.locator(TITLE_EDITOR).first();
  const now = await editor.count() > 0 ? await editor.inputValue() : await row.locator(NODE_TITLE).first().innerText();
  assert.strictEqual(now.trim(), words);
});

/** AN OUTLINE LONG ENOUGH that what a page does per row is what a switch
 *  costs it, every title carrying a mark so each row draws its title through
 *  the renderer rather than as plain text. Written into the served directory
 *  before it is opened. */
Given("the outline {string} holds {int} rows, each title carrying a mark", function (this: OlaiWorld, file: string, count: number) {
  const rows = Array.from({ length: count }, (_, row) =>
    JSON.stringify({ id: `long-${row}`, ord: `a${row.toString(36).padStart(4, "0")}`, title: `row ${row} with **a mark** in it` }));
  fs.writeFileSync(path.join(this.scratch(), file), `${rows.join("\n")}\n`);
});

Then("the outline draws {int} rows", async function (this: OlaiWorld, count: number) {
  await this.waitUntil(
    async () => await this.frontLane().locator(NODE).count() === count,
    `the outline to draw ${count} rows`,
  );
});
