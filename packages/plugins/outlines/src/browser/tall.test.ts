/**
 * WHEN A TITLE HAS A FOLD TO OPEN — `./tall.tsx`'s pure part: a title's full
 * content height against N of its line heights, with half a line of slack for
 * a box that is measured rather than counted.
 */
import { expect, test } from "bun:test"

import { PAGE_FOLD, ROW_FOLD, tallerThan } from "./tall.tsx"

const LINE = 21

test("a row title of two lines has nothing to fold, and one of three does", () => {
  expect(tallerThan(LINE, LINE, ROW_FOLD.lines)).toBe(false)
  expect(tallerThan(2 * LINE, LINE, ROW_FOLD.lines)).toBe(false)
  expect(tallerThan(3 * LINE, LINE, ROW_FOLD.lines)).toBe(true)
})

test("a page name folds after three lines, not two", () => {
  expect(tallerThan(3 * 44, 44, PAGE_FOLD.lines)).toBe(false)
  expect(tallerThan(4 * 44, 44, PAGE_FOLD.lines)).toBe(true)
})

test("a pixel or two over N lines is the same N lines", () => {
  expect(tallerThan(2 * LINE + 2, LINE, ROW_FOLD.lines)).toBe(false)
  expect(tallerThan(2 * 20.4, 20.4, ROW_FOLD.lines)).toBe(false)
})

test("a line height that is not a number leaves the title whole", () => {
  expect(tallerThan(500, Number.NaN, ROW_FOLD.lines)).toBe(false)
  expect(tallerThan(500, 0, ROW_FOLD.lines)).toBe(false)
})
