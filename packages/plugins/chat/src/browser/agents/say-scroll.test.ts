/**
 * THE QUICK SEND BOX KEEPS NO SECOND COPY of what scrolls and how tall it is,
 * held as a check over its source.
 *
 * Following the newest words is one rule, the chat pane's, kept in
 * `../chat/follow.ts` and used by both hosts; a `scrollTop` assigned in
 * `./say.tsx` is that rule written again, and the last copy drifted into
 * leaving a reply short of its end. The box's height is the palette's, which
 * owns the dialog it is drawn in; a height in window units written here is a
 * number about a box another plugin owns, and it stopped fitting a short window.
 */

import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

/** `./say.tsx`'s code lines, its comments left out: the file is free to say
 *  why it assigns nothing. */
const code = (): ReadonlyArray<string> =>
  readFileSync(join(import.meta.dirname, "say.tsx"), "utf8")
    .split("\n")
    .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))

test("the quick send box assigns no scroll position of its own", () => {
  expect(code().filter((line) => /\.scrollTop\s*=(?!=)/.test(line))).toEqual([])
})

test("the quick send box states no height in window units", () => {
  expect(code().filter((line) => /\d(d|s|l)?vh\b/.test(line))).toEqual([])
})
