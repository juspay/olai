/**
 * Obsidian's marks on a page: what a document, a row's title and a row's note
 * DRAW of them — a highlight is a `<mark>` the reader sees, and a comment's
 * words are nowhere a reader can see them.
 *
 * Each step reads the drawn element's own text (`innerText`, which is what a
 * reader reads) rather than the HTML, so a word hidden by CSS would still be
 * found and a word that is really gone is the only way to pass.
 */
import * as assert from "node:assert";
import { Then, When } from "@olai/tests/harness/runner.ts";
import type { Locator } from "@olai/tests/harness/playwright.ts";
import { attr, DESC, HYDRATION_TIMEOUT, oneLine, type OlaiWorld } from "@olai/tests/harness/world.ts";
import { TESTID } from "../../src/testids.ts";
import { TESTID as MARKDOWN_TESTID } from "@olai/markdown-ui/testids.ts";
import { TESTID as UI_TESTID } from "@olai/ui-primitives/testids.ts";

/** A highlight the author wrote — a `mark` that is not a search's hit. */
const HIGHLIGHT = "mark:not(.olai-hit)";

/** The drawn element a step is about, waited for. */
const drawn = async (locator: Locator): Promise<Locator> => {
  await locator.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  return locator;
};

const surfaces = {
  document: (world: OlaiWorld): Locator => world.documentBody(),
  title: (world: OlaiWorld, id: string): Locator => world.nodeTitle(id),
  note: (world: OlaiWorld, id: string): Locator => world.node(id).locator(DESC).first(),
  row: (world: OlaiWorld, id: string): Locator => world.node(id).first(),
} as const;

/** The words are drawn as a highlight in `where`, with a wash behind them. */
const highlights = async (world: OlaiWorld, where: Locator, words: string, what: string): Promise<void> => {
  const mark = (await drawn(where)).locator(HIGHLIGHT).filter({ hasText: words }).first();
  await world.waitUntil(async () => (await mark.count()) === 1, `${what} to highlight ${JSON.stringify(words)}`);
  assert.strictEqual(oneLine(await mark.innerText()), words, `${what} highlights other words`);
  const wash = await mark.evaluate((element) => getComputedStyle(element).backgroundColor);
  assert.ok(!/^rgba\(\s*0,\s*0,\s*0,\s*0\s*\)$|^transparent$/.test(wash), `the highlight in ${what} has no colour behind it`);
};

/** The words are nowhere in what `where` draws — once it draws `shown`, so
 *  the absence is asked of the finished drawing and not of a page that has
 *  not drawn yet. */
const hides = async (world: OlaiWorld, where: Locator, words: string, shown: string, what: string): Promise<void> => {
  const element = await drawn(where);
  await world.waitUntil(async () => oneLine(await element.innerText()).includes(shown), `${what} to draw ${JSON.stringify(shown)}`);
  const said = oneLine(await element.innerText());
  assert.ok(!said.includes(words), `${what} draws ${JSON.stringify(words)}: ${said}`);
};

Then("the document highlights {string}", async function (this: OlaiWorld, words: string) {
  await highlights(this, surfaces.document(this), words, "the document");
});

Then(
  "the document hides {string} and draws {string}",
  async function (this: OlaiWorld, words: string, shown: string) {
    await hides(this, surfaces.document(this), words, shown, "the document");
  },
);

/** The text in `where` was formatted: drawn, and not refused. */
const formatted = async (world: OlaiWorld, where: Locator, what: string): Promise<void> => {
  const drawnHere = await drawn(where);
  await world.waitUntil(async () => (await drawnHere.getAttribute("data-markdown")) !== "waiting", `${what} to be formatted`);
  assert.strictEqual(await drawnHere.locator(attr("data-testid", MARKDOWN_TESTID.refusedText)).count(), 0, `${what} was not formatted`);
};

Then("the document is formatted", async function (this: OlaiWorld) {
  await formatted(this, surfaces.document(this), "the document");
});

Then("the note of {string} is formatted", async function (this: OlaiWorld, id: string) {
  await formatted(this, surfaces.note(this, id), "the note");
});

Then("the document draws {string} as an item of a list", async function (this: OlaiWorld, words: string) {
  await drawn(surfaces.document(this).locator("li").filter({ hasText: words }).first());
});

Then("the document link {string} has the address {string}", async function (this: OlaiWorld, words: string, address: string) {
  const link = await drawn(surfaces.document(this).locator("a").filter({ hasText: words }).first());
  await this.waitUntil(async () => (await link.getAttribute("href")) === address, `the link ${JSON.stringify(words)} to go to ${address}`);
});

Then("the task {string} is drawn after its box with one space", async function (this: OlaiWorld, words: string) {
  const item = await drawn(surfaces.document(this).locator("li").filter({ hasText: words }).first());
  await drawn(item.locator("input[type=checkbox]"));
  assert.strictEqual(await item.evaluate((li) => li.textContent?.replace(/\s+$/, "")), ` ${words}`, `the task ${JSON.stringify(words)} as drawn`);
});

Then("the title of {string} highlights {string}", async function (this: OlaiWorld, id: string, words: string) {
  await highlights(this, surfaces.title(this, id), words, `the title of "${id}"`);
});

Then("the note of {string} highlights {string}", async function (this: OlaiWorld, id: string, words: string) {
  await highlights(this, surfaces.note(this, id), words, `the note of "${id}"`);
});

Then(
  "the row {string} hides {string} and draws {string}",
  async function (this: OlaiWorld, id: string, words: string, shown: string) {
    await hides(this, surfaces.row(this, id), words, shown, `the row "${id}"`);
  },
);

// ── callouts ───────────────────────────────────────────────────────────

const exactly = (words: string): RegExp => new RegExp(`^\\s*${words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`);

/** The title line of the callout on the front page titled `title`. */
const calloutTitle = async (world: OlaiWorld, title: string): Promise<Locator> =>
  drawn(world.frontLane().locator(".olai-callout-title").filter({ hasText: exactly(title) }).first());

/** The callout itself: the box its title line sits in. */
const callout = async (world: OlaiWorld, title: string): Promise<Locator> => (await calloutTitle(world, title)).locator("xpath=..");

Then(
  "the callout {string} shows {string}",
  async function (this: OlaiWorld, title: string, words: string) {
    const body = (await callout(this, title)).locator(":scope > .olai-callout-body");
    await this.waitUntil(
      async () => await body.isVisible() && oneLine(await body.innerText()).includes(words),
      `the callout ${JSON.stringify(title)} to show ${JSON.stringify(words)}`,
    );
  },
);

Then("the callout {string} hides its body", async function (this: OlaiWorld, title: string) {
  const body = (await callout(this, title)).locator(":scope > .olai-callout-body");
  await this.waitUntil(async () => !(await body.isVisible()), `the callout ${JSON.stringify(title)} to hide its body`);
});

Then("the callout {string} has no body", async function (this: OlaiWorld, title: string) {
  assert.strictEqual(await (await callout(this, title)).locator(":scope > .olai-callout-body").count(), 0);
});

Then("the callout {string} looks like a {string}", async function (this: OlaiWorld, title: string, family: string) {
  const box = await callout(this, title);
  assert.strictEqual(await box.getAttribute("data-callout"), family);
  // Its edge is drawn in its type's colour, and its title line in the same.
  const [edge, ink] = await box.evaluate((element) => [
    getComputedStyle(element).borderLeftColor,
    getComputedStyle(element.firstElementChild as Element).color,
  ]);
  assert.strictEqual(edge, ink, `the callout ${JSON.stringify(title)}'s edge and title are different colours`);
});

Then("the callout {string} is inside the callout {string}", async function (this: OlaiWorld, inner: string, outer: string) {
  const box = await callout(this, outer);
  assert.strictEqual(await box.locator(".olai-callout .olai-callout-title").filter({ hasText: exactly(inner) }).count(), 1);
});

When("I click the callout {string}", async function (this: OlaiWorld, title: string) {
  await (await calloutTitle(this, title)).click();
});

When("I press Enter on the callout {string}", async function (this: OlaiWorld, title: string) {
  const line = await calloutTitle(this, title);
  await line.focus();
  await line.press("Enter");
});

Then("the document draws the quote {string} as a quote", async function (this: OlaiWorld, words: string) {
  const quote = this.documentBody().locator("blockquote").filter({ hasText: words });
  await this.waitUntil(async () => (await quote.count()) === 1, `a quote holding ${JSON.stringify(words)}`);
  assert.strictEqual(await quote.locator(".olai-callout").count(), 0);
});

// ── blocks, standard links and sized pictures ──────────────────────────

/** Whether an element is wholly inside the window. */
const inView = async (world: OlaiWorld, element: Locator): Promise<boolean> => {
  const box = await element.boundingBox();
  const size = world.page.viewportSize();
  return box !== null && size !== null && box.y >= 0 && box.y + box.height <= size.height;
};

Then("the block {string} is in view", async function (this: OlaiWorld, id: string) {
  // The page mints every id into its block's namespace, `md-…-^fact1`.
  const block = this.frontLane().locator(`[id$="-${id}"]`).first();
  await block.waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(async () => await inView(this, block), `the block ${id} to be in view`);
});

Then("the document is at its top", async function (this: OlaiWorld) {
  const body = await drawn(this.documentBody());
  await this.waitUntil(async () => await inView(this, body.locator("h1").first()), "the document's first heading to be in view");
});

When("I click the document link {string}", async function (this: OlaiWorld, words: string) {
  await (await drawn(this.documentBody().locator("a").filter({ hasText: exactly(words) }).first())).click();
});

Then("the document link {string} is not marked dead", async function (this: OlaiWorld, words: string) {
  const link = await drawn(this.documentBody().locator("a").filter({ hasText: exactly(words) }).first());
  assert.strictEqual(await link.getAttribute("data-dead"), null, `the link ${JSON.stringify(words)} is marked dead`);
});

When("I hover the wikilink {string}", async function (this: OlaiWorld, words: string) {
  await (await drawn(this.frontLane().locator("a[data-wikilink]").filter({ hasText: exactly(words) }).first())).hover();
});

Then("the picture {string} is drawn {int} pixels wide", async function (this: OlaiWorld, words: string, width: number) {
  const picture = this.documentBody().locator(`img${attr("alt", words)}`).first();
  await picture.scrollIntoViewIfNeeded({ timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(
    async () => Math.round((await picture.boundingBox())?.width ?? 0) === width,
    `the picture ${JSON.stringify(words)} drawn ${width} pixels wide`,
  );
});

Then("the picture {string} is drawn {int} by {int} pixels", async function (this: OlaiWorld, words: string, width: number, height: number) {
  const picture = this.documentBody().locator(`img${attr("alt", words)}`).first();
  await picture.scrollIntoViewIfNeeded({ timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(async () => {
    const box = await picture.boundingBox();
    return Math.round(box?.width ?? 0) === width && Math.round(box?.height ?? 0) === height;
  }, `the picture ${JSON.stringify(words)} drawn ${width} by ${height}`);
});

// ── tags in a document and a note ──────────────────────────────────────

/** The tag pill `tag` draws, inside `where`. */
const pill = (where: Locator, tag: string): Locator => where.locator(attr("data-tag", tag)).first();

/** The run of chips a document's frontmatter draws, its `tags` chip. */
const tagsChip = (world: OlaiWorld): Locator => world.frontLane().locator(attr("data-key", "tags")).first();

Then("the document draws the tag {string}", async function (this: OlaiWorld, tag: string) {
  await drawn(pill(this.documentBody(), tag));
});

Then("the document does not draw the tag {string}", async function (this: OlaiWorld, tag: string) {
  await drawn(this.documentBody());
  assert.strictEqual(await this.documentBody().locator(attr("data-tag", tag)).count(), 0, `the document draws ${tag} as a tag`);
});

When("I press the tag {string} in the document", async function (this: OlaiWorld, tag: string) {
  await this.press(await drawn(pill(this.documentBody(), tag)));
});

Then("the tags property draws the tag {string}", async function (this: OlaiWorld, tag: string) {
  await drawn(pill(tagsChip(this), tag));
});

Then("the tags property reads {string}", async function (this: OlaiWorld, words: string) {
  const value = await drawn(tagsChip(this).locator(attr("data-testid", UI_TESTID.propValue)).first());
  await this.waitUntil(async () => oneLine(await value.innerText()) === words, `the tags property to read ${JSON.stringify(words)}`);
});

When("I press the tag {string} in the tags property", async function (this: OlaiWorld, tag: string) {
  await this.press(await drawn(pill(tagsChip(this), tag)));
});

When("I press the tag {string} in the note of {string}", async function (this: OlaiWorld, tag: string, id: string) {
  await this.press(await drawn(pill(surfaces.note(this, id), tag)));
});

// ── a note drawn inside another ────────────────────────────────────────

/** The boxes the page draws for the note `file`, embedded. */
const embedsOf = (world: OlaiWorld, file: string): Locator =>
  world.frontLane().locator(`${attr("data-testid", TESTID.noteEmbed)}${attr("data-file", file)}`);

Then("the embed of {string} reads {string}", async function (this: OlaiWorld, file: string, words: string) {
  const box = embedsOf(this, file).first();
  await this.waitUntil(async () => (await box.count()) === 1 && oneLine(await box.innerText()).includes(words), `the embed of ${file} to read ${JSON.stringify(words)}`);
});

Then("the embed of {string} does not read {string}", async function (this: OlaiWorld, file: string, words: string) {
  const box = await drawn(embedsOf(this, file).first());
  assert.ok(!oneLine(await box.innerText()).includes(words), `the embed of ${file} reads ${JSON.stringify(words)}`);
});

Then("the embed of {string} says {string}", async function (this: OlaiWorld, file: string, words: string) {
  const said = await drawn(embedsOf(this, file).locator(attr("data-testid", TESTID.noteEmbedMissing)).first());
  assert.strictEqual(oneLine(await said.innerText()), words);
});

Then("the page draws {int} embed(s) of {string}", async function (this: OlaiWorld, count: number, file: string) {
  await drawn(this.documentBody());
  await this.waitUntil(async () => (await embedsOf(this, file).count()) === count, `${count} embeds of ${file}`);
});

When("I click the name over the embed of {string}", async function (this: OlaiWorld, file: string) {
  await this.press(await drawn(embedsOf(this, file).locator(".olai-embed-name").first()));
});

Then("the embed of {string} shows no properties", async function (this: OlaiWorld, file: string) {
  const box = await drawn(embedsOf(this, file).first());
  assert.strictEqual(await box.locator(attr("data-testid", UI_TESTID.prop)).count(), 0, `the embed of ${file} draws a property chip`);
});

/** No box for `file` on the page — held a beat after `words` are drawn, so
 *  the absence is read off a page that has drawn its answer. */
Then("there is no embed of {string} once {string} is drawn", async function (this: OlaiWorld, file: string, words: string) {
  await drawn(this.frontLane().getByText(words).first());
  await this.page.waitForTimeout(500);
  assert.strictEqual(await embedsOf(this, file).count(), 0, `the page draws ${file} in place`);
});
