/** A standard link's file, among the served ones: the path as written first,
 *  then the same path as a document, then the name it spells — and its
 *  fragment, as the file it found lands on it. */
import { TEST_CLAIMS } from "@olai/format/testlib"
import { expect, test } from "bun:test"

import { cut } from "@olai/prose/cut.ts"
import { printAddress } from "../address.ts"
import { namesOf } from "./names.ts"
import { standardAddress } from "./standard.ts"
import { WALK_CLAIMS } from "@olai/format/testlib/claims"
import { documentSuffixesWalked } from "../walks.testlib.ts"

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

// ...AND THE DOCUMENT THERE IS FOUND WHATEVER CAPITALS ITS SUFFIX IS WRITTEN
// IN: `[x](UPPER)` beside an `UPPER.MD` is that file. Step 2 is about a PATH —
// that folder and no other — so a same-named file elsewhere is not taken for
// it, and the suffix as the table writes it still comes first.
test("2. a path with no suffix finds the document there in any capitals", () => {
  const found = (served: ReadonlyArray<string>, from: string, href: string): string | null => {
    const address = standardAddress(namesOf(TEST_CLAIMS, served), TEST_CLAIMS, from, cut(href))
    return address === null ? null : printAddress(address)
  }
  expect(found(["notes/UPPER.MD", "notes/pointer.md"], "notes/pointer.md", "UPPER")).toBe("notes/UPPER.MD")
  expect(found(["notes/UPPER.MD", "other/UPPER.md", "pointer.md"], "pointer.md", "notes/UPPER")).toBe("notes/UPPER.MD")
  expect(found(["notes/UPPER.MD", "notes/UPPER.md", "notes/pointer.md"], "notes/pointer.md", "UPPER")).toBe("notes/UPPER.md")
  // The path as written still wins outright, and it is written with capitals.
  expect(found(["notes/UPPER.MD", "notes/pointer.md"], "notes/pointer.md", "UPPER.MD")).toBe("notes/UPPER.MD")
})

test("a link that is not to a file of the directory is not this rule's", () => {
  expect(lands("x.md", "https://example.org/almanac.md")).toBeNull()
  expect(lands("x.md", "/almanac.md")).toBeNull()
  expect(lands("house.olai", "#kitchen")).toBe("#kitchen")
})

// A PATH WITH NO SUFFIX IS TRIED AS A DOCUMENT under each prose suffix, in
// table order — the list the lookup now reads off the table rather than
// walking it. Held to the walk over both tables: a name served under every
// prose suffix lands on the first, and one served under only the last lands
// there.
test("a bare path is tried under the prose suffixes in table order, as the walk tried them", () => {
  for (const table of [TEST_CLAIMS, WALK_CLAIMS]) {
    const prose = documentSuffixesWalked(table)
    expect(prose.length).toBeGreaterThan(0)
    const served = [...prose.map((ext) => `every${ext}`), `last${prose.at(-1)!}`]
    const index = namesOf(table, served)
    const found = (href: string): string | null => {
      const address = standardAddress(index, table, "", cut(href))
      return address === null ? null : printAddress(address)
    }
    expect(found(`every${prose[0]!}`)).not.toBeNull()
    expect(found("every")).toBe(found(`every${prose[0]!}`))
    expect(found(`last${prose.at(-1)!}`)).not.toBeNull()
    expect(found("last")).toBe(found(`last${prose.at(-1)!}`))
  }
})
