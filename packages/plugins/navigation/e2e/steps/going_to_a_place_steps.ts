/**
 * GOING TO A PLACE, driven — the steps `going_to_a_place.feature` adds to
 * navigation's own. The rule is navigation's (`../../src/places.ts`); these
 * steps make the gestures it answers and read nothing of their own: where a
 * page landed is read by the panes' own steps.
 */

import { When } from "@olai/tests/harness/runner.ts";
import { attr } from "@olai/tests/harness/selectors.ts";
import { HYDRATION_TIMEOUT, POLL_TIMEOUT } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";
import type { Locator } from "@olai/tests/harness/playwright.ts";

/** A pane of the window showing the file's own page: where a press landed. By
 *  the pane's address, which a page of any kind carries. */
const drawnInFront = (world: OlaiWorld, file: string) =>
  world.frontLane()
    .locator(`main${attr("data-href", `/${file.split("/").map(encodeURIComponent).join("/")}`)}`)
    .first()
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });

/** A press on a sidebar entry, holding `modifiers`, landed in the window. */
const pressEntry = async (world: OlaiWorld, link: Locator, file: string, modifiers: ReadonlyArray<"Alt" | "Shift">) => {
  await world.showSidebar();
  await link.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await world.press(link, "click", modifiers);
  await drawnInFront(world, file);
};

/** `Alt` asks for the pane to the right, `Alt` + `Shift` for a new pane; both
 *  read on where the reader is. One step per kind of entry and gesture, since a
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

