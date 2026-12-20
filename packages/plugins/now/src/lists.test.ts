/** A PLUGIN'S SEVERAL LISTS on Now: each is known by its key, so an unnamed
 *  list's ids are what they always were and two named lists of one plugin
 *  never meet. */
import { expect, test } from "bun:test"
import { CATALOGUE } from "@olai/widgets"

import { cellOf } from "./frame.ts"
import type { ReadSource } from "./lines.ts"
import { itemsOf } from "./lookup.ts"
import { fingerprintOf } from "./message.ts"
import { outsideOf } from "./outside.ts"
import { NOTHING_READ, type Now } from "./wire.ts"

const line = { id: "a", label: "put the bin out" }
const HOME: ReadonlyArray<ReadSource> = [
  { plugin: "home", key: "home.bins", said: "Bins", items: [line] },
  { plugin: "home", key: "home.calendar", said: "Calendar", items: [{ ...line, label: "dentist" }] },
]

test("an unnamed list's run ids are the plugin's name and the item's id, as before", () => {
  expect([...itemsOf([{ key: "journal", said: "Agenda", items: [line] }]).keys()]).toEqual(["journal:a"])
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
  const updated: NonNullable<Now["updated"]> = { widgets: [{ kind: "focus", width: "full", data: { id: "home.bins:a", why: "Tonight." } }], at: "2026-08-12T09:00:00Z", count: 2 }
  // What the update was given is the server's; the cell reads it, no reader is sent it.
  const now: Now = { ...NOTHING_READ, agent: { engine: "claude", name: "Claude Code" }, updated, ...cellOf(HOME, { ...updated, known: ["home.bins:a", "home.calendar:a"] }, CATALOGUE, "2026-08-12") }
  expect(outsideOf(now, CATALOGUE, "2026-08-12", null, []).waiting).toEqual([
    { key: "home.calendar", source: "Calendar", waiting: 1, new: 0, said: "1 waiting" },
  ])
})
