import { expect, test } from "bun:test"
import { joined } from "./phrase.ts"

test("a phrase at the start of a field takes no space", () => {
  expect(joined("", "hello there")).toBe("hello there")
})

test("a phrase after a word takes one space", () => {
  expect(joined("buy", "milk")).toBe(" milk")
  expect(joined("ends with a full stop.", "Next")).toBe(" Next")
})

test("a phrase after whitespace or an opening bracket or quote takes none", () => {
  for (const before of ["buy ", "line\n", "tab\t", "call (", "list [", "set {", 'said "', "it's '", "“", "‘", "«"]) {
    expect(joined(before, "milk")).toBe("milk")
  }
})

test("the recogniser's own whitespace is trimmed and nothing else changes", () => {
  expect(joined("buy", "  oat milk ")).toBe(" oat milk")
  expect(joined("", " lower case, no stop")).toBe("lower case, no stop")
})

test("an empty phrase types nothing", () => {
  expect(joined("buy", "   ")).toBe("")
})
