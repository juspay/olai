/**
 * THE TAG-VOCABULARY CHECK THAT A WORD CAN DO SOMETHING — the part of a
 * scenario's tags that is a fact about the roster rather than about olai.
 *
 * `votedWords` already refuses a word no fake answers to. This goes one step
 * further for the tags that name a PROGRAM: a tag whose whole effect is to
 * write that engine's own variable is a no-op on a row that has none, and a
 * scenario carrying it would pass without testing what its name says. The
 * lookup and the refusal live together, so `@fetch:` and `@off:` cannot come
 * to disagree about which rows have a program. It keeps no lifetime and no
 * state, so a unit test can hold it.
 */

import type { Fake } from "./fake.ts";

/**
 * The `program` of the roster row `word` names, or a refusal in the tag's own
 * words. `said` is the tag's spelling without its word (`"@off"`), and `does`
 * is what that tag would have done with the program (`"switch off"`), so the
 * sentence names the tag, the word and the act that cannot happen.
 */
export const programOf = (
  word: string,
  said: string,
  does: string,
  fakes: ReadonlyArray<Pick<Fake, "word" | "program">>,
): NonNullable<Fake["program"]> => {
  const program = fakes.find((fake) => fake.word === word)?.program;
  if (program === undefined) {
    throw new Error(`${said}:${word} names an engine with no program to ${does}`);
  }
  return program;
};
