import { expect, test } from "bun:test"
import { CATALOGUE } from "@olai/widgets"

import { alsoSaid, cellOf, frameOf } from "./frame.ts"
import type { ReadSource } from "./lines.ts"
import { NOTHING_READ, type Now } from "./wire.ts"

const SOURCES: ReadonlyArray<ReadSource> = [
  { plugin: "letters", key: "letters", said: "Letters", items: [
    { id: "quote", label: "the worktop quote", href: "/letters/quote", body: "The quote is attached." },
    { id: "budget", label: "budget" },
    { id: "plan", label: "plan" },
  ] },
  { plugin: "journal", key: "journal", said: "Agenda", href: "/house.olai", items: [
    { id: "worktop", label: "order the worktop", at: "2026-08-09" },
    { id: "alcove", label: "measure the alcove", at: "2026-08-12" },
    { id: "electrician", label: "call the electrician" },
    { id: "joiner", label: "the joiner starts", at: "2026-08-20" },
  ] },
]

/** The last update as the server keeps it: the page's fields, and what it was
 *  given, which no reader is sent. */
type KeptUpdate = NonNullable<Now["updated"]> & { readonly known: ReadonlyArray<string> }
const UPDATED: KeptUpdate = {
  widgets: [{ kind: "list", width: "full", data: { items: [{ id: "letters:quote" }, { id: "journal:worktop" }] } }],
  at: "2026-08-12T09:00:00Z",
  known: ["letters:quote", "letters:budget", "letters:plan", "journal:worktop", "journal:alcove"],
  count: 5,
}

/** The cell the server makes from `sources` on `today`, with an agent picked. */
const nowOf = (updated: KeptUpdate | null, sources: ReadonlyArray<ReadSource> = SOURCES, today = "2026-08-12"): Now => ({
  ...NOTHING_READ,
  agent: { engine: "claude", name: "Claude Code" },
  updated: updated === null ? null : { widgets: updated.widgets, at: updated.at, count: updated.count },
  ...cellOf(sources, updated, CATALOGUE, today),
})
const NOW = nowOf(UPDATED)

const counted = (now: Now, today = "2026-08-12", parted?: (key: string) => boolean) =>
  frameOf(now, CATALOGUE, today, parted)!.counts.map((one) => [one.said, one.waiting, one.fresh])

test("with no agent picked there is no frame, whatever dashboard is stored", () => {
  expect(frameOf({ ...NOW, agent: null, updated: null }, CATALOGUE, "2026-08-12")).toBeNull()
  expect(frameOf({ ...NOW, agent: null }, CATALOGUE, "2026-08-12")).toBeNull()
})

test("the cell carries the lines a widget places and every list's counts, and no other line or body", () => {
  expect(NOW.items.map((one) => one.id)).toEqual(["letters:quote", "journal:worktop"])
  expect(NOW.lists).toEqual([
    { key: "letters", said: "Letters", lines: 3, waiting: 2, fresh: 0 },
    { key: "journal", said: "Agenda", href: "/house.olai", lines: 4, waiting: 1, fresh: 1 },
  ])
  const said = JSON.stringify(NOW)
  // The ids of what the last update knew are kept, never a line's words.
  for (const words of ["budget", "plan", "measure the alcove", "call the electrician", "the joiner starts"]) expect(said).not.toContain(`"${words}"`)
  expect(said).not.toContain("The quote is attached.")
})

test("a known line waits, an unknown line is new, and a coming-up line is in no count", () => {
  const frame = frameOf(NOW, CATALOGUE, "2026-08-12")!
  expect(frame.shown.map((one) => one.kind)).toEqual(["list"])
  // The joiner is on a later day, so it is neither new nor waiting.
  expect(counted(NOW)).toEqual([["Letters", 2, 0], ["Agenda", 1, 1]])
  // On its own day the same line is new like any other.
  expect(counted(nowOf(UPDATED, SOURCES, "2026-08-20"), "2026-08-20")).toEqual([["Letters", 2, 0], ["Agenda", 1, 2]])
})

test("with an agent picked and nothing updated yet, or a first update that failed, every list is counted and no line is drawn", () => {
  const first: Now = { ...nowOf(null), failed: { at: "2026-08-12T09:00:00Z", said: "The agent finished without sending a widget olai could show." } }
  const frame = frameOf(first, CATALOGUE, "2026-08-12")!
  expect(frame.shown).toEqual([])
  expect(first.items).toEqual([])
  expect(counted(first)).toEqual([["Letters", 0, 3], ["Agenda", 0, 3]])
})

test("a list with a part of its own is in no count, and a list with nothing left over is in none either", () => {
  expect(counted(NOW, "2026-08-12", (key) => key === "journal")).toEqual([["Letters", 2, 0]])
  const quiet = nowOf(UPDATED, [{ plugin: "letters", key: "letters", said: "Letters", items: [{ id: "quote", label: "the worktop quote" }] }])
  expect(counted(quiet)).toEqual([])
})

test("a line dealt with leaves the cell and its widget, and a widget left empty is gone", () => {
  const dealt = nowOf(UPDATED, SOURCES.map((source) => ({ ...source, items: source.items.filter((line) => line.id !== "quote" && line.id !== "worktop") })))
  expect(dealt.items).toEqual([])
  expect(frameOf(dealt, CATALOGUE, "2026-08-12")!.shown).toEqual([])
})

test("the page says nothing needs you only with no widget, no count and nothing running", () => {
  const nothing = (fields: Partial<Now>, sources: ReadonlyArray<ReadSource> = []) =>
    frameOf({ ...nowOf(null, sources), ...fields }, CATALOGUE, "2026-08-12")!.nothing
  expect(nothing({})).toBe(true)
  // A count is something waiting.
  expect(nothing({}, SOURCES)).toBe(false)
  // A widget drawn is something waiting.
  expect(frameOf(NOW, CATALOGUE, "2026-08-12")!.nothing).toBe(false)
  // An update that is running, or a press reading its lists, is not a quiet page.
  expect(nothing({ updating: { at: "2026-08-12T09:10:00Z", count: 6 } })).toBe(false)
  expect(nothing({ reading: "2026-08-12T09:00:00Z" })).toBe(false)
})

test("a list's Also waiting words", () => {
  expect([alsoSaid({ waiting: 17, fresh: 0 }), alsoSaid({ waiting: 17, fresh: 3 }), alsoSaid({ waiting: 0, fresh: 3 })])
    .toEqual(["17 waiting", "17 waiting, 3 new", "3 new"])
})
