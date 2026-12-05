/**
 * THE QUICK SEND BOX STATES NO HEIGHT OF ITS OWN, held as a check over the
 * source. The box's height is the palette's, which owns the dialog it is
 * drawn in; a height in window units written in `./say.tsx` is a number about
 * a box another plugin owns, and it stopped fitting a short window.
 */

import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

test("the quick send box states no height in window units", () => {
  const code = readFileSync(join(import.meta.dirname, "say.tsx"), "utf8")
    .split("\n")
    .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
  expect(code.filter((line) => /\d(d|s|l)?vh\b/.test(line))).toEqual([])
})
