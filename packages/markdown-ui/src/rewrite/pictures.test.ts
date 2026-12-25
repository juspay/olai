/**
 * Where a plain picture is fetched from, as a table: the file, the revision
 * the directory holds it at, the address it last had, and what it should be.
 * The page redraws a picture only when the answer is not the address it last
 * had, so the rows where the two agree are the ones that must stay still.
 */
import { mediaHref } from "@olai/surface"
import { expect, test } from "bun:test"

import { plainAddress } from "./pictures.ts"

const FILE = "art/live.svg"

test("a plain picture is its file at its revision, the box when its file left, and the bare address when the directory never held it", () => {
  const rows: ReadonlyArray<readonly [string, number | undefined, string | null, string | undefined]> = [
    // A file the directory holds: at its revision, whatever it last had.
    ["first drawn", 4, null, mediaHref(FILE, 4)],
    ["unchanged", 4, mediaHref(FILE, 4), mediaHref(FILE, 4)],
    ["rewritten", 5, mediaHref(FILE, 4), mediaHref(FILE, 5)],
    ["back after leaving", 9, mediaHref(FILE, 4), mediaHref(FILE, 9)],
    ["arrived after a failed fetch", 2, mediaHref(FILE), mediaHref(FILE, 2)],
    // It had a revision and has none now: it left, so the box, and no fetch.
    ["left", undefined, mediaHref(FILE, 4), undefined],
    // Never had one: the bare address, and a failed fetch of it stays failed.
    ["not held, first drawn", undefined, null, mediaHref(FILE)],
    ["not held, already asked", undefined, mediaHref(FILE), mediaHref(FILE)],
  ]
  for (const [row, revision, last, want] of rows) {
    expect([row, plainAddress(FILE, revision, last)]).toEqual([row, want])
  }
})
