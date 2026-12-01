import { expect, test } from "bun:test"

import { partOf } from "./section.ts"

const DOG = [
  "Dogs are loyal.",
  "",
  "## Diet",
  "",
  "Meat, mostly. ^fact1",
  "",
  "### Treats",
  "",
  "- a bone",
  "- cheese ^item-1",
  "",
  "## Diet",
  "",
  "The second diet.",
  "",
  "# Walks",
  "",
  "> Twice a day.",
  "",
  "^walks",
].join("\n")

const shown = (fragments: ReadonlyArray<string>): string | null => {
  const part = partOf(DOG, fragments)
  return part.kind === "shown" ? part.text : null
}

test("with no heading or block named, the embed shows the whole note", () => {
  expect(shown([])).toBe(DOG)
  expect(shown([""])).toBe(DOG)
})

test("a heading shows from it to just before the next heading of its level or higher", () => {
  expect(shown(["Diet"])).toBe("## Diet\n\nMeat, mostly. ^fact1\n\n### Treats\n\n- a bone\n- cheese ^item-1")
  expect(shown(["Treats"])).toBe("### Treats\n\n- a bone\n- cheese ^item-1")
  expect(shown(["Walks"])).toBe("# Walks\n\n> Twice a day.\n\n^walks")
})

test("a heading is found as a link to it lands: by its words' slug, a repeat by its number", () => {
  expect(shown(["diet"])).toBe(shown(["Diet"]))
  expect(shown(["Diet 1"])).toBe("## Diet\n\nThe second diet.")
  expect(shown(["Walks", "Diet"])).toBe(shown(["Diet"]))
})

test("a block id shows the block that carries it: a paragraph, an item, or the block above a lone id", () => {
  expect(shown(["^fact1"])).toBe("Meat, mostly. ^fact1")
  expect(shown(["^item-1"])).toBe("- cheese ^item-1")
  expect(shown(["^walks"])).toBe("> Twice a day.")
})

test("a heading or a block that is not there is missing, never the whole note", () => {
  expect(partOf(DOG, ["Sleep"])).toEqual({ kind: "missing" })
  expect(partOf(DOG, ["^nowhere"])).toEqual({ kind: "missing" })
  expect(partOf(DOG, ["!!!"])).toEqual({ kind: "missing" })
})

test("a heading inside a quote shows the whole quote that holds it", () => {
  const quoted = "Before.\n\n> ## Inside\n> words\n\nAfter."
  const part = partOf(quoted, ["Inside"])
  expect(part).toEqual({ kind: "shown", text: "> ## Inside\n> words" })
})
