import { expect, test } from "bun:test"

import { windowStart } from "./window.ts"

const kinds = (all: Record<string, string>) => (key: string) => all[key]

test("a kept chat's window opens on the message above the tail of a sort", () => {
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
