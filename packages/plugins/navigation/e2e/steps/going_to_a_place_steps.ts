/**
 * GOING TO A PLACE, driven and measured — the steps
 * `going_to_a_place_opens_a_tab.feature` adds to navigation's own. The rule is
 * navigation's (`../../src/places.ts`); these steps make the gestures it
 * answers and read nothing of their own: where a page landed is read by the
 * tabs' and the panes' own steps.
 */

import { Given, Then, When } from "@olai/tests/harness/runner.ts";
import { attr } from "@olai/tests/harness/selectors.ts";
import { HYDRATION_TIMEOUT, POLL_TIMEOUT } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";
import type { Locator } from "@olai/tests/harness/playwright.ts";

/** A pane in the tab in front showing the file's own page: where a press
 *  landed. By the pane's address, which a page of any kind carries. */
const drawnInFront = (world: OlaiWorld, file: string) =>
  world.frontLane()
    .locator(`main${attr("data-href", `/${file.split("/").map(encodeURIComponent).join("/")}`)}`)
    .first()
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });

/** A press on a sidebar entry, holding `modifiers`, landed in the tab in front. */
const pressEntry = async (world: OlaiWorld, link: Locator, file: string, modifiers: ReadonlyArray<"Alt" | "Shift">) => {
  await world.showSidebar();
  await link.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await world.press(link, "click", modifiers);
  await drawnInFront(world, file);
};

/** `Alt` asks for the pane to the right, `Alt` + `Shift` for a new pane; both
 *  read on in the tab in front. One step per kind of entry and gesture, since a
 *  `{word}` here would also read `the wikilink "…"`. */
When("I alt-click the outline {string}", async function (this: OlaiWorld, file: string) {
  await pressEntry(this, this.outlineLink(file), file, ["Alt"]);
});
When("I alt-shift-click the outline {string}", async function (this: OlaiWorld, file: string) {
  await pressEntry(this, this.outlineLink(file), file, ["Alt", "Shift"]);
});
When("I alt-click the document {string}", async function (this: OlaiWorld, file: string) {
  await pressEntry(this, this.documentLink(file), file, ["Alt"]);
});
When("I alt-shift-click the document {string}", async function (this: OlaiWorld, file: string) {
  await pressEntry(this, this.documentLink(file), file, ["Alt", "Shift"]);
});

/** `<prefix>01.olai` … — one row each, enough for the sidebar to list them. */
const many = (prefix: string, count: number): ReadonlyArray<string> =>
  Array.from({ length: count }, (_, i) => `${prefix}${String(i + 1).padStart(2, "0")}.olai`);

Given("the vault holds {int} outlines named {string}", function (this: OlaiWorld, count: number, prefix: string) {
  for (const file of many(prefix, count)) {
    this.writeServed(file, JSON.stringify({ id: file.replace(/\W/g, "-"), ord: "a0", title: `Row of ${file}` }));
  }
});

/** How long the last press of a run took, from the click to its tree on
 *  screen — kept per scenario, for the step that prints it. */
const lastPress = new WeakMap<OlaiWorld, number>();

/** A plain press on each file's entry, each waited for in the tab in front.
 *  The column scrolls on its own, so each entry is brought into its view
 *  first, as a reader scrolling the list would. */
When("I open each of the {int} outlines named {string} from the sidebar", async function (this: OlaiWorld, count: number, prefix: string) {
  for (const file of many(prefix, count)) {
    await this.showSidebar();
    const link = this.outlineLink(file);
    await link.waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT });
    await link.scrollIntoViewIfNeeded();
    const started = performance.now();
    await this.press(link);
    await drawnInFront(this, file);
    lastPress.set(this, Math.round(performance.now() - started));
  }
});

/** Decision 10's numbers, printed and attached — not judged. */
Then("I print the time of the last press and the size of the document", async function (this: OlaiWorld) {
  const elements = await this.page.evaluate(() => document.getElementsByTagName("*").length);
  const result = { lastPressMs: lastPress.get(this), elements };
  this.attach(JSON.stringify(result), "application/json");
  console.log(`thirty-tabs ${JSON.stringify(result)}`);
});
