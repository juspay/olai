/**
 * A STEP READS THE PAGE THROUGH ONE OF TWO NAMES, and this holds it.
 *
 * Going to a place opens a lane of its own, and a lane behind keeps its page
 * drawn, out of sight. A step that looks for a row, a document or a chat with
 * `page.locator` finds the first one in the WINDOW, which may be the copy a lane
 * behind still holds: it presses something nobody can see, or reads words the
 * reader is not looking at, and passes or fails for that. So the world names
 * the two readings (`support/world.ts`):
 *
 *   - `frontLane()`, the page in the front lane, for everything a page draws;
 *   - `wholeWindow()`, for the chrome around the panes, the portals drawn at
 *     the body, and a claim that something is drawn nowhere.
 *
 * A step file, or a helper a step calls, says which it means. A bare
 * `page.locator(`, `page.getBy…(` or `page.frameLocator(` on the world's page
 * reads the window without saying so, and the next one written that way would
 * bring the fault back: this fails on it, naming the place. A local `Locator`
 * called `page`, or a second browser tab handed in as a `Page`, is not the
 * world's page and is not what this is about. The world itself is where the
 * two names are made, so it is the one file that reads the page bare.
 *
 * A read inside `page.evaluate` is not read here at all — it is a string this
 * file never parses — so a selector used in there comes IN as an argument of
 * `evaluate`, built outside it from a testid table. That is the second rule
 * below: a `data-testid` selector written out as text is a spelling of a
 * name whose owner cannot see it, and a step that looks for page content
 * inside `evaluate` is handed the page in front as its root.
 */

import { expect, test } from "bun:test";

import { exists, read, tracked, withoutComments } from "./support/sweep.ts";

/** Every step file and every helper a step reaches: a plugin's whole `e2e/`
 *  (its steps and the helpers beside them), the suite's own step definitions,
 *  and its support — less the world, where the readings are made. */
const READERS = /^packages\/(plugins\/[^/]+\/e2e|tests\/step_definitions|tests\/support)\/.+\.ts$/;
const WORLD = "packages/tests/support/world.ts";

/** The world's page, read directly: `this.page.locator(`, `world.page.getByRole(`,
 *  `this.page.frameLocator(`, and the same split over lines. */
const BARE = /\b(this|world)\s*\.\s*page\s*\.\s*(locator|frameLocator|getBy[A-Za-z]+)\s*\(/g;

test("no step or helper reads the world's page without saying which reading it means", () => {
  const found = tracked(import.meta.filename)
    .filter((file) => READERS.test(file) && file !== WORLD && exists(file))
    .flatMap((file) => {
      const code = withoutComments(read(file));
      // NAMED BY WHAT IT READS: the stripped text has lost its block
      // comments, so a line number here would not be the file's.
      return [...code.matchAll(BARE)].map((hit) => `${file}: ${code.slice(hit.index, hit.index + 80).replace(/\s+/g, " ")}`);
    });
  expect(found).toEqual([]);
});

/** A selector spelled as text: `[data-testid="lane"]`, wherever it is
 *  written. The id belongs to the row that draws it, and `selector()` off
 *  that row's own table is the one spelling the compiler checks. */
const WRITTEN_OUT = /\[data-testid="/g;

/** Where the spellings are allowed to be: each row's own selector file, and
 *  the world, which is the harness's. */
const SELECTOR_FILES = /^packages\/(plugins\/[^/]+\/e2e\/selectors|tests\/support\/world)\.ts$/;

test("no step or helper writes a data-testid selector out as text", () => {
  const found = tracked(import.meta.filename)
    .filter((file) => READERS.test(file) && !SELECTOR_FILES.test(file) && exists(file))
    .flatMap((file) => {
      const code = withoutComments(read(file));
      return [...code.matchAll(WRITTEN_OUT)].map((hit) => `${file}: ${code.slice(hit.index, hit.index + 60).replace(/\s+/g, " ")}`);
    });
  expect(found).toEqual([]);
});
