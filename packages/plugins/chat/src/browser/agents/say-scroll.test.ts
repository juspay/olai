/**
 * ONE PLACE ASSIGNS A SCROLL POSITION, and the quick send box states no
 * height of its own — held as checks over the source.
 *
 * Following the newest words is one rule, the chat pane's, kept in
 * `../chat/follow.ts` and used by both hosts; a `scrollTop` assigned anywhere
 * else in chat's browser code is that rule written again, and the last copy
 * drifted into leaving a reply short of its end. The box's height is the
 * palette's, which owns the dialog it is drawn in; a height in window units
 * written in `./say.tsx` is a number about a box another plugin owns, and it
 * stopped fitting a short window.
 */

import { expect, test } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"

/** Chat's browser code, tests left out. */
const BROWSER = join(import.meta.dirname, "..")
const sources = (dir: string): ReadonlyArray<string> =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const at = join(dir, entry.name)
    if (entry.isDirectory()) return sources(at)
    return /\.tsx?$/.test(entry.name) && !/\.(test|browsertest)\./.test(entry.name) ? [at] : []
  })

/** A file's code lines, its comments left out: a file is free to say why it
 *  assigns nothing. */
const code = (file: string): ReadonlyArray<string> =>
  readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))

test("only the follower assigns a scroll position in chat's browser code", () => {
  const assigning = sources(BROWSER)
    .filter((file) => code(file).some((line) => /\.scrollTop\s*=(?!=)/.test(line)))
    .map((file) => relative(BROWSER, file))
  expect(assigning).toEqual(["chat/follow.ts"])
})

test("the quick send box states no height in window units", () => {
  expect(code(join(import.meta.dirname, "say.tsx")).filter((line) => /\d(d|s|l)?vh\b/.test(line))).toEqual([])
})
