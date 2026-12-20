/**
 * A WAIT A STEP SWALLOWS MUST SAY HOW LONG IT MAY TAKE.
 *
 * Playwright's state readings are two different things wearing one shape.
 * `isVisible` and `isHidden` answer about the document as it stands and come
 * back in a millisecond. `isEnabled`, `isDisabled`, `isChecked` and
 * `isEditable` WAIT for the element first — and their default is not a short
 * grace period, it is the client's whole action budget, thirty seconds,
 * measured:
 *
 * ```text
 * isEnabled threw after 30001 ms: isEnabled: Timeout 30000ms exceeded.
 * isVisible false after 3 ms
 * ```
 *
 * Written as `await thing.isEnabled().catch(() => false)` that wait becomes
 * invisible: the question reads like a reading of the page, the timeout is
 * eaten by the `catch`, and nothing in the step says a thing about the time it
 * just spent. In a poll loop — where the whole reason to ask is that the
 * element may not be drawn — one such call is not an iteration, it is the
 * entire budget, and the step that paid it reports the wait it was written
 * with rather than the wait it took.
 *
 * That is not a hypothetical. `vault-plugins`' *I approve the plugin* loop
 * asked `isEnabled()` about a verb a page draws only while it is armed; a page
 * that moved under the reader draws the banner instead. One run reached that
 * line in the instant after the roster moved, waited out the loop's own thirty
 * seconds inside a single iteration, never tapped anything again, and failed
 * saying *every tap landed* beside a screen asking to be read again.
 *
 * So: a step may wait, and a step may swallow a failure, but it may not do
 * both without naming the budget. `isVisible` is the reading for *as it stands
 * right now*, and a bounded `{ timeout }` is the reading for *within this
 * attempt*; the shape this refuses is the one that looks like the first and
 * behaves like neither.
 */

import { expect, test } from "bun:test";

import { exists, read, tracked, withoutComments } from "./support/sweep.ts";

/** Every step file and every helper a step reaches — the same readers
 *  `steps_read_by_name.test.ts` sweeps, and for the same reason: a rule about
 *  how a step grips the page holds wherever the gripping is written. */
const READERS = /^packages\/(plugins\/[^/]+\/e2e|tests\/step_definitions|tests\/support)\/.+\.ts$/;

/** A waiting state reading asked with no budget and caught: `.isEnabled()`,
 *  `.isChecked()`, `.isDisabled()`, `.isEditable()` followed by `.catch(`. */
const SWALLOWED = /\.\s*(isEnabled|isDisabled|isChecked|isEditable)\s*\(\s*\)\s*\.\s*catch\s*\(/g;

test("no step swallows a wait without saying how long it may take", () => {
  const found = tracked(import.meta.filename)
    .filter((file) => READERS.test(file) && exists(file))
    .flatMap((file) => {
      const code = withoutComments(read(file));
      // NAMED BY WHAT IT READS, as the other sweeps are: the stripped text has
      // lost its comments, so a line number here would not be the file's.
      return [...code.matchAll(SWALLOWED)].map((hit) =>
        `${file}: ${code.slice(hit.index, hit.index + 80).replace(/\s+/g, " ")}`
      );
    });
  expect(found).toEqual([]);
});
