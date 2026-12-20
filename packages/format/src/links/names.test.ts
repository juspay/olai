/** Whether a name ends in a claimed suffix, capitals aside — answered by
 *  lookup, held to the walk it replaced — and the index a name is found in. */
import { TEST_CLAIMS, WALK_CLAIMS } from "@olai/format/testlib/claims"
import { expect, test } from "bun:test"

import { hasSuffixWalked, pathsFor } from "../walks.testlib.ts"
import { hasSuffix, namesOf } from "./names.ts"

// The table refuses overlapping suffixes, which is what makes one lookup per
// suffix of the name's last segment the same answer as the walk.
test("a name's suffix is found by lookup exactly as the walk found it", () => {
  for (const table of [TEST_CLAIMS, WALK_CLAIMS]) {
    for (const name of pathsFor(table)) {
      expect({ name, has: hasSuffix(table, name) }).toEqual({ name, has: hasSuffixWalked(table, name) })
    }
  }
})

// TWO FILES THAT DIFFER ONLY IN THEIR SUFFIX'S CAPITALS ARE TWO DOCUMENTS. A
// directory on a file system that tells capitals apart can hold both, and the
// rule that makes each of them a document must not make them one: a path is
// still the whole of a file's identity. They share a NAME, which is what a
// wikilink asks for, and each keeps a place of its own under it.
test("a document in capitals is filed beside its lower-case twin, not over it", () => {
  const names = namesOf(TEST_CLAIMS, ["notes.md", "notes.MD", "art/IMG_1234.JPG"])
  expect([...names.served].sort()).toEqual(["art/IMG_1234.JPG", "notes.MD", "notes.md"])
  expect([...names.documents.get("notes")!].sort()).toEqual(["notes.MD", "notes.md"])
  expect(names.keys.get("notes.md")).toBe("[[notes")
  expect(names.keys.get("notes.MD")).toBe("[[notes")
  // A picture is found by its whole name and is nobody's document.
  expect(names.stems.get("img_1234")).toEqual(["art/IMG_1234.JPG"])
  expect(names.keys.get("art/IMG_1234.JPG")).toBe("[[img_1234.jpg")
  expect(names.documents.has("img_1234")).toBe(false)
})
