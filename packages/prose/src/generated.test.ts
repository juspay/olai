/**
 * NO TEXT MAKES THE PARSER THROW — asked of a few thousand short texts made
 * from Obsidian's marks and Markdown's own, mixed, from a fixed seed so a
 * failure is the same failure every run.
 *
 * Run under both builds of the parser's pieces: `bun test` loads micromark's
 * production build, and `just test` runs this package again under the
 * `development` condition, which is the build the client ships and the one
 * that checks every construct only consumes inside a token it opened.
 */
import { expect, test } from "bun:test"

import { generatedTexts } from "./generated.testlib.ts"
import { guarded } from "./parse.ts"

test("no text made of the marks, old and new, makes the parser throw", () => {
  const refused = generatedTexts(4000, 14).filter((text) => guarded(text).refused !== undefined)
  expect(refused.slice(0, 5)).toEqual([])
})
