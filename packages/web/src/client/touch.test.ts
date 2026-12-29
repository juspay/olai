/**
 * The outline's own type, held to the ruling: a row is a line at the
 * interface's body size (`text-body`, seven steps), a note sits one step under
 * it, a section one above — and Large is the notch, not a second one stacked
 * on the title.
 */

import { expect, test } from "bun:test"

import { LEADING, STEP_REM } from "@olai/appearance/scale.ts"
import {
  LINE_SCOPE,
  LINE_WRAP,
  OFFER_REVEAL,
  ROW_NOTE,
  ROW_TITLE,
  SECTION_TITLE,
} from "@olai/ui-primitives/touch.ts"

const remOf = (classes: string): number => {
  const found = classes.match(/text-\[(\d+(?:\.\d+)?)rem\]/)
  if (found?.[1] === undefined) {
    throw new Error(`no rem size in ${classes}`)
  }
  return Number(found[1])
}

test("a row title is the interface's body size — Large is the notch, not a second one on top", () => {
  expect(remOf(ROW_TITLE)).toBe(0.875)
})

test("a note sits one step under the title", () => {
  expect(remOf(ROW_NOTE)).toBe(remOf(ROW_TITLE) - STEP_REM)
})

test("a section is one step above a row, not a heading", () => {
  expect(remOf(SECTION_TITLE)).toBe(remOf(ROW_TITLE) + STEP_REM)
})

test("the outline type sits on the markdown scale's step", () => {
  for (const size of [remOf(ROW_TITLE), remOf(ROW_NOTE), remOf(SECTION_TITLE)]) {
    expect(Number.isInteger(size / STEP_REM)).toBe(true)
  }
})

test("a title's leading is the markdown body's, so the input that replaces it is the same box", () => {
  expect(ROW_TITLE).toContain(`leading-[${LEADING.body}]`)
  expect(SECTION_TITLE).toContain(`leading-[${LEADING.body}]`)
})

// THE ROW LINE IS ONE MARK FOR TWO QUESTIONS (`LINE_SCOPE`): the group a reveal
// asks about a hand on and the container a layout asks about room on. A rename
// of either half that the recipes do not follow leaves an offer that is never
// drawn, or a line that never stops wrapping — and still compiles.
const named = (classes: string, pattern: RegExp): ReadonlyArray<string> =>
  [...classes.matchAll(pattern)].map((found) => found[1] ?? "")

const scope = {
  group: named(LINE_SCOPE, /(?:^|\s)group\/(\S+)/g),
  container: named(LINE_SCOPE, /(?:^|\s)@container\/(\S+)/g),
}

test("the row line is one constant: the group and the container are both on it, once each", () => {
  expect(scope.group).toHaveLength(1)
  expect(scope.container).toHaveLength(1)
})

test("every room question in the line's recipes asks the window AND the row line's container", () => {
  for (const recipe of [OFFER_REVEAL, LINE_WRAP]) {
    const classes = recipe.split(/\s+/).filter((one) => one.length > 0)
    const roomy = classes.filter((one) => /(?:^|:)@/.test(one))
    expect(roomy.length).toBeGreaterThan(0)
    for (const one of roomy) {
      // `md:` OUTSIDE the container query: a window below md is tight at
      // every width, as it always was.
      expect(one.startsWith(`md:@md/${scope.container[0]}:`)).toBe(true)
    }
    // ...and no class answers room from the window alone any more.
    expect(classes.filter((one) => one.startsWith("md:") && !one.startsWith("md:@"))).toEqual([])
  }
})

test("an offer is revealed by the group the row line wears", () => {
  const groups = named(OFFER_REVEAL, /group-[^/\s]*\/(\w+)/g)
  expect(groups.length).toBeGreaterThan(0)
  expect(new Set(groups)).toEqual(new Set(scope.group))
})
