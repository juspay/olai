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

const wentUp = async (world: OlaiWorld, title: string, times: number): Promise<void> => {
  const { ups } = await cardsSeen(world);
  assert.strictEqual(
    ups.filter((one) => one.title === title).length,
    times,
    `the cards that went up: ${JSON.stringify(ups)}`,
  );
};
Then("the {string} card went up once", async function (this: OlaiWorld, title: string) {
  await wentUp(this, title, 1);
});
Then("the {string} card went up {int} times", async function (this: OlaiWorld, title: string, times: number) {
  await wentUp(this, title, times);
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
