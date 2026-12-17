import { expect, test } from "bun:test"

import { ASLEEP_DRAWN, chatsList, nextNeeding } from "./chats-order.ts"
import type { Row, Standing } from "./roster.ts"

const row = (id: string, standing: Standing, over: Partial<Row> = {}): Row => ({
  id, kind: "node", file: "a.olai", title: id, engine: "one", session: id, memory: 0, waiting: 0, standing,
  said: null, seen: null, unread: false, sleeps: false, sleep: null, ...over,
}) as Row
const ids = (rows: ReadonlyArray<Row>) => rows.map((one) => one.id)
const titled = (one: Row) => one.title

test("seated chats come in their groups: needs you, working, then idle, by name inside each group", () => {
  const list = chatsList([
    row("b", "working", { title: "beds" }),
    row("a", "needs-you", { title: "Attic" }),
    row("c", "gone", { title: "cabinets" }),
    row("z", "idle", { title: "Zinc" }),
    row("k", "waking", { title: "Kitchen" }),
    row("s", "asleep", { title: "aardvark" }),
  ], titled)
  expect(list.groups.map((one) => [one.key, one.said, ids(one.rows)])).toEqual([
    ["needs-you", "Needs you", ["a"]],
    ["working", "Working", ["b", "k"]],
    ["idle", "Idle", ["c", "z"]],
  ])
  expect(ids(list.seated)).toEqual(["a", "b", "k", "c", "z"])
})

test("a change of standing moves a chat to its group", () => {
  const before = [
    row("a", "idle", { title: "Attic" }),
    row("b", "idle", { title: "beds" }),
    row("c", "idle", { title: "cabinets" }),
  ]
  const after = [
    row("a", "idle", { title: "Attic" }),
    row("b", "needs-you", { title: "beds" }),
    row("c", "working", { title: "cabinets" }),
  ]
  expect(ids(chatsList(before, titled).seated)).toEqual(["a", "b", "c"])
  expect(ids(chatsList(after, titled).seated)).toEqual(["b", "c", "a"])
  expect(chatsList(after, titled).groups.map((one) => one.key)).toEqual(["needs-you", "working", "idle"])
})

test("an empty group is not listed", () => {
  const list = chatsList([row("a", "idle", { title: "Attic" })], titled)
  expect(list.groups.map((one) => one.key)).toEqual(["idle"])
})

test("the rest are folded newest first, ten drawn and all counted", () => {
  const sleeping = Array.from({ length: 12 }, (_, i) =>
    row(`s${i}`, "asleep", { said: { text: "", at: `2026-01-${String(i + 1).padStart(2, "0")}T00:00:00Z` } }))
  const list = chatsList([...sleeping, row("u", "unbound"), row("a", "idle")], titled)
  expect(list.asleepCount).toBe(13)
  expect(list.asleep.length).toBe(ASLEEP_DRAWN)
  expect(list.asleep[0]?.id).toBe("s11")
  expect(ids(list.seated)).toEqual(["a"])
})

test.each([
  // [what, which of eleven sleeping rows (newest first) are unread, whether the seated row is, expected]
  ["none", [], false, 0],
  ["some", [0, 3], false, 2],
  ["all", [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], false, 11],
  ["one past the tenth drawn", [10], false, 1],
  ["a seated unread row is the row's to say, not the line's", [], true, 0],
] as const)("the folded line counts its unread chats: %s", (_, unread, seatedUnread, expected) => {
  const sleeping = Array.from({ length: 11 }, (_, i) => row(`s${i}`, "asleep", {
    said: { text: "", at: `2026-01-${String(11 - i).padStart(2, "0")}T00:00:00Z` },
    unread: (unread as ReadonlyArray<number>).includes(i),
  }))
  const list = chatsList([...sleeping, row("a", "idle", { unread: seatedUnread })], titled)
  expect(ids(list.asleep)).not.toContain("s10")
  expect(list.asleepUnread).toBe(expected)
})

test("the next chat that needs you walks the list's grouped order, wrapping", () => {
  const list = chatsList([
    row("w", "working", { title: "aardvark" }),
    row("n2", "needs-you", { title: "Nails" }),
    row("n1", "needs-you", { title: "Attic" }),
    row("i", "idle", { title: "zinc" }),
  ], titled)
  expect(ids(list.seated)).toEqual(["n1", "n2", "w", "i"])
  expect(nextNeeding(list.seated, undefined)?.id).toBe("n1")
  expect(nextNeeding(list.seated, "n1")?.id).toBe("n2")
  expect(nextNeeding(list.seated, "n2")?.id).toBe("n1")
  expect(nextNeeding(list.seated, "w")?.id).toBe("n1")
  expect(nextNeeding(list.seated, "i")?.id).toBe("n1")
  expect(nextNeeding(list.seated, "elsewhere")?.id).toBe("n1")
  // THE ONLY ONE WAITING, in front, is its own next.
  expect(nextNeeding([row("a", "needs-you"), row("b", "idle")], "a")?.id).toBe("a")
  // NONE WAITING: nothing.
  expect(nextNeeding([row("a", "idle"), row("b", "gone")], "a")).toBeUndefined()
})
