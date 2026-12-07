/**
 * THE NOW PAGE'S OWN STEPS — the page, its plain lists, its lines, and its
 * door in the sidebar. What a line is is asked as a `data-` fact
 * (`data-line-id`, `data-tone`, `data-plugin`), never as the classes that
 * paint it.
 */
import * as assert from "node:assert";
import { Then } from "@olai/tests/harness/runner.ts";

import { attr, HYDRATION_TIMEOUT, NOTHING, oneLine, PALETTE_ITEM, PANE, POLL_TIMEOUT, SIDEBAR_BODY } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

import { NOW_LINE, NOW_LINK, NOW_PAGE, NOW_REST, NOW_SOURCE } from "../selectors.ts";

const sourceOf = (plugin: string): string => `${NOW_PAGE} ${NOW_SOURCE}${attr("data-plugin", plugin)}`;

Then("the Now page is drawn", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(NOW_PAGE).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
});

Then("the Now page is not drawn", async function (this: OlaiWorld) {
  await this.waitUntil(async () => (await this.wholeWindow().locator(NOW_PAGE).count()) === 0, "the Now page to be gone");
});

/** The front page drawn in one pane: the pane navigation hosts it in, holding
 *  the page. */
Then("the focused pane draws the Now page", async function (this: OlaiWorld) {
  await this.frontLane().locator(`${PANE}[data-pane-focused="true"] ${NOW_PAGE}`).first()
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

Then("pane {int} draws the Now page", async function (this: OlaiWorld, index: number) {
  await this.frontLane().locator(`${PANE}${attr("data-pane", String(index))} ${NOW_PAGE}`).first()
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

Then("Now says {string}", async function (this: OlaiWorld, said: string) {
  const nothing = this.wholeWindow().locator(`${NOW_PAGE} ${NOTHING}`);
  await nothing.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.strictEqual(oneLine(await nothing.innerText()), said);
});

Then("Now lists no source", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(NOW_PAGE).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(async () => (await this.wholeWindow().locator(`${NOW_PAGE} ${NOW_SOURCE}`).count()) === 0, "Now to list no source");
});

Then("the sidebar's first entry is Now", async function (this: OlaiWorld) {
  const link = this.wholeWindow().locator(`${SIDEBAR_BODY} ${NOW_LINK}`);
  await link.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.strictEqual(oneLine(await link.innerText()), "Now");
  const first = await this.wholeWindow().locator(`${SIDEBAR_BODY} a`).first().getAttribute("data-testid");
  assert.strictEqual(first, "now-link", "Now to be the first link in the sidebar");
});

Then("the sidebar has no Now entry", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(SIDEBAR_BODY).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => (await this.wholeWindow().locator(NOW_LINK).count()) === 0, "the sidebar's Now entry to be gone");
});

Then("the palette's {string} row hints {string}", async function (this: OlaiWorld, label: string, hint: string) {
  const row = this.wholeWindow().locator(PALETTE_ITEM).filter({ hasText: label }).first();
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => oneLine(await row.innerText()).includes(hint), `the ${JSON.stringify(label)} row to hint ${JSON.stringify(hint)}`);
});

/** A source's heading and its lines, in order, as `label` words. */
Then("Now lists {string} under {string}", async function (this: OlaiWorld, labels: string, said: string) {
  const wanted = labels.split(",").map((one) => one.trim());
  await this.waitUntil(async () => {
    const section = this.wholeWindow().locator(NOW_SOURCE).filter({ has: this.wholeWindow().locator(`h2:text-is(${JSON.stringify(said)})`) });
    if ((await section.count()) !== 1) return false;
    const lines = (await section.locator(`${NOW_LINE} > span:nth-child(2)`).allInnerTexts()).map(oneLine);
    return JSON.stringify(lines) === JSON.stringify(wanted);
  }, `Now to list ${JSON.stringify(wanted)} under ${JSON.stringify(said)}`);
});

Then("Now has no heading {string}", async function (this: OlaiWorld, said: string) {
  await this.wholeWindow().locator(NOW_PAGE).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(
    async () => (await this.wholeWindow().locator(`${NOW_SOURCE} h2:text-is(${JSON.stringify(said)})`).count()) === 0,
    `Now to have no heading ${JSON.stringify(said)}`,
  );
});

Then("the {string} list on Now ends with {string}", async function (this: OlaiWorld, plugin: string, last: string) {
  const rest = this.wholeWindow().locator(`${sourceOf(plugin)} ${NOW_REST}`);
  await rest.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.strictEqual(oneLine(await rest.innerText()), last);
});
