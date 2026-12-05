import { expect, test } from "bun:test"

import { ASLEEP_DRAWN, chatsList, nextNeeding } from "./chats-order.ts"
import type { Row, Standing } from "./roster.ts"

const row = (id: string, standing: Standing, over: Partial<Row> = {}): Row => ({
  id, kind: "node", file: "a.olai", title: id, engine: "one", session: id, memory: 0, waiting: 0, standing,
  said: null, seen: null, unread: false, sleeps: false, sleep: null, ...over,
}) as Row
const ids = (rows: ReadonlyArray<Row>) => rows.map((one) => one.id)
const titled = (one: Row) => one.title

test("every seated chat is listed by the name it shows, case-folded, whatever its standing", () => {
  const list = chatsList([
    row("b", "working", { title: "beds" }),
    row("a", "needs-you", { title: "Attic" }),
    row("c", "gone", { title: "cabinets" }),
    row("z", "idle", { title: "Zinc" }),
    row("s", "asleep", { title: "aardvark" }),
  ], titled)
  expect(ids(list.seated)).toEqual(["a", "b", "c", "z"])
})

test("a change of standing does not move a seated row", () => {
  const before = [row("a", "idle"), row("b", "idle"), row("c", "idle")]
  const after = [row("a", "idle"), row("b", "needs-you"), row("c", "working")]
  expect(ids(chatsList(before, titled).seated)).toEqual(ids(chatsList(after, titled).seated))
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

test("the next chat that needs you follows the one in front, wrapping, in the list's order", () => {
  const list = [row("a", "needs-you"), row("b", "idle"), row("c", "needs-you"), row("d", "working")]
  expect(nextNeeding(list, "a")?.id).toBe("c")
  expect(nextNeeding(list, "c")?.id).toBe("a")
  expect(nextNeeding(list, "d")?.id).toBe("a")
  // WITH NOTHING LISTED IN FRONT, the first that waits.
  expect(nextNeeding(list, undefined)?.id).toBe("a")
  expect(nextNeeding(list, "elsewhere")?.id).toBe("a")
  // THE ONLY ONE WAITING, in front, is its own next.
  expect(nextNeeding([row("a", "needs-you"), row("b", "idle")], "a")?.id).toBe("a")
  // NONE WAITING: nothing.
  expect(nextNeeding([row("a", "idle"), row("b", "gone")], "a")).toBeUndefined()
})
