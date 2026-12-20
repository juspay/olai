/**
 * THE DAY'S ARITHMETIC: which items are pins and which are chips, where each
 * pin stands along the strip and how high, and every way a call is refused.
 */
import { describe, expect, test } from "bun:test"

import { CATALOGUE } from "../catalogue.ts"
import { accept, type Draft, type Item, type Lookup, shownOf } from "../kit.ts"
import { alongOf, DAY_TAG, type DayPin, type DayView } from "./model.ts"

const TODAY = "2026-08-12"

const ITEMS: ReadonlyArray<Item> = [
  { id: "morning", label: "measure the alcove", source: "Agenda", at: `${TODAY}T09:00` },
  { id: "half-past", label: "the electrician rings back", source: "Calendar", at: `${TODAY}T09:30` },
  { id: "ten", label: "plans with carol", source: "Calendar", at: `${TODAY}T10:00` },
  { id: "half-ten", label: "call bob about the quote", source: "Calendar", at: `${TODAY}T10:30` },
  { id: "eleven", label: "site visit", source: "Calendar", at: `${TODAY}T11:00` },
  { id: "midday", label: "lunch with the joiner", source: "Calendar", at: `${TODAY}T14:00` },
  { id: "afternoon", label: "fitting with the joiner", source: "Calendar", at: `${TODAY}T16:00` },
  { id: "evening", label: "put the bins out", source: "Agenda", at: `${TODAY}T19:30` },
  { id: "dawn", label: "the early van", source: "Calendar", at: `${TODAY}T06:10` },
  { id: "early", label: "deliver the cabinets", source: "Calendar", at: `${TODAY}T05:30` },
  { id: "night", label: "the night bus", source: "Calendar", at: `${TODAY}T22:15` },
  { id: "bare", label: "choose the tiles", source: "Agenda", at: TODAY },
  { id: "late", label: "order the worktop", source: "Agenda", tone: "alarm", at: "2026-08-11" },
  { id: "tomorrow", label: "book the electrician", source: "Agenda", at: "2026-08-13" },
  { id: "timeless", label: "tiles for the kitchen", source: "Errands" },
]
const lookupOver = (items: ReadonlyArray<Item>): Lookup => ({
  item: (id) => items.find((one) => one.id === id),
  waiting: () => undefined,
  today: TODAY,
})
const LOOKUP = lookupOver(ITEMS)

const taken = (ids: ReadonlyArray<string>, lookup: Lookup = LOOKUP): Draft => {
  const answer = accept(CATALOGUE, [], "day", { ids }, lookup)
  if (!answer.ok) throw new Error(answer.refused)
  return answer.draft
}
const viewOf = (ids: ReadonlyArray<string>, lookup: Lookup = LOOKUP): DayView => {
  const [shown] = shownOf(CATALOGUE, taken(ids, lookup), lookup)
  return shown!.view as DayView
}

describe("the day", () => {
  test("a clock time today is a pin and a bare day is a chip; a late item is a chip that says how late, before the others", () => {
    const view = viewOf(["afternoon", "late", "morning", "bare"])
    expect(view.pins.map((pin) => pin.item.id)).toEqual(["morning", "afternoon"])
    expect(view.pins.map((pin) => pin.time)).toEqual(["09:00", "16:00"])
    expect(view.chips.map((chip) => [chip.item.id, chip.late])).toEqual([["late", "1 day late"], ["bare", undefined]])
  })

  test("the strip runs from 07 to 21, and an item outside those hours widens it", () => {
    expect([viewOf(["morning"]).from, viewOf(["morning"]).to]).toEqual([7, 21])
    expect(viewOf(["morning", "early"]).from).toBe(5)
    expect(viewOf(["morning", "night"]).to).toBe(23)
  })

  test("a pin's place is its share of the strip", () => {
    expect(viewOf(["morning"]).pins[0]!.at).toBeCloseTo(2 / 14)
    expect(viewOf(["midday"]).pins[0]!.at).toBeCloseTo(0.5)
  })

  test("two pins close in time stand at different heights, the earlier one higher, and far ones share the lowest", () => {
    const view = viewOf(["afternoon", "half-past", "morning"])
    expect(view.pins.map((pin) => [pin.item.id, pin.lane])).toEqual([["morning", 1], ["half-past", 0], ["afternoon", 0]])
    expect(view.lanes).toBe(2)
  })

  test("five pins half an hour apart stand at five heights, the earliest highest", () => {
    const view = viewOf(["morning", "half-past", "ten", "half-ten", "eleven"])
    expect(view.pins.map((pin) => pin.lane)).toEqual([4, 3, 2, 1, 0])
    expect(view.lanes).toBe(5)
  })

  test("no two pins whose tags could meet share a height, however crowded the day", () => {
    const view = viewOf(["early", "morning", "half-past", "ten", "half-ten", "eleven", "midday", "afternoon", "evening", "night"])
    const span = (pin: DayPin) => pin.flip ? { start: pin.at - DAY_TAG, end: pin.at } : { start: pin.at, end: pin.at + DAY_TAG }
    const meeting = view.pins.flatMap((one, index) => view.pins.slice(index + 1)
      .filter((two) => span(one).start < span(two).end && span(two).start < span(one).end && one.lane === two.lane)
      .map((two) => `${one.item.id} / ${two.item.id}`))
    expect(meeting).toEqual([])
  })

  test("a pin past seven tenths of the strip hangs its tag to the left", () => {
    expect(viewOf(["evening"]).pins[0]!.flip).toBe(true)
    expect(viewOf(["afternoon"]).pins[0]!.flip).toBe(false)
  })

  test("an item of a later day, an item with no time, an unknown id, a repeated id, none and thirteen are each refused in a sentence", () => {
    const refused = (ids: ReadonlyArray<string>, said: RegExp) => {
      const answer = accept(CATALOGUE, [], "day", { ids }, LOOKUP)
      expect(answer.ok).toBe(false)
      if (!answer.ok) expect(answer.refused).toMatch(said)
    }
    refused(["tomorrow"], /later day/)
    refused(["timeless"], /has no time/)
    refused(["zz"], /no item/)
    refused(["morning", "morning"], /twice/)
    refused([], /at least 1/)
    refused(Array.from({ length: 13 }, () => "morning"), /at most 12/)
  })

  test("a page has one day at most", () => {
    const answer = accept(CATALOGUE, taken(["morning"]), "day", { ids: ["bare"] }, LOOKUP)
    expect(answer.ok).toBe(false)
    if (!answer.ok) expect(answer.refused).toMatch(/already has its day/)
  })

  test("an item dealt with leaves the day, and a day with nothing left is not drawn", () => {
    const draft = taken(["morning", "bare"])
    const later = lookupOver(ITEMS.filter((item) => item.id !== "bare"))
    expect((shownOf(CATALOGUE, draft, later)[0]!.view as DayView).pins.map((pin) => pin.item.id)).toEqual(["morning"])
    const emptied = lookupOver([])
    expect(shownOf(CATALOGUE, draft, emptied)).toEqual([])
  })

  test("the strip says its heading, every second hour from its first, and how wide a tag is", () => {
    const view = viewOf(["morning"])
    expect(view.title).toBe("Today")
    expect(view.hours.map((hour) => hour.label)).toEqual(["07", "09", "11", "13", "15", "17", "19", "21"])
    expect(view.hours[0]!.at).toBe(0)
    expect(view.hours.at(-1)!.at).toBe(1)
    expect(view.tag).toBe(DAY_TAG)
    // An item at 06:10 widens the strip, and the labels start there.
    expect(viewOf(["dawn"]).hours.map((hour) => hour.label)).toEqual(["06", "08", "10", "12", "14", "16", "18", "20"])
  })

  test("where a clock stands on a strip", () => {
    expect(alongOf("14:00", { from: 7, to: 21 })).toBeCloseTo(0.5)
    expect(alongOf("06:00", { from: 7, to: 21 })).toBeUndefined()
    expect(alongOf("25:00", { from: 7, to: 21 })).toBeUndefined()
    expect(alongOf("soon", { from: 7, to: 21 })).toBeUndefined()
  })
})
