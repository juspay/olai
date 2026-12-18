/**
 * The palette's LEVELS: crumbs, a level's rows and sections, a value level's
 * options and submit, and where the caret is.
 *
 * Rows are named by `data-id` rather than by text — a row's text runs its
 * label, hint and place together — and crumbs, sections and the hint by their
 * own text, read as `textContent` because a section heading is drawn in
 * capitals by CSS and `innerText` would read the capitals.
 */

import * as assert from "node:assert";
import { Then, When } from "@olai/tests/harness/runner.ts";
import { saysThat } from "@olai/tests/harness/said.ts";
import {
  attr,
  PALETTE,
  PALETTE_ASK_ERROR,
  PALETTE_INPUT,
  PALETTE_ITEM,
  POLL_TIMEOUT,
} from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";
import { TESTID } from "../../src/testids.ts";

const tid = (id: string) => attr("data-testid", id);
const CRUMB = tid(TESTID.paletteCrumb);
const LEVEL = tid(TESTID.paletteLevel);
const SECTION = tid(TESTID.paletteSection);
const HINT = tid(TESTID.paletteHint);
const OPTION = tid(TESTID.paletteOption);
const SUBMIT = tid(TESTID.paletteSubmit);
const FOOTER = tid(TESTID.paletteFooter);
const STATUS = tid(TESTID.paletteLevelStatus);
const LIST = tid(TESTID.paletteList);

const list = (text: string): ReadonlyArray<string> =>
  text.trim() === "" ? [] : text.split(",").map((one) => one.trim());
const texts = async (world: OlaiWorld, of: string): Promise<ReadonlyArray<string>> =>
  (await world.wholeWindow().locator(of).allTextContents()).map((one) => one.replace(/\s+/g, " ").trim());
const ids = async (world: OlaiWorld, of: string): Promise<ReadonlyArray<string>> =>
  world.wholeWindow().locator(of).evaluateAll((all) => all.map((one) => one.getAttribute("data-id") ?? ""));

/** Wait until `read` answers `wanted`, then assert it — so a failure says
 *  what was there rather than that a poll ran out. */
const settlesTo = async <T>(world: OlaiWorld, read: () => Promise<T>, wanted: T, what: string) => {
  await world.waitUntil(
    async () => JSON.stringify(await read()) === JSON.stringify(wanted),
    `${what} to be ${JSON.stringify(wanted)}`,
  ).catch(() => undefined);
  assert.deepStrictEqual(await read(), wanted, what);
};

// ── moving between levels ──────────────────────────────────────────────

/** A POINTER press on a row that opens a level, or on any row that leaves the
 *  palette up; the caret must stay in the box. */
When("I press the palette row {string}", async function (this: OlaiWorld, id: string) {
  const row = this.wholeWindow().locator(`${PALETTE_ITEM}${attr("data-id", id)}`);
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.press(row);
});

When("I press the palette crumb {string}", async function (this: OlaiWorld, label: string) {
  const crumb = this.wholeWindow().locator(`${CRUMB}${attr("data-id", label)}`);
  await crumb.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.press(crumb);
});

/** The crumbs, by the row ids that opened them; `""` is the root. */
Then("the palette path is {string}", async function (this: OlaiWorld, path: string) {
  await this.wholeWindow().locator(PALETTE).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await settlesTo(this, () => ids(this, CRUMB), list(path), "the palette's crumbs");
});

Then("the palette crumbs read {string}", async function (this: OlaiWorld, crumbs: string) {
  await settlesTo(this, () => texts(this, CRUMB), list(crumbs).map((one) => `${one} ›`), "the crumbs' words");
});

// ── what a level lists ─────────────────────────────────────────────────

Then("the palette rows are {string}", async function (this: OlaiWorld, rows: string) {
  await settlesTo(this, () => ids(this, `${LIST} ${PALETTE_ITEM}`), list(rows), "the palette's rows");
});

Then("the palette sections are {string}", async function (this: OlaiWorld, sections: string) {
  await settlesTo(this, () => texts(this, SECTION), list(sections), "the palette's section headings");
});

Then("the palette shows no {string} section", async function (this: OlaiWorld, name: string) {
  await this.waitUntil(
    async () => await this.wholeWindow().locator(SECTION).evaluateAll(
      (all, word) => all.filter((one) => (one.textContent ?? "").replace(/\s+/g, " ").trim() === word && one.getClientRects().length > 0).length,
      name,
    ) === 0,
    `the palette to show no ${JSON.stringify(name)} section`,
  );
});

Then("the palette hint says {string}", async function (this: OlaiWorld, hint: string) {
  await settlesTo(this, () => texts(this, HINT), [hint], "the level's hint");
});

Then("the palette has no hint", async function (this: OlaiWorld) {
  await settlesTo(this, () => texts(this, HINT), [], "the level's hint");
});

Then("the palette placeholder is {string}", async function (this: OlaiWorld, placeholder: string) {
  await settlesTo(this, () => this.wholeWindow().locator(PALETTE_INPUT).getAttribute("placeholder"), placeholder, "the box's placeholder");
});

Then("the palette footer mentions {string}", async function (this: OlaiWorld, words: string) {
  await this.waitUntil(
    async () => (await texts(this, FOOTER)).some((one) => one.includes(words)),
    `the level's footer to mention ${JSON.stringify(words)}`,
  );
});

/** A level row's place — its second line. */
Then("the palette row {string} is placed {string}", async function (this: OlaiWorld, id: string, place: string) {
  const row = this.wholeWindow().locator(`${PALETTE_ITEM}${attr("data-id", id)}`);
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.ok((await row.textContent())?.includes(place), `the row ${id} names ${place}`);
});

// ── a value level ──────────────────────────────────────────────────────

Then("the palette options are {string}", async function (this: OlaiWorld, options: string) {
  await settlesTo(this, () => ids(this, OPTION), list(options), "the level's options");
});

Then("the palette option {string} is chosen", async function (this: OlaiWorld, id: string) {
  await settlesTo(
    this,
    () => this.wholeWindow().locator(OPTION).evaluateAll((all) =>
      all.filter((one) => one.getAttribute("aria-checked") === "true").map((one) => one.getAttribute("data-id"))),
    [id],
    "the chosen option",
  );
});

When("I press the palette option {string}", async function (this: OlaiWorld, id: string) {
  const option = this.wholeWindow().locator(`${OPTION}${attr("data-id", id)}`);
  await option.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.press(option);
});

When("I press the palette submit", async function (this: OlaiWorld) {
  const submit = this.wholeWindow().locator(SUBMIT);
  await submit.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.press(submit);
});

/** Its refusal, in the palette's refusal line and the alarm's mood. */
Then("the palette refuses with {string}", async function (this: OlaiWorld, sentence: string) {
  await saysThat(this, PALETTE_ASK_ERROR, sentence, "the level's refusal", "alarm", this.page);
});

Then("the palette level is busy", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(`${LEVEL}${attr("data-busy", "true")}`).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.wholeWindow().locator(`${SUBMIT}:disabled`).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  // innerText, not textContent: both words are drawn and one is hidden.
  assert.ok((await this.wholeWindow().locator(SUBMIT).innerText()).includes("Working"), "the submit says it is working");
});

Then("the palette level is not busy", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(`${LEVEL}${attr("data-busy", "false")}`).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const submit = this.wholeWindow().locator(SUBMIT);
  if ((await submit.count()) > 0) {
    assert.ok(!(await submit.innerText()).includes("Working"), "the submit no longer says it is working");
  }
});

// ── element identity: what a state change must NOT rebuild ─────────────

/** Everything a level draws that a keystroke, an arrow or a submit going out
 *  must leave in place. */
const DRAWN = [CRUMB, OPTION, SECTION, HINT, LEVEL, SUBMIT, FOOTER].join(", ");

/** Tag every element drawn now, on the element itself — a rebuilt element is
 *  a new object and does not carry the tag. */
When("I mark what the palette has drawn", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(LEVEL).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const marked = await this.wholeWindow().locator(DRAWN).evaluateAll((all) => {
    for (const one of all) (one as unknown as { olaiMark?: boolean }).olaiMark = true;
    return all.length;
  });
  assert.ok(marked > 0, "something was drawn to mark");
});

/** Every marked element is still in the document, and everything of those
 *  kinds the palette draws now is one of them. */
Then("what the palette had drawn is still drawn", async function (this: OlaiWorld) {
  const fresh = await this.wholeWindow().locator(DRAWN).evaluateAll((all) =>
    all.filter((one) => (one as unknown as { olaiMark?: boolean }).olaiMark !== true)
      .map((one) => `${one.getAttribute("data-testid")}:${one.getAttribute("data-id") ?? ""}`));
  assert.deepStrictEqual(fresh, [], "elements the palette drew again instead of keeping");
});

Then("the palette crumb {string} is the one drawn before", async function (this: OlaiWorld, id: string) {
  const crumb = this.wholeWindow().locator(`${CRUMB}${attr("data-id", id)}`);
  await crumb.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.ok(await crumb.evaluate((one) => (one as unknown as { olaiMark?: boolean }).olaiMark === true),
    `the crumb ${id} was drawn again`);
});

// ── what a person who cannot see it is told ────────────────────────────

Then("the palette announces {string}", async function (this: OlaiWorld, said: string) {
  const status = this.wholeWindow().locator(STATUS);
  assert.strictEqual(await status.getAttribute("role"), "status");
  assert.strictEqual(await status.getAttribute("aria-live"), "polite");
  await settlesTo(this, async () => (await status.textContent())?.trim() ?? "", said, "the palette's announcement");
});

Then("the palette box has the caret", async function (this: OlaiWorld) {
  await this.waitUntil(
    async () => this.page.evaluate((input) => document.activeElement === document.querySelector(input), PALETTE_INPUT),
    "the caret to be in the palette box",
  );
});

/** A value level's options are one radio group named by the level. */
Then("the palette options are a radio group named {string}", async function (this: OlaiWorld, name: string) {
  const group = this.wholeWindow().locator(`${LEVEL} [role="radiogroup"]`);
  await group.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.strictEqual(await group.getAttribute("aria-label"), name);
  const roles = await this.wholeWindow().locator(OPTION).evaluateAll((all) => all.map((one) => one.getAttribute("role")));
  assert.ok(roles.length > 0 && roles.every((role) => role === "radio"), `every option is a radio: ${roles.join(",")}`);
});

// ── a typed step's second way ───────────────────────────────────────────

const SECOND = tid(TESTID.paletteSubmitSecond);

Then("the palette offers no second way", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(SUBMIT).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.strictEqual(await this.wholeWindow().locator(SECOND).count(), 0, "a step that declares no second way drew a second button");
});

/** A SCREEN WITH NO SUCH KEY SHOWS NONE: the second way's button is there, its
 *  words are there, and the `⌘↵` / `Ctrl+↵` in front of them is not drawn. */
Then("the palette's second way names no key", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(SECOND).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.strictEqual(await this.wholeWindow().locator(`${SECOND} ${tid(TESTID.paletteSubmitSecondKey)}`).count(), 1, "the key is in the button's markup");
  assert.strictEqual(await this.wholeWindow().locator(`${SECOND} ${tid(TESTID.paletteSubmitSecondKey)}`).isVisible(), false, "the second way names a key this screen does not have");
});

Then("the palette's active row is a row, not a heading", async function (this: OlaiWorld) {
  await this.waitUntil(async () => {
    const active = await this.wholeWindow().locator(`${PALETTE_ITEM}${attr("data-active", "true")}`).count();
    const heading = await this.wholeWindow().locator(`${SECTION}${attr("data-active", "true")}`).count();
    return active === 1 && heading === 0;
  }, "the palette's lit row to be a row and never a heading");
});

Then("the palette's active row is {string}", async function (this: OlaiWorld, label: string) {
  const rows = this.wholeWindow().locator(`${PALETTE_ITEM}${attr("data-active", "true")}`)
  await this.waitUntil(
    async () => (await rows.count()) === 1 &&
      (await rows.first().innerText()).replace(/\s+/g, " ").includes(label),
    `the palette's active row to read ${JSON.stringify(label)}, and it reads ${
      JSON.stringify(await rows.evaluateAll((all) => all.map((row) => (row as HTMLElement).innerText)))
    }`,
  )
})

Then("the palette draws {string} under {string}", async function (this: OlaiWorld, label: string, sections: string) {
  const groups = await this.wholeWindow().locator(`${LIST} > li`).evaluateAll((rows, { want, sectionSelector, itemSelector }) => {
    let section: string | null = null
    const found: Array<string | null> = []
    for (const row of rows) {
      const heading = row.querySelector(sectionSelector)
      if (heading !== null) section = heading.textContent?.trim() ?? null
      const item = row.querySelector(itemSelector)
      const label = item?.querySelector("span span")?.textContent?.trim() ?? (item as HTMLElement | null)?.innerText?.split("\n")[0]?.trim()
      if (label === want) found.push(section)
    }
    return found
  }, { want: label, sectionSelector: SECTION, itemSelector: PALETTE_ITEM })
  assert.deepStrictEqual(groups, list(sections), `the section holding ${JSON.stringify(label)}`)
})
