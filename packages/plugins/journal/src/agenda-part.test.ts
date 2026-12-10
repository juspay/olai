/**
 * The agenda, flattened and as a value — the one reading the part stands on.
 *
 * What is tested is the ORDER and the ARITHMETIC, because those are the two
 * things the drawing cannot repair: the widget kit reads the days off each
 * line's own `at`, so a line in the wrong place lands on the wrong day of a
 * line of time that looks perfectly convincing, and the folded line's numbers
 * are what a reader decides whether to unfold it on. And it is tested here
 * because the SAME value is what a reader outside the page is handed.
 */
import { agendaOf, derive } from "@olai/format"
import { nodesOfFiles, TEST_CLAIMS } from "@olai/format/testlib"
import { expect, test } from "bun:test"

import { agendaPartOf, agendaRows, comingIn, lineFor, owedIn } from "./agenda-part.ts"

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

test("the part as a value says the folded line's words, over the days in order", () => {
  const part = agendaPartOf(agenda(), TODAY)
  expect(part.said).toBe("2 overdue, 1 due today, 2 coming up")
  expect(part.line.rungs.map((rung) => rung.date)).toEqual([
    "2026-08-09", "2026-08-10", TODAY, "2026-08-13", "2026-08-19",
  ])
})

test("a nested row carries its trail, and a late row wears the alarm ink", () => {
  const nested = [
    `{"id":"house","ord":"a0","title":"house"}`,
    `{"id":"kitchen","parent":"house","ord":"a0","title":"kitchen"}`,
    `{"id":"worktop","parent":"kitchen","ord":"a0","title":"order the worktop","todo":true,"date":"2026-08-09"}`,
  ].join("\n")
  const part = agendaPartOf(agendaOf(derive(TEST_CLAIMS, nodesOfFiles({ "house.olai": nested })), TODAY), TODAY)
  const rows = part.line.rungs.flatMap((rung) => rung.rows)
  const row = rows.find((one) => one.kind === "item" && one.item.id === "worktop")
  expect(row?.kind === "item" ? row.item.trail : undefined).toBe("house › kitchen")
  expect(row?.kind === "item" ? row.item.tone : undefined).toBe("alarm")
})

test("the same rows are the kit's line of time, and no row is invented", () => {
  const line = lineFor(agendaRows(agenda()), TODAY)
  const ids = line.rungs.flatMap((rung) => rung.rows.flatMap((row) => row.kind === "item" ? [row.item.id] : []))
  expect(ids).toEqual(["worktop", "skip", "alcove", "keys", "gas"])
})
