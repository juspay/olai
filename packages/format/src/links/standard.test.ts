/** A standard link's file, among the served ones: the path as written first,
 *  then the same path as a document, then the name it spells — and its
 *  fragment, as the file it found lands on it. */
import { TEST_CLAIMS } from "@olai/format/testlib"
import { expect, test } from "bun:test"

import { cut } from "@olai/prose/cut.ts"
import { printAddress } from "../address.ts"
import { namesOf } from "./names.ts"
import { standardAddress } from "./standard.ts"

const SERVED = [
  "almanac.md",
  "trips/ledger.md",
  "trips/almanac.md",
  "notes/plan.md",
  "deep/notes/plan.md",
  "house.olai",
  "art/diagram.svg",
]
const names = namesOf(TEST_CLAIMS, SERVED)

/** Where `href`, written in `from`, lands — printed. */
const lands = (from: string, href: string): string | null => {
  const found = standardAddress(names, TEST_CLAIMS, from, cut(href))
  return found === null ? null : printAddress(found)
}

test("1. the path as written beside the writer wins whenever it names a served file", () => {
  expect(lands("trips/ledger.md", "almanac.md")).toBe("trips/almanac.md")
  expect(lands("trips/ledger.md", "../almanac.md")).toBe("almanac.md")
  expect(lands("deep/x.md", "notes/plan.md")).toBe("deep/notes/plan.md")
  expect(lands("house.olai", "art/diagram.svg")).toBe("art/diagram.svg")
})

test("2. a path with no suffix that names nothing is the same path as a document", () => {
  expect(lands("trips/ledger.md", "almanac")).toBe("trips/almanac.md")
  expect(lands("trips/ledger.md", "../almanac")).toBe("almanac.md")
  expect(lands("x.md", "notes/plan")).toBe("notes/plan.md")
  // That path in that folder, and no namesake below it: `plan` beside a
  // `plan.md` is that `plan.md`, as `[[plan]]` and `plan.md` are.
  const besides = namesOf(TEST_CLAIMS, ["plan.md", "deep/plan.md"])
  const found = standardAddress(besides, TEST_CLAIMS, "x.md", cut("plan"))
  expect(found === null ? null : printAddress(found)).toBe("plan.md")
})

test("3. a path that names nothing is looked up as a wikilink's name is", () => {
  expect(lands("notes/plan.md", "ledger.md")).toBe("trips/ledger.md")
  expect(lands("art/x.md", "plan")).toBe("notes/plan.md")
  expect(lands("trips/ledger.md", "notes/plan.md")).toBe("notes/plan.md")
  expect(lands("x.md", "nowhere.md")).toBeNull()
  expect(lands("x.md", "house")).toBeNull()
})

test("4. a fragment is a heading by its words, a block by its id, and anything else as written", () => {
  expect(lands("x.md", "almanac.md#Diet")).toBe("almanac.md#diet")
  expect(lands("x.md", "almanac.md#Why%20dogs%3F%20(a%20question)")).toBe("almanac.md#why-dogs-a-question")
  expect(lands("x.md", "almanac.md#diet")).toBe("almanac.md#diet")
  expect(lands("x.md", "almanac.md#^fact1")).toBe("almanac.md#%5Efact1")
  expect(lands("x.md", "almanac.md#L12")).toBe("almanac.md#L12")
  expect(lands("x.md", "house.olai#Kitchen")).toBe("house.olai#Kitchen")
  // Any file that is not a Markdown document keeps the fragment written: a
  // link that worked opens what it opened.
  const pages = namesOf(TEST_CLAIMS, ["page.html"])
  const section = standardAddress(pages, TEST_CLAIMS, "notes/x.md", cut("../page.html#Section_One"))
  expect(section === null ? null : printAddress(section)).toBe("page.html#Section_One")
})

test("a link that is not to a file of the directory is not this rule's", () => {
  expect(lands("x.md", "https://example.org/almanac.md")).toBeNull()
  expect(lands("x.md", "/almanac.md")).toBeNull()
  expect(lands("house.olai", "#kitchen")).toBe("#kitchen")
})
