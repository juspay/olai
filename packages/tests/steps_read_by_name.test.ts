/**
 * A STEP READS THE PAGE THROUGH ONE OF TWO NAMES, and this holds it.
 *
 * Going to a place opens a tab of its own, and a tab behind keeps its page
 * drawn, out of sight. A step that looks for a row, a document or a chat with
 * `page.locator` finds the first one in the WINDOW, which may be the copy a tab
 * behind still holds: it presses something nobody can see, or reads words the
 * reader is not looking at, and passes or fails for that. So the world names
 * the two readings (`support/world.ts`):
 *
 *   - `frontLane()`, the page in the tab in front, for everything a page draws;
 *   - `wholeWindow()`, for the chrome around the tabs, the portals drawn at the
 *     body, and a claim that something is drawn nowhere.
 *
 * A step file says which it means. A bare `page.locator(` or `page.getBy…(`
 * on the world's page reads the window without saying so, and the next step
 * written that way would bring the fault back: this fails on it, naming the
 * line. A local `Locator` called `page`, or a second browser tab handed in as
 * a `Page`, is not the world's page and is not what this is about.
 */

import { expect, test } from "bun:test";

import { exists, read, tracked, withoutComments } from "./support/sweep.ts";

/** Every step file: a plugin's `e2e/steps`, and the suite's own. */
const STEPS = /^packages\/(plugins\/[^/]+\/e2e\/steps|tests\/step_definitions)\/.+\.ts$/;

/** The world's page, read directly: `this.page.locator(`, `world.page.getByRole(`,
 *  and the same split over lines. */
const BARE = /\b(this|world)\s*\.\s*page\s*\.\s*(locator|getBy[A-Za-z]+)\s*\(/g;

test("no step file reads the world's page without saying which reading it means", () => {
  const found = tracked(import.meta.filename)
    .filter((file) => STEPS.test(file) && exists(file))
    .flatMap((file) => {
      const code = withoutComments(read(file));
      // NAMED BY WHAT IT READS: the stripped text has lost its block
      // comments, so a line number here would not be the file's.
      return [...code.matchAll(BARE)].map((hit) => `${file}: ${code.slice(hit.index, hit.index + 80).replace(/\s+/g, " ")}`);
    });
  expect(found).toEqual([]);
});
