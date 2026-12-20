import { expect, test } from "bun:test"
import { claims, type Claim } from "./kinds.ts"

const claim = (kind: string, exts: Claim["exts"]): Claim => ({
  kind, exts, holds: "text", kept: false, fetched: false, noun: "file", article: "a",
})

test("claims copy their input and separate hosts' snapshots", () => {
  const exts: [string, ...string[]] = [".first"]
  const input = claim("one", exts)
  const one = claims([input])
  const two = claims([claim("two", [".second"])])
  exts.push(".later")
  expect(one.byKind.get("one")?.exts).toEqual([".first"])
  expect(one.folded.get(".first")).toBe("one")
  expect(one.folded.has(".later")).toBe(false)
  expect(two.byKind.has("one")).toBe(false)
})

test("claims refuse duplicate owners and suffixes, including within one claim", () => {
  expect(() => claims([claim("one", [".first"]), claim("one", [".second"])])).toThrow("second claim")
  expect(() => claims([claim("one", [".first"]), claim("two", [".first"])])).toThrow("overlapping")
  expect(() => claims([claim("one", [".first", ".first"])])).toThrow("overlapping")
})

test("suffix overlap is refused in either registration order", () => {
  const short = claim("short", [".first"])
  const long = claim("long", [".nested.first"])
  expect(() => claims([short, long])).toThrow("overlapping")
  expect(() => claims([long, short])).toThrow("overlapping")
})

// A SUFFIX IS LOOKED UP IN LOWER CASE, so that is how two are compared: `.MD`
// beside `.md` is one suffix claimed twice, whoever claims it and in whichever
// order. Compared as written, the second would be accepted and would quietly
// take every file of the first.
test("suffixes that differ only in capitals overlap, between claims and within one", () => {
  expect(() => claims([claim("one", [".first"]), claim("two", [".FIRST"])])).toThrow("overlapping")
  expect(() => claims([claim("two", [".First"]), claim("one", [".first"])])).toThrow("overlapping")
  expect(() => claims([claim("one", [".first", ".FIRST"])])).toThrow("overlapping")
  expect(() => claims([claim("short", [".first"]), claim("long", [".Nested.FIRST"])])).toThrow("overlapping")
  expect(() => claims([claim("long", [".NESTED.first"]), claim("short", [".First"])])).toThrow("overlapping")
  // ...and a suffix registered in capitals is held, and found, in lower case,
  // while the claim keeps the spelling a new file is minted with.
  const table = claims([claim("one", [".First"])])
  expect([...table.folded]).toEqual([[".first", "one"]])
  expect(table.byKind.get("one")?.exts).toEqual([".First"])
})

test("empty claims form an empty snapshot and malformed suffixes are refused", () => {
  expect(claims([]).byKind.size).toBe(0)
  for (const suffix of ["", ".", "first", ".a/b", ".a\\b", ".two words"]) {
    expect(() => claims([claim("one", [suffix])])).toThrow("invalid suffix")
  }
})
