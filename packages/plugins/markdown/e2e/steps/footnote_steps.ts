/**
 * Footnotes in a document: a marker and its way back are links between two
 * places of the same text, so a press moves the reader and nothing else — not
 * the address, not the history, not a second pane.
 *
 * "In view" is asked of the element the reader would SEE there: inside the
 * viewport, and the thing `elementFromPoint` finds at its centre, so a note
 * scrolled under a sticky bar does not count as reached.
 */

import * as assert from "node:assert";
import { Given, Then, When } from "@olai/tests/harness/runner.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";
import type { Locator } from "@olai/tests/harness/playwright.ts";

/** Far enough below the markers that the notes start off-screen. */
const FILLER = "A paragraph between the markers and their notes, long enough to push them apart.\n\n".repeat(60);

/** A document with two notes, one cited twice, below the fold, and the
 *  authored headings `Footnoted` and `Beds` — none of them called Footnotes. */
const FOOTNOTED = `# Footnoted\n\nBrass[^b] and oak[^o], brass again[^b].\n\n${FILLER}## Beds\n\n${FILLER}[^b]: Brass note.\n[^o]: Oak note.\n`;

/** Where the page stood when the last press was made. */
const before = new WeakMap<OlaiWorld, { readonly url: string; readonly history: number }>();

/** A footnote's marker on the page by its number — the same reach the
 *  link-preview steps give it, so one scenario's two steps name one marker. */
const marker = (world: OlaiWorld, number: string): Locator =>
  world.frontLane().locator("a[data-footnote-ref]").filter({ hasText: new RegExp(`^${number}$`) }).first();

const note = (world: OlaiWorld, words: string): Locator =>
  world.documentBody().locator("section[data-footnotes] li").filter({ hasText: words }).first();

const press = async (world: OlaiWorld, target: Locator, modifiers: Array<"Alt"> = []): Promise<void> => {
  await target.waitFor({ state: "visible" });
  before.set(world, { url: world.page.url(), history: await world.page.evaluate(() => history.length) });
  await target.click({ modifiers });
  await world.waitForFrame();
};

const inView = async (world: OlaiWorld, target: Locator, what: string): Promise<void> => {
  await world.waitUntil(
    () => target.evaluate((element) => {
      const box = element.getBoundingClientRect();
      // A pixel of slack: `scrollIntoView` lands an edge on a fraction.
      if (box.height === 0 || box.top < -1 || box.bottom > innerHeight + 1) return false;
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return hit !== null && element.contains(hit);
    }),
    `${what} to be in view and on top`,
  );
};

Given("a document with footnotes is served as {string}", function (this: OlaiWorld, file: string) {
  this.writeServed(file, FOOTNOTED);
});

When("I press the footnote marker {string}", async function (this: OlaiWorld, number: string) {
  await press(this, marker(this, number));
});

When("I press the footnote marker {string} with Alt", async function (this: OlaiWorld, number: string) {
  await press(this, marker(this, number), ["Alt"]);
});

When("I press the way back from the footnote {string}", async function (this: OlaiWorld, words: string) {
  await press(this, note(this, words).locator("a[data-footnote-backref]").first());
});

Then("the footnote {string} is in view", async function (this: OlaiWorld, words: string) {
  await inView(this, note(this, words), `the footnote "${words}"`);
});

Then("the footnote marker {string} is in view", async function (this: OlaiWorld, number: string) {
  await inView(this, marker(this, number), `the footnote marker ${number}`);
});

Then("the press left the address and the history alone", async function (this: OlaiWorld) {
  const was = before.get(this);
  assert.ok(was !== undefined, "no press was made");
  assert.strictEqual(this.page.url(), was.url);
  assert.strictEqual(await this.page.evaluate(() => history.length), was.history);
});
