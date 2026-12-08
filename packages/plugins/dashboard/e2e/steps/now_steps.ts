/**
 * THE NOW PAGE'S OWN STEPS — the page, its plain lists, its lines, and its
 * door in the sidebar. What a line is is asked as a `data-` fact
 * (`data-line-id`, `data-mark`, `data-plugin`), never as the classes that
 * paint it.
 */
import * as assert from "node:assert";
import { readFileSync } from "node:fs";
import { Given, Then, When } from "@olai/tests/harness/runner.ts";
import { isoDayOf, selector } from "@olai/web/testlib";

import { attr, HYDRATION_TIMEOUT, NOTHING, oneLine, PALETTE_ITEM, PANE, POLL_TIMEOUT, SIDEBAR_BODY } from "@olai/tests/harness/world.ts";
import { PLUGIN_TESTID } from "@olai/tests/harness/testids.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

import { NOW_AGENT_LINE, NOW_AGENT_PICK, NOW_LINE, NOW_LINE_DETAIL, NOW_LINK, NOW_PAGE, NOW_PART, NOW_REFRESH, NOW_REST, NOW_SORT, NOW_SOURCE, NOW_STANDING, NOW_WORD } from "../selectors.ts";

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
  const word = this.wholeWindow().locator(`${SIDEBAR_BODY} ${NOW_LINK} ${NOW_WORD}`);
  await word.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.strictEqual(oneLine(await word.innerText()), "Now");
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

/** A row given TODAY'S date on disk, as another writer would leave it: the
 *  day is the browser's own (`isoDayOf`), so the row is due on the day the page
 *  is drawn for. */
Given("the row {string} is due today in {string}", function (this: OlaiWorld, id: string, file: string) {
  const today = isoDayOf(new Date());
  const lines = this.servedNodes(file).map((node) => JSON.stringify(node.id === id ? { ...node, date: today } : node));
  this.writeServed(file, lines.join("\n"));
});

const lineOn = (world: OlaiWorld, label: string) =>
  world.wholeWindow().locator(`${NOW_PAGE} ${NOW_LINE}`).filter({
    has: world.wholeWindow().locator(`span:nth-child(2):text-is(${JSON.stringify(label)})`),
  }).first();

Then("the line {string} on Now is marked {string}", async function (this: OlaiWorld, label: string, tone: string) {
  const line = lineOn(this, label);
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.strictEqual(await line.getAttribute("data-mark"), tone);
});

Then("the line {string} on Now says {string}", async function (this: OlaiWorld, label: string, detail: string) {
  const line = lineOn(this, label);
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(
    async () => oneLine(await line.locator(NOW_LINE_DETAIL).innerText()) === detail,
    `the line ${JSON.stringify(label)} to say ${JSON.stringify(detail)}`,
  );
});

Then("the line {string} on Now links to {string}", async function (this: OlaiWorld, label: string, href: string) {
  const line = lineOn(this, label);
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.strictEqual(await line.getAttribute("href"), href);
});

/** THE PLAIN LISTS ARE CARDS, and a card as wide as the pane fits beside
 *  another: read off where the first two are. */
const listsOn = async (world: OlaiWorld) => {
  const lists = world.wholeWindow().locator(`${NOW_PAGE} ${NOW_SOURCE}`);
  await lists.nth(1).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const one = await lists.nth(0).boundingBox();
  const two = await lists.nth(1).boundingBox();
  assert.ok(one && two, "two plain lists to be drawn");
  return { one, two };
};
Then("Now's lists stand side by side", async function (this: OlaiWorld) {
  const { one, two } = await listsOn(this);
  assert.strictEqual(Math.round(one.y), Math.round(two.y), "the two lists to start on one line");
  assert.ok(two.x > one.x + one.width - 1, "the second list to stand right of the first");
});
Then("Now's lists stand one above the other", async function (this: OlaiWorld) {
  const { one, two } = await listsOn(this);
  assert.ok(two.y >= one.y + one.height - 1, "the second list to start under the first");
  assert.strictEqual(Math.round(one.x), Math.round(two.x), "the two lists to share a left edge");
});

Then("no line on Now says {string}", async function (this: OlaiWorld, detail: string) {
  await this.wholeWindow().locator(NOW_PAGE).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(
    async () => !(await this.wholeWindow().locator(`${NOW_PAGE} ${NOW_LINE_DETAIL}`).allInnerTexts()).map(oneLine).includes(detail),
    `no line on Now to say ${JSON.stringify(detail)}`,
  );
});

/** WORDS THE PAGE NEVER DRAWS anywhere — a line's body, which is for the
 *  sorting agent alone. Asked once the lines it would sit beside are drawn. */
Then("the Now page does not say {string}", async function (this: OlaiWorld, said: string) {
  const page = this.wholeWindow().locator(NOW_PAGE);
  await page.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const words = oneLine(await page.innerText());
  assert.ok(!words.includes(said), `the Now page says ${JSON.stringify(said)}: ${JSON.stringify(words)}`);
});

When("I click the line {string} on Now", async function (this: OlaiWorld, label: string) {
  const line = lineOn(this, label);
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.press(line);
});

/** THE SCRIPTED AGENT'S ANSWER for the next sort: a recorded list of widget
 *  calls naming items by label (`../recorded/`), put where the stand-in reads
 *  it (`packages/tests/agent/scripted-acp.ts`). */
Given("the agent answers Now with {string}", function (this: OlaiWorld, recording: string) {
  const answer = readFileSync(new URL(`../recorded/${recording}.json`, import.meta.url), "utf8");
  this.writeServed(".olai-now-answer.json", answer);
});

Then("the Now agent line reads {string}", async function (this: OlaiWorld, state: string) {
  const line = this.wholeWindow().locator(`${NOW_PAGE} ${NOW_AGENT_LINE}`);
  await this.waitUntil(async () => (await line.getAttribute("data-state")) === state, `the agent line to read ${state}`);
});

/** WHAT THE AGENT'S LINE OFFERS — its presses and its links, by the words on
 *  them. Which ones there are is the whole of some states: with chat off
 *  there is no sort to refresh, no interval to open and no chat to go to. */
const offersOn = (world: OlaiWorld) => world.wholeWindow().locator(`${NOW_PAGE} ${NOW_AGENT_LINE}`).locator("a, button");
Then("Now's line offers {string}", async function (this: OlaiWorld, said: string) {
  await this.waitUntil(async () => (await offersOn(this).allInnerTexts()).map(oneLine).includes(said), `Now's line to offer ${JSON.stringify(said)}`);
});
Then("Now's line does not offer {string}", async function (this: OlaiWorld, said: string) {
  await this.wholeWindow().locator(`${NOW_PAGE} ${NOW_AGENT_LINE}`).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => !(await offersOn(this).allInnerTexts()).map(oneLine).includes(said), `Now's line not to offer ${JSON.stringify(said)}`);
});
Then("Now's line does not say {string}", async function (this: OlaiWorld, said: string) {
  const line = this.wholeWindow().locator(`${NOW_PAGE} ${NOW_AGENT_LINE}`);
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => !oneLine(await line.innerText()).includes(said), `Now's line not to say ${JSON.stringify(said)}`);
});

When("I pick {string} to sort Now", async function (this: OlaiWorld, agent: string) {
  const window = this.wholeWindow();
  await window.locator(`${NOW_PAGE} ${NOW_AGENT_PICK}`).selectOption({ label: agent }, { timeout: POLL_TIMEOUT });
  await window.locator(`${NOW_PAGE} ${NOW_SORT}`).click({ timeout: POLL_TIMEOUT });
});

When("I refresh Now", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(`${NOW_PAGE} ${NOW_REFRESH}`).click({ timeout: POLL_TIMEOUT });
});

Then("Now's standing says {string}", async function (this: OlaiWorld, said: string) {
  const standing = this.wholeWindow().locator(`${NOW_PAGE} ${NOW_STANDING}`);
  await this.waitUntil(async () => oneLine(await standing.innerText()).includes(said), `Now's standing to say ${said}`);
});

Then("Now shows the widgets {string}", async function (this: OlaiWorld, kinds: string) {
  const widgets = this.wholeWindow().locator(`${NOW_PAGE} [data-widget]`);
  const want = kinds.split(",").map((one) => one.trim());
  await this.waitUntil(async () => JSON.stringify(await widgets.evaluateAll((all) => all.map((one) => one.getAttribute("data-widget")))) === JSON.stringify(want),
    `Now to show the widgets ${kinds}`);
});

Then("Now's {string} widget says {string}", async function (this: OlaiWorld, kind: string, said: string) {
  const widget = this.wholeWindow().locator(`${NOW_PAGE} ${attr("data-widget", kind)}`).first();
  await this.waitUntil(async () => oneLine(await widget.innerText()).includes(said), `the ${kind} widget to say ${said}`);
});

/** The way into the Now chat is chat's own, at the end of the line
 *  (`packages/plugins/chat/src/browser/agents/NowSeat.tsx`). */
When("I open the Now chat", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(`${NOW_PAGE} ${NOW_AGENT_LINE} ${selector(PLUGIN_TESTID.chatNowOpen)}`).click({ timeout: POLL_TIMEOUT });
});

/** A SOURCE'S WHOLE LIST DRAWN BY ITS OWNER (`now.part`), by the source's key. */
const partOn = (world: OlaiWorld, key: string) => world.wholeWindow().locator(`${NOW_PAGE} ${NOW_PART}${attr("data-key", key)}`);
Then("Now has the part {string}", async function (this: OlaiWorld, key: string) {
  await partOn(this, key).first().waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});
Then("Now has no part {string}", async function (this: OlaiWorld, key: string) {
  await this.wholeWindow().locator(NOW_PAGE).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(async () => (await partOn(this, key).count()) === 0, `Now to have no part ${key}`);
});
