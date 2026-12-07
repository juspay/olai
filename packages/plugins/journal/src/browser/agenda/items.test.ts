/**
 * The agenda, flattened — the one reading the part stands on.
 *
 * What is tested is the ORDER and the ARITHMETIC, because those are the two
 * things the drawing cannot repair: the widget kit reads the days off each
 * line's own `at`, so a line in the wrong place lands on the wrong day of a
 * line of time that looks perfectly convincing, and the folded line's numbers
 * are what a reader decides whether to unfold it on.
 */
import { agendaOf, derive } from "@olai/format"
import { nodesOfFiles, TEST_CLAIMS } from "@olai/format/testlib"
import { expect, test } from "bun:test"

import { agendaRows, comingIn, isLate, owedIn } from "./items.ts"

/** One house, three days: two gone, one on today and two ahead. The dates are
 *  written out rather than stepped from a clock — this is arithmetic over an
 *  answer, and the answer is built here. */
const TODAY = "2026-08-12"
const HOUSE = [
  `{"id":"worktop","ord":"a0","title":"order the worktop","todo":true,"date":"2026-08-09"}`,
  `{"id":"skip","ord":"a1","title":"book the skip","todo":true,"date":"2026-08-10"}`,
  `{"id":"alcove","ord":"a2","title":"measure the alcove","todo":true,"date":"${TODAY}"}`,
  `{"id":"keys","ord":"a3","title":"collect the keys","todo":true,"date":"2026-08-13"}`,
  `{"id":"gas","ord":"a4","title":"the gas safety check","todo":true,"date":"2026-08-19T14:00"}`,
].join("\n")

const agenda = () => agendaOf(derive(TEST_CLAIMS, nodesOfFiles({ "house.olai": HOUSE })), TODAY)

test("the lines come in time order: what slipped, then today's, then what is coming", () => {
  expect(agendaRows(agenda()).map((row) => row.shows.node.id)).toEqual([
    "worktop",
    "skip",
    "alcove",
    "keys",
    "gas",
  ])
})

test("the folded line's three numbers are counted inside one reading", () => {
  expect(owedIn(agenda())).toEqual({ overdue: 2, today: 1 })
  expect(comingIn(agenda())).toBe(2)
})

test("a line is late by its DAY, whatever time it carries", () => {
  const rows = agendaRows(agenda())
  const by = (id: string) => rows.find((row) => row.shows.node.id === id)!
  expect(isLate(by("worktop"), TODAY)).toBe(true)
  // Today's own rows are not late — the one boundary a string comparison has
  // to get right, and the one a reader would notice at once.
  expect(isLate(by("alcove"), TODAY)).toBe(false)
  // ...and a datetime is still its day: `2026-08-19T14:00` is not "before
  // 2026-08-19" because it is longer.
  expect(isLate(by("gas"), "2026-08-19")).toBe(false)
  expect(isLate(by("gas"), "2026-08-20")).toBe(true)
})
