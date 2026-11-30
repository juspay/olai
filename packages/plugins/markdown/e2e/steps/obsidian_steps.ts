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
import { Then } from "@olai/tests/harness/runner.ts";
import type { Locator } from "@olai/tests/harness/playwright.ts";
import { DESC, HYDRATION_TIMEOUT, oneLine, type OlaiWorld } from "@olai/tests/harness/world.ts";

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
