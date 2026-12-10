import { describe, expect, test } from "bun:test"

import { CATALOGUE } from "./catalogue.ts"
import { accept, CAPS, type Catalogue, type Draft, type Item, type Lookup, placedOf, rowsOf, sentenceOf, shownOf, toolsOf } from "./kit.ts"
import { DRAWINGS } from "./solid/catalogue.ts"
import { drawnBadge, badge } from "./testlib/badge.ts"
import type { FocusView } from "./focus/model.ts"
import type { TallyView } from "./tally/model.ts"
import type { TimelineView } from "./timeline/model.ts"

const ITEMS: ReadonlyArray<Item> = [
  { id: "a", label: "order the worktop", source: "Agenda", tone: "alarm", at: "2026-08-09" },
  { id: "b", label: "measure the alcove", source: "Agenda", tone: "quiet", at: "2026-08-12" },
  { id: "c", label: "Alice", detail: "cabinets", source: "Letters", at: "2026-08-14" },
  { id: "d", label: "kitchen", source: "Errands" },
  ...Array.from({ length: 30 }, (_, n) => ({ id: `n${n}`, label: `row ${n}`, source: "Agenda" })),
]
const lookupOver = (items: ReadonlyArray<Item>): Lookup => ({
  item: (id) => items.find((one) => one.id === id),
  waiting: (source) => {
    const count = items.filter((one) => one.source === source).length
    return count === 0 && !["Agenda", "Letters", "Errands"].includes(source) ? undefined : count
  },
  today: "2026-08-12",
})
const LOOKUP = lookupOver(ITEMS)

/** One call; the draft it answers with, or the refusal, with the draft handed
 *  in asserted untouched. */
const call = (draft: Draft, kind: string, raw: unknown, catalogue: Catalogue = CATALOGUE, lookup = LOOKUP) => {
  const before = JSON.stringify(draft)
  const answer = accept(catalogue, draft, kind, raw, lookup)
  expect(JSON.stringify(draft)).toBe(before)
  return answer
}
const refused = (draft: Draft, kind: string, raw: unknown, said: RegExp) => {
  const answer = call(draft, kind, raw)
  expect(answer.ok).toBe(false)
  if (!answer.ok) expect(answer.refused).toMatch(said)
}
const draftOf = (...calls: ReadonlyArray<readonly [string, unknown]>): Draft =>
  calls.reduce<Draft>((draft, [kind, raw]) => {
    const answer = call(draft, kind, raw)
    if (!answer.ok) throw new Error(answer.refused)
    return answer.draft
  }, [])

describe("every sentence the agent writes", () => {
  test.each([
    ["", /empty/],
    ["x".repeat(241), /longer than 240/],
    ["two\nlines", /one line/],
    ["a <b>bold</b> claim", /markup/],
    ["see https://olai.example.com", /address/],
    ["write to alice@example.com", /address/],
    ["www.example.com has it", /address/],
    ["call 5551234567 now", /seven or more digits/],
  ])("refuses %j", (text, said) => refused([], "headline", { text }, said))
  test("accepts plain words at the limit", () => {
    expect(call([], "headline", { text: "x".repeat(240) }).ok).toBe(true)
  })
})

describe("headline", () => {
  test("is accepted once, full width by default", () => {
    const draft = draftOf(["headline", { text: "The worktop is late." }])
    expect(draft).toEqual([{ kind: "headline", width: "full", data: { text: "The worktop is late." } }])
    refused(draft, "headline", { text: "Again." }, /already has its headline/)
  })
})

describe("focus", () => {
  test("takes an id and a reason, at most two", () => {
    const draft = draftOf(["focus", { id: "a", why: "The fitters need it." }], ["focus", { id: "b", why: "Today." }])
    expect(draft.map((one) => one.data)).toEqual([{ id: "a", why: "The fitters need it." }, { id: "b", why: "Today." }])
    refused(draft, "focus", { id: "c", why: "Also." }, /at most 2 focus/)
  })
  test("refuses an id nobody handed out, and a bad reason", () => {
    refused([], "focus", { id: "zz", why: "x" }, /no item "zz"/)
    refused([], "focus", { id: "a", why: "y".repeat(141) }, /reason is longer than 140/)
    refused([], "focus", { id: "a" }, /does not have the fields/)
  })
})

describe("list", () => {
  test("takes one to eight items with optional reasons and title", () => {
    const draft = draftOf(["list", { title: "Then", items: [{ id: "a", why: "late" }, { id: "b" }], width: "half" }])
    expect(draft[0]).toEqual({ kind: "list", width: "half", data: { title: "Then", items: [{ id: "a", why: "late" }, { id: "b" }] } })
  })
  test("refuses none, nine, a repeat, a stranger, a long title and a bad reason", () => {
    refused([], "list", { items: [] }, /at least 1 items/)
    refused([], "list", { items: Array.from({ length: 9 }, (_, n) => ({ id: `n${n}` })) }, /at most 8 items/)
    refused([], "list", { items: [{ id: "a" }, { id: "a" }] }, /twice/)
    refused([], "list", { items: [{ id: "q" }] }, /no item "q"/)
    refused([], "list", { title: "t".repeat(41), items: [{ id: "a" }] }, /title is longer than 40/)
    refused([], "list", { items: [{ id: "a", why: "see www.example.com" }] }, /address/)
    refused([], "list", { items: [{ id: "a" }], width: "third" }, /does not have the fields/)
  })
})

describe("timeline", () => {
  test("refuses an item with no time and more than twelve", () => {
    refused([], "timeline", { ids: ["a", "d"] }, /"d" has no time/)
    refused([], "timeline", { ids: Array.from({ length: 13 }, (_, n) => `n${n}`) }, /at most 12/)
  })
  test("hands the host's items over in time order, on one line of time around today", () => {
    const draft = draftOf(["timeline", { ids: ["c", "b", "a"] }])
    const [shown] = shownOf(CATALOGUE, draft, LOOKUP)
    const view = shown!.view as TimelineView
    expect(view.line.rungs.map((rung) => [rung.felt.standing, rung.rows.map((row) => row.kind === "now" ? "now" : row.item.id)]))
      .toEqual([["late", ["a"]], ["today", ["now", "b"]], ["ahead", ["c"]]])
  })
})

describe("tally", () => {
  test("takes two to four tiles over ids or a source", () => {
    const draft = draftOf(["tally", { tiles: [{ title: "Kitchen", ids: ["a", "b"] }, { source: "Letters" }] }])
    expect(draft[0]!.data).toEqual({ tiles: [{ title: "Kitchen", ids: ["a", "b"] }, { source: "Letters" }] })
  })
  test("a tile over items that are all late wears the alarm ink; a mixed tile, a tile left with none and a tile over a list wear none", () => {
    const draft = draftOf(["tally", { tiles: [{ title: "late", ids: ["a"] }, { title: "mixed", ids: ["a", "b"] }, { source: "Agenda" }] }])
    expect((shownOf(CATALOGUE, draft, LOOKUP)[0]!.view as TallyView).tiles).toEqual([
      { count: 1, caption: "late", tone: "alarm" },
      { count: 2, caption: "mixed" },
      { count: 32, caption: "Agenda" },
    ])
    const later = lookupOver(ITEMS.filter((item) => item.id !== "a"))
    const left = draftOf(["tally", { tiles: [{ title: "late", ids: ["a"] }, { source: "Agenda" }] }])
    expect((shownOf(CATALOGUE, left, later)[0]!.view as TallyView).tiles).toEqual([{ count: 0, caption: "late" }, { count: 31, caption: "Agenda" }])
  })
  test("refuses one tile, five, an unknown source, an empty tile and a bad caption", () => {
    refused([], "tally", { tiles: [{ source: "Letters" }] }, /at least 2 tiles/)
    refused([], "tally", { tiles: Array.from({ length: 5 }, () => ({ source: "Letters" })) }, /at most 4 tiles/)
    refused([], "tally", { tiles: [{ source: "Letters" }, { source: "Weather" }] }, /no source called "Weather"/)
    refused([], "tally", { tiles: [{ source: "Letters" }, { title: "None", ids: [] }] }, /at least 1 ids/)
    refused([], "tally", { tiles: [{ source: "Letters" }, { title: "<i>", ids: ["a"] }] }, /markup/)
    refused([], "tally", { tiles: [{ source: "Letters", title: "see www.example.com" }, { source: "Agenda" }] }, /address/)
  })
})

describe("the draft as a whole", () => {
  test("refuses a kind the catalogue does not hold", () => {
    refused([], "weather", {}, /no widget called weather/)
  })
  test(`holds at most ${CAPS.widgets} widgets`, () => {
    const draft = draftOf(...Array.from({ length: CAPS.widgets }, (_, n) => ["list", { items: [{ id: `n${n}` }] }] as const))
    expect(draft).toHaveLength(CAPS.widgets)
    refused(draft, "list", { items: [{ id: "a" }] }, /at most 8 widgets/)
  })
  test(`places at most ${CAPS.placed} items`, () => {
    const eight = (from: number) => ({ items: Array.from({ length: 8 }, (_, n) => ({ id: `n${from + n}` })) })
    const draft = draftOf(["list", eight(0)], ["list", eight(8)], ["list", eight(16)])
    refused(draft, "focus", { id: "a", why: "first" }, /at most 24 items/)
    expect(call(draft, "headline", { text: "Places nothing." }).ok).toBe(true)
  })
})

describe("a stored dashboard drawn over a later lookup", () => {
  const draft = draftOf(
    ["headline", { text: "The worktop is late." }],
    ["focus", { id: "a", why: "first" }],
    ["list", { items: [{ id: "a", why: "again" }, { id: "b" }] }],
    ["tally", { tiles: [{ title: "Kitchen", ids: ["a", "b"] }, { source: "Agenda" }, { source: "Letters", title: "unread letters" }] }],
  )
  test("a line gone leaves its widgets, an emptied widget is absent, a tally recounts", () => {
    const later = lookupOver(ITEMS.filter((item) => item.id !== "a"))
    const shown = shownOf(CATALOGUE, draft, later)
    expect(shown.map((one) => one.kind)).toEqual(["headline", "list", "tally"])
    expect((shown[1]!.view as { lines: ReadonlyArray<{ item: Item }> }).lines.map((line) => line.item.id)).toEqual(["b"])
    expect(shown[2]!.view).toEqual({ tiles: [{ count: 1, caption: "Kitchen" }, { count: 31, caption: "Agenda" }, { count: 1, caption: "unread letters" }] })
  })
  test("each item is placed once, in the order it first appears", () => {
    expect(placedOf(shownOf(CATALOGUE, draft, LOOKUP))).toEqual(["a", "b"])
  })
  test("a tile over a list the host no longer has is gone, and a tally with none left is absent", () => {
    const tally = draftOf(["tally", { tiles: [{ source: "Agenda" }, { source: "Letters" }] }])
    const noLetters = lookupOver(ITEMS.filter((item) => item.source !== "Letters"))
    const onlyAgenda: Lookup = { ...noLetters, waiting: (source) => source === "Agenda" ? 2 : undefined }
    expect(shownOf(CATALOGUE, tally, onlyAgenda)[0]!.view).toEqual({ tiles: [{ count: 2, caption: "Agenda" }] })
    expect(shownOf(CATALOGUE, tally, { ...noLetters, waiting: () => undefined })).toEqual([])
  })
  test("a kind the catalogue does not hold, or data its widget cannot read, is absent", () => {
    const odd: Draft = [{ kind: "weather", width: "full", data: {} }, { kind: "focus", width: "full", data: { id: 3 } }]
    expect(shownOf(CATALOGUE, odd, LOOKUP)).toEqual([])
  })
  test("the page's sentence is the first widget supplying one, and a draft with none has none", () => {
    expect(sentenceOf(CATALOGUE, draft, LOOKUP)).toBe("The worktop is late.")
    const wordless = draftOf(["focus", { id: "a", why: "first" }])
    expect(sentenceOf(CATALOGUE, wordless, LOOKUP)).toBeUndefined()
  })
})

test("the rows a sequence of widths makes", () => {
  expect(rowsOf(["full", "half", "half", "half", "full", "half"])).toEqual([[0], [1, 2], [3], [4], [5]])
  expect(rowsOf([])).toEqual([])
})

test("one tool per widget, in the catalogue's order, each taking a width", () => {
  const tools = toolsOf(CATALOGUE)
  expect(tools.map((tool) => tool.name)).toEqual(CATALOGUE.map((widget) => widget.kind))
  for (const tool of tools) expect(Object.keys(tool.input.fields)).toContain("width")
  expect(DRAWINGS.map((drawing) => drawing.kind)).toEqual(CATALOGUE.map((widget) => widget.kind))
})

test("a sixth widget is its own directory handed to the generic parts", () => {
  const catalogue = [...CATALOGUE, badge]
  const drawings = [...DRAWINGS, drawnBadge]
  expect(toolsOf(catalogue).map((tool) => tool.name)).toContain("badge")
  refused([], "badge", { id: "b" }, /no widget called badge/)
  const answer = call([], "badge", { id: "b", width: "half" }, catalogue)
  expect(answer.ok).toBe(true)
  if (!answer.ok) return
  expect(call(answer.draft, "badge", { id: "zz" }, catalogue).ok).toBe(false)
  const shown = shownOf(catalogue, answer.draft, LOOKUP)
  expect(shown).toEqual([{ kind: "badge", width: "half", seat: "main", row: 0, view: { item: ITEMS[1] }, placed: [{ id: "b" }] }])
  const drawing = drawings.find((one) => one.kind === shown[0]!.kind)!
  expect(drawing.Component({ view: shown[0]!.view as never, Link: () => null as never, now: undefined })).toBe("measure the alcove")
})

test("the sixth widget can supply the page's sentence, and the first one to does", () => {
  const catalogue = [...CATALOGUE, badge]
  const said = "The alcove is the last measurement."
  const alone = call([], "badge", { id: "b", said }, catalogue)
  expect(alone.ok).toBe(true)
  if (!alone.ok) return
  expect(sentenceOf(catalogue, alone.draft, LOOKUP)).toBe(said)
  const both = call(draftOf(["headline", { text: "The worktop is late." }]), "badge", { id: "b", said }, catalogue)
  expect(both.ok).toBe(true)
  if (!both.ok) return
  expect(sentenceOf(catalogue, both.draft, LOOKUP)).toBe("The worktop is late.")
  // A widget's sentence is held to the same rule as every other.
  const bad = call([], "badge", { id: "b", said: "see https://olai.example.com" }, catalogue)
  expect(bad.ok).toBe(false)
  if (!bad.ok) expect(bad.refused).toMatch(/address/)
})

test("a day stands across the top, a timeline stands at the side, and a timeline alone takes the main column", () => {
  const day = shownOf(CATALOGUE, draftOf(["day", { ids: ["a", "b"] }]), LOOKUP)[0]!
  expect([day.seat, day.row]).toEqual(["top", undefined])
  const beside = shownOf(CATALOGUE, draftOf(["list", { items: [{ id: "d" }] }], ["timeline", { ids: ["a", "c"] }]), LOOKUP)
  expect(beside.map((one) => [one.kind, one.seat, one.row])).toEqual([["list", "main", 0], ["timeline", "side", undefined]])
  const alone = shownOf(CATALOGUE, draftOf(["timeline", { ids: ["a", "c"] }]), LOOKUP)[0]!
  expect([alone.seat, alone.row]).toEqual(["main", 0])
})

test("two halves share a row, and a half followed by a full one does not", () => {
  const halves = shownOf(CATALOGUE, draftOf(
    ["list", { items: [{ id: "a" }], width: "half" }],
    ["list", { items: [{ id: "b" }], width: "half" }],
    ["list", { items: [{ id: "c" }], width: "half" }],
  ), LOOKUP)
  expect(halves.map((one) => [one.width, one.row])).toEqual([["half", 0], ["half", 0], ["half", 1]])
  const mixed = shownOf(CATALOGUE, draftOf(
    ["list", { items: [{ id: "a" }], width: "half" }],
    ["list", { items: [{ id: "b" }] }],
  ), LOOKUP)
  expect(mixed.map((one) => [one.width, one.row])).toEqual([["half", 0], ["full", 1]])
})

test("of two focus widgets the first is First and the second Then; with the first gone the one left is First", () => {
  const draft = draftOf(["focus", { id: "a", why: "Late." }], ["focus", { id: "b", why: "Today." }])
  // The view is the focus widget's own, which this case is about.
  const capOf = (one: { readonly view: unknown }): FocusView["cap"] => (one.view as FocusView).cap
  expect(shownOf(CATALOGUE, draft, LOOKUP).map(capOf)).toEqual(["First", "Then"])
  const withoutFirst = lookupOver(ITEMS.filter((item) => item.id !== "a"))
  expect(shownOf(CATALOGUE, draft, withoutFirst).map(capOf)).toEqual(["First"])
})
