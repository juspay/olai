/** A PLUGIN'S SEVERAL LISTS on Now: each is known by its key, so an unnamed
 *  list's ids are what they always were and two named lists of one plugin
 *  never meet. */
import { expect, test } from "bun:test"
import { CATALOGUE } from "@olai/widgets"

import { itemsOf } from "./lookup.ts"
import { fingerprintOf } from "./message.ts"
import { outsideOf } from "./outside.ts"
import { NOTHING_READ, type Source } from "./wire.ts"

const line = { id: "a", label: "put the bin out" }
const HOME: ReadonlyArray<Source> = [
  { plugin: "home", key: "home.bins", said: "Bins", items: [line] },
  { plugin: "home", key: "home.calendar", said: "Calendar", items: [{ ...line, label: "dentist" }] },
]

test("an unnamed list's run ids are the plugin's name and the item's id, as before", () => {
  expect([...itemsOf([{ plugin: "journal", key: "journal", said: "Agenda", items: [line] }]).keys()]).toEqual(["journal:a"])
})

test("two lists of one plugin holding the same item id do not collide", () => {
  const items = itemsOf(HOME)
  expect([...items.keys()]).toEqual(["home.bins:a", "home.calendar:a"])
  expect(items.get("home.calendar:a")?.source).toBe("Calendar")
})

test("the fingerprint tells the two lists apart", () => {
  const items = [line]
  expect(fingerprintOf([{ key: "home.bins", said: "Bins", items }, { key: "home.calendar", said: "Calendar", items: [] }]))
    .not.toBe(fingerprintOf([{ key: "home.bins", said: "Bins", items: [] }, { key: "home.calendar", said: "Calendar", items }]))
})

test("the fingerprint moves when only a body does, and holds none of a line's words", () => {
  const said = (body: string) => fingerprintOf([{ key: "home.bins", said: "Bins", items: [{ ...line, body }] }])
  expect(said("The lorry comes at seven.")).not.toBe(said("The lorry comes at eight."))
  expect(said("The lorry comes at seven.")).toMatch(/^[0-9a-f]{64}$/)
})

test("the outside reading counts each list under its own heading", () => {
  const now = {
    ...NOTHING_READ, read: true, sources: HOME, agent: { engine: "claude", name: "Claude Code" },
    sorted: { widgets: [{ kind: "focus", width: "full" as const, data: { id: "home.bins:a", why: "Tonight." } }], at: "2026-08-12T09:00:00Z", known: ["home.bins:a", "home.calendar:a"], count: 2 },
  }
  expect(outsideOf(now, CATALOGUE, "2026-08-12", null).waiting).toEqual([{ source: "Calendar", count: 1, answers: 0, new: 0 }])
})
