/** A font in which every character is 10px, so an offset is a tenth of X. */
import { expect, test } from "bun:test"

import { offsetAt, offsetOnLines } from "./point.ts"
const ten = (text: string): number => text.length * 10

const box = { left: 100, width: 180 }

test("a click on the first glyph is offset 0", () => {
  expect(offsetAt("choose the handles", box, 104, ten)).toBe(0)
})

test("a click 8px in is the first character, not the end of the line", () => {
  // The gate: Playwright clicks 8px from the left of "choose the handles"
  // (18 characters). The old takeCaret put the caret at 18. 8px of a 10px
  // glyph is the right half, so the caret sits after that character — offset
  // 1, nowhere near 18.
  expect(offsetAt("choose the handles", box, 108, ten)).toBe(1)
})

test("a click in the middle of a glyph picks the closer offset", () => {
  // 25px into the string is halfway through character 2 (offsets 2 and 3
  // sit at 20 and 30). Closer to 3? 25-20=5, 30-25=5, ties go left.
  expect(offsetAt("choose the handles", box, 125, ten)).toBe(2)
  expect(offsetAt("choose the handles", box, 126, ten)).toBe(3)
})

test("a click on the last glyph is the last offset, not past it", () => {
  // box.width is 180 = 18 characters. A click on the right edge is still
  // on the last glyph (`x > width` is the filler).
  expect(offsetAt("choose the handles", box, 100 + 180, ten)).toBe(18)
})

test("a click past the glyphs is the end of the line, as absent", () => {
  expect(offsetAt("choose the handles", box, 100 + 181, ten)).toBeUndefined()
  expect(offsetAt("choose the handles", box, 400, ten)).toBeUndefined()
})

test("a click to the left of the box is offset 0", () => {
  expect(offsetAt("choose the handles", box, 90, ten)).toBe(0)
  expect(offsetAt("choose the handles", box, 100, ten)).toBe(0)
})

test("an empty title has nowhere else to put the caret", () => {
  expect(offsetAt("", box, 104, ten)).toBe(0)
  expect(offsetAt("", box, 400, ten)).toBe(0)
})

// ── a title that wraps: a click names a line, then a character on it ────


/** "choose the brass handles now" drawn on three lines of 20px, 10px a
 *  character: "choose the " / "brass handles " / "now". */
const WRAPPED = "choose the brass handles now"
const LINES = [
  { left: 100, width: 100, top: 0, bottom: 20, start: 0, end: 11 },
  { left: 100, width: 130, top: 20, bottom: 40, start: 11, end: 25 },
  { left: 100, width: 30, top: 40, bottom: 60, start: 25, end: 28 },
]

test("a click on the third line of a plain title lands on the third line", () => {
  // 14px into "now" is past the middle of "n": offset 26 is after it.
  expect(offsetOnLines(WRAPPED, WRAPPED, LINES, 114, 50, ten)).toBe(26)
  expect(offsetOnLines(WRAPPED, WRAPPED, LINES, 100, 50, ten)).toBe(25)
})

test("a click on the second line lands on the character under the pointer", () => {
  // 34px into "brass handles " is 3.4 characters: after "bra".
  expect(offsetOnLines(WRAPPED, WRAPPED, LINES, 134, 30, ten)).toBe(14)
})

test("past the words of an earlier line is that line's end, before the space it broke at", () => {
  expect(offsetOnLines(WRAPPED, WRAPPED, LINES, 290, 10, ten)).toBe(10)
})

test("past the words of the last line is still the end, as absent", () => {
  expect(offsetOnLines(WRAPPED, WRAPPED, LINES, 290, 50, ten)).toBeUndefined()
  // Below every line is the last one.
  expect(offsetOnLines(WRAPPED, WRAPPED, LINES, 290, 500, ten)).toBeUndefined()
})

test("one line is the single-line answer, unchanged", () => {
  const one = [{ left: 100, width: 180, top: 0, bottom: 20, start: 0, end: 18 }]
  expect(offsetOnLines("choose the handles", "choose the handles", one, 108, 10, ten)).toBe(1)
  expect(offsetOnLines("choose the handles", "choose the handles", one, 281, 10, ten)).toBeUndefined()
})

test("a title with markup scales a line's start into the source", () => {
  // Drawn "bold words here" (15) from "**bold** words here" (19): the second
  // line starts at drawn 5, which is source 6 — the honest approximation.
  const drawn = "bold words here"
  const source = "**bold** words here"
  const lines = [
    { left: 100, width: 50, top: 0, bottom: 20, start: 0, end: 5 },
    { left: 100, width: 100, top: 20, bottom: 40, start: 5, end: 15 },
  ]
  expect(offsetOnLines(source, drawn, lines, 100, 30, ten)).toBe(6)
})

test("an empty title, or one that draws no words, opens at the only place it can", () => {
  expect(offsetOnLines("", "", [], 100, 10, ten)).toBe(0)
  expect(offsetOnLines("![](a.png)", "", [], 100, 10, ten)).toBeUndefined()
})
