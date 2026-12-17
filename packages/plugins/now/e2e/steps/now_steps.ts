/**
 * THE NOW PAGE'S OWN STEPS — the page, the lines its widgets place, and its
 * door in the sidebar. A line is found by the widget kit's own classes and
 * its label; its tone is asked as a `data-` fact (`data-item-tone`).
 */
import * as assert from "node:assert";
import { readFileSync } from "node:fs";
import { Given, Then, When } from "@olai/tests/harness/runner.ts";
import { isoDayOf, selector } from "@olai/web/testlib";

import { attr, HYDRATION_TIMEOUT, NOTHING, NOW_LINK, oneLine, PALETTE_ITEM, PANE, POLL_TIMEOUT } from "@olai/tests/harness/world.ts";
import { PLUGIN_TESTID } from "@olai/tests/harness/testids.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

import { NOW_AGENT_LINE, NOW_AGENT_PICK, NOW_NEED, NOW_NEEDS, NOW_PAGE, NOW_PART, NOW_REFRESH, NOW_UPDATE, NOW_STANDING } from "../selectors.ts";
import { pageWidgets } from "./now_compose_steps.ts";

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

Then("the header's first room is Now", async function (this: OlaiWorld) {
  const word = this.wholeWindow().locator(NOW_LINK).first();
  await word.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.strictEqual(oneLine(await word.innerText()).replace(/\s+\d+$/, "").trim(), "Now");
  const nav = this.wholeWindow().locator(selector(PLUGIN_TESTID.rooms)).first();
  const first = await nav.locator("a").first().getAttribute("data-room");
  assert.strictEqual(first, "now", "Now to be the first room in the header");
});

Then("the header has no Now room", async function (this: OlaiWorld) {
  await this.waitUntil(async () => (await this.wholeWindow().locator(NOW_LINK).count()) === 0, "the Now room entry to be gone");
});

Then("the palette's {string} row hints {string}", async function (this: OlaiWorld, label: string, hint: string) {
  const row = this.wholeWindow().locator(PALETTE_ITEM).filter({ hasText: label }).first();
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => oneLine(await row.innerText()).includes(hint), `the ${JSON.stringify(label)} row to hint ${JSON.stringify(hint)}`);
});

/** A row given TODAY'S date on disk, as another writer would leave it: the
 *  day is the browser's own (`isoDayOf`), so the row is due on the day the page
 *  is drawn for. */
Given("the row {string} is due today in {string}", function (this: OlaiWorld, id: string, file: string) {
  const today = isoDayOf(new Date());
  const lines = this.servedNodes(file).map((node) => JSON.stringify(node.id === id ? { ...node, date: today } : node));
  this.writeServed(file, lines.join("\n"));
});

/** A row marked done on disk, today, as another writer would leave it: done
 *  outside olai. A done row carries `done` in place of `todo`. */
When("the row {string} is marked done in {string}", function (this: OlaiWorld, id: string, file: string) {
  const today = isoDayOf(new Date());
  const lines = this.servedNodes(file).map((node) => {
    if (node.id !== id) return JSON.stringify(node);
    const { todo: _todo, ...rest } = node as typeof node & { readonly todo?: unknown };
    return JSON.stringify({ ...rest, done: today });
  });
  this.writeServed(file, lines.join("\n"));
});

/** A NEEDS-YOU LINE, by its label: the line a focus or list widget places. */
const lineOn = (world: OlaiWorld, label: string) =>
  world.wholeWindow().locator(`${NOW_PAGE} ${NOW_NEEDS} ${NOW_NEED}`).filter({
    has: world.wholeWindow().locator(`.now-need-label:text-is(${JSON.stringify(label)})`),
  }).first();

Then("the line {string} on Now is marked {string}", async function (this: OlaiWorld, label: string, tone: string) {
  const line = lineOn(this, label);
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.strictEqual(await line.getAttribute("data-item-tone"), tone);
});

Then("the line {string} on Now says {string}", async function (this: OlaiWorld, label: string, detail: string) {
  const line = lineOn(this, label);
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(
    async () => oneLine(await line.innerText()).includes(detail),
    `the line ${JSON.stringify(label)} to say ${JSON.stringify(detail)}`,
  );
});

Then("the line {string} on Now comes from {string}", async function (this: OlaiWorld, label: string, source: string) {
  const line = lineOn(this, label);
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => oneLine(await line.locator(".now-need-source").innerText()) === source,
    `the line ${JSON.stringify(label)} to come from ${JSON.stringify(source)}`);
});

Then("the line {string} on Now links to {string}", async function (this: OlaiWorld, label: string, href: string) {
  const line = lineOn(this, label);
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => await line.locator("a").getAttribute("href") === href,
    `the line ${JSON.stringify(label)} to link to ${href}`);
});

Then("no line on Now says {string}", async function (this: OlaiWorld, detail: string) {
  await this.wholeWindow().locator(NOW_PAGE).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(
    async () => !(await this.wholeWindow().locator(`${NOW_PAGE} [data-widget] .wk-detail`).allInnerTexts()).map(oneLine).includes(detail)
      && !oneLine(await this.wholeWindow().locator(`${NOW_PAGE} ${NOW_NEEDS}`).innerText()).includes(detail),
    `no line on Now to say ${JSON.stringify(detail)}`,
  );
});

/** WORDS THE PAGE NEVER DRAWS anywhere — a line's body, which is for the
 *  updating agent alone. Asked once the lines it would sit beside are drawn. */
Then("the Now page does not say {string}", async function (this: OlaiWorld, said: string) {
  const page = this.wholeWindow().locator(NOW_PAGE);
  await page.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const words = oneLine(await page.innerText());
  assert.ok(!words.includes(said), `the Now page says ${JSON.stringify(said)}: ${JSON.stringify(words)}`);
});

When("I click the line {string} on Now", async function (this: OlaiWorld, label: string) {
  const line = lineOn(this, label);
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.press(line.locator("a").first());
});

/** THE SCRIPTED AGENT'S ANSWER for the next update: a recorded list of widget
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
 *  there is no update to refresh, no interval to open and no chat to go to. */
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
/** A press on Now's line, by its words, that cannot be pressed now. */
Then("Now's press {string} is off", async function (this: OlaiWorld, said: string) {
  const press = this.wholeWindow().locator(`${NOW_PAGE} ${NOW_AGENT_LINE}`).getByRole("button", { name: said, exact: true });
  await this.waitUntil(async () => (await press.count()) === 1 && await press.isDisabled(), `Now's press ${JSON.stringify(said)} to be off`);
});

When("I pick {string} to update Now", async function (this: OlaiWorld, agent: string) {
  const window = this.wholeWindow();
  await window.locator(`${NOW_PAGE} ${NOW_AGENT_PICK}`).selectOption({ label: agent }, { timeout: POLL_TIMEOUT });
  await window.locator(`${NOW_PAGE} ${NOW_UPDATE}`).click({ timeout: POLL_TIMEOUT });
});

When("I refresh Now", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(`${NOW_PAGE} ${NOW_REFRESH}`).click({ timeout: POLL_TIMEOUT });
});

Then("Now's standing says {string}", async function (this: OlaiWorld, said: string) {
  const standing = this.wholeWindow().locator(`${NOW_PAGE} ${NOW_STANDING}`);
  await this.waitUntil(async () => oneLine(await standing.innerText()).includes(said), `Now's standing to say ${said}`);
});

Then("Now shows the widgets {string}", async function (this: OlaiWorld, kinds: string) {
  const want = kinds.split(",").map((one) => one.trim());
  let seen: Array<string> = [];
  await this.waitUntil(async () => {
    const { cells, needs } = await pageWidgets(this);
    const ats = new Set([...cells.map((one) => one.at), ...needs.map((one) => one.at)]);
    if (ats.size !== want.length) return false;
    const byAt = new Map(cells.map((one) => [one.at, one.kind] as const));
    const needsAt = new Set(needs.map((one) => one.at));
    seen = [];
    for (let at = 0; at < want.length; at += 1) {
      const kind = want[at]!;
      if (kind === "focus" || kind === "list") {
        if (!needsAt.has(at)) return false;
        seen.push(kind);
      } else {
        const got = byAt.get(at);
        if (got !== kind) return false;
        seen.push(got);
      }
    }
    return JSON.stringify(seen) === JSON.stringify(want);
  }, `Now to show the widgets ${kinds}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; it shows ${JSON.stringify(seen)}`);
  });
});

Then("Now's {string} widget says {string}", async function (this: OlaiWorld, kind: string, said: string) {
  const where = kind === "focus" || kind === "list"
    ? `${NOW_PAGE} ${NOW_NEEDS}`
    : `${NOW_PAGE} ${attr("data-widget", kind)}`;
  const widget = this.wholeWindow().locator(where).first();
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
