/**
 * THE TAG-VOCABULARY CHECKS THAT A WORD CAN DO SOMETHING — the part of a
 * scenario's tags that is a fact about the roster rather than about olai.
 *
 * `votedWords` already refuses a word no fake answers to. These two go one
 * step further for the tags that name a PROGRAM: a tag whose whole effect is
 * to write that engine's own variable is a no-op on a row that has none, and
 * a scenario carrying it would pass without testing what its name says.
 * `@fetch:` has refused that case since it was written (`harnessOf`, which
 * also knows the harness name it needs); this module is the same refusal for
 * `@off:`, keeping no lifetime and no state, so a unit test can hold it.
 */

import type { Fake } from "./fake.ts";

/**
 * Refuse `said:<word>` for any word whose roster row has no `program`: there
 * is no variable for the tag to write, so the tag would quietly do nothing.
 *
 * `said` is the tag's spelling without its word (`"@off"`), and the message
 * names both so a scenario with a typo is told which word and which tag.
 */
export const refuseWithoutProgram = (
  words: ReadonlyArray<string>,
  said: string,
  fakes: ReadonlyArray<Pick<Fake, "word" | "program">>,
): void => {
  for (const word of words) {
    if (fakes.find((fake) => fake.word === word)?.program === undefined) {
      throw new Error(`${said}:${word} names an engine with no program to switch off`);
    }
  }
};
