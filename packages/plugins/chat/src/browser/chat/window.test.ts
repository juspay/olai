import { expect, test } from "bun:test"

import { decideWindow, windowStart } from "./window.ts"

const kinds = (all: Record<string, string>) => (key: string) => all[key]

test("a kept chat's window opens on the message above the tail of an update", () => {
  const all = { s1: "user", a1: "agent", a2: "agent", s2: "user", a3: "agent" }
  // A window of two would open on the answer to s2; it opens on s2 instead.
  expect(windowStart(["s1", "a1", "a2", "s2", "a3"], 2, true, kinds(all))).toBe("s2")
})

test("a person's message is where it stops, and an ordinary chat is not moved", () => {
  const all = { p1: "user", a1: "agent", a2: "agent" }
  expect(windowStart(["p1", "a1", "a2"], 1, true, kinds(all))).toBe("p1")
  expect(windowStart(["p1", "a1", "a2"], 1, false, kinds(all))).toBe("a2")
})

test("a conversation shorter than the window begins at the first row", () => {
  expect(windowStart(["s1", "a1"], 20, true, kinds({ s1: "user", a1: "agent" }))).toBe(null)
})

test("the roster saying kept after the rows arrived opens the window on a message", () => {
  const keys = ["p1", "a1", "s2", "a3"]
  const all = { p1: "user", a1: "agent", s2: "user", a3: "agent" }
  const ordinary = decideWindow(undefined, undefined, keys, 2, false, kinds(all))
  expect(ordinary).toEqual({ key: "s2", kept: false })
  expect(decideWindow(ordinary, undefined, keys, 2, true, kinds(all))).toEqual({ key: "s2", kept: true })
  // ...and a tail that began inside an update is moved back to its message.
  const later = ["p1", "s1", "a1", "a2"]
  const tail = decideWindow(undefined, undefined, later, 2, false, kinds({ ...all, s1: "user", a2: "agent" }))
  expect(tail).toEqual({ key: "a1", kept: false })
  expect(decideWindow(tail, undefined, later, 2, true, kinds({ ...all, s1: "user", a2: "agent" }))).toEqual({ key: "s1", kept: true })
})

test("the same answer twice is the same value", () => {
  const keys = ["p1", "a1", "a2"]
  const answer = decideWindow(undefined, undefined, keys, 1, true, kinds({ p1: "user", a1: "agent", a2: "agent" }))
  expect(decideWindow(answer, undefined, keys, 1, true, kinds({ p1: "user", a1: "agent", a2: "agent" }))).toBe(answer)
})

test("a door's move is never undone", () => {
  const keys = ["p1", "a1", "a2"]
  const door = { key: null as string | null }
  const moved = decideWindow(undefined, door, keys, 1, true, kinds({ p1: "user", a1: "agent", a2: "agent" }))
  expect(moved).toEqual({ key: null, kept: true })
  // The door's own key is still what `moved` holds, so the next answer keeps it.
  expect(decideWindow(moved, door, keys, 1, false, kinds({ p1: "user", a1: "agent", a2: "agent" }))).toEqual({ key: null, kept: false })
})
