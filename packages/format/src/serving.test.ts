/** Whether markdown may draw a path as a picture — answered by lookup, held to
 *  the walk it replaced, capitals rule and all — and how a file is served. */
import { TEST_CLAIMS, WALK_CLAIMS } from "@olai/format/testlib/claims"
import { expect, test } from "bun:test"

import { isPictureWalked, pathsFor } from "./walks.testlib.ts"
import { isAsset, isPicture, servingOf } from "./serving.ts"

test("a picture path is found exactly as the walk found it", () => {
  for (const table of [TEST_CLAIMS, WALK_CLAIMS]) {
    for (const path of pathsFor(table)) {
      expect({ path, picture: isPicture(table, path) }).toEqual({ path, picture: isPictureWalked(table, path) })
    }
  }
})

// HOW A FILE IS SERVED FOLLOWS ITS KIND, AND ITS KIND DOES NOT READ CAPITALS.
// This is the half of the rule that is about safety rather than convenience: a
// saved page is somebody else's markup and script, and the sealed frame is the
// whole of what keeps it from being this app. A `page.HTML` that the media
// route admitted and this function did not recognise would be served raw.
test("a file is served by its kind's policy whatever capitals its suffix is written in", () => {
  expect(servingOf(TEST_CLAIMS, "notes/page.html")).toEqual({ sealed: true, inert: false })
  expect(servingOf(TEST_CLAIMS, "notes/PAGE.HTML")).toEqual({ sealed: true, inert: false })
  expect(servingOf(TEST_CLAIMS, "notes/Page.Html")).toEqual({ sealed: true, inert: false })
  expect(isAsset(TEST_CLAIMS, "notes/PAGE.HTML")).toBe(true)
  // An SVG can script, so its own response is inert — in capitals too.
  expect(servingOf(TEST_CLAIMS, "art/LOGO.SVG")).toEqual({ sealed: false, inert: true })
  expect(servingOf(TEST_CLAIMS, "art/IMG_1234.JPG")).toEqual({ sealed: false, inert: false })
  expect(isPicture(TEST_CLAIMS, "art/IMG_1234.JPG")).toBe(true)
  // A kind REGISTERED in capitals is a picture in every spelling of its suffix.
  expect(isPicture(WALK_CLAIMS, "roll/img_1234.jpg")).toBe(true)
  expect(isPicture(WALK_CLAIMS, "roll/IMG_1234.JPG")).toBe(true)
  // What is not a kind's is nobody's policy: a text file kept on the wire, and
  // a name no row claims.
  expect(servingOf(TEST_CLAIMS, "data/SALES.CSV")).toEqual({ sealed: false, inert: false })
  expect(isAsset(TEST_CLAIMS, "data/SALES.CSV")).toBe(false)
  expect(servingOf(TEST_CLAIMS, "README")).toEqual({ sealed: false, inert: false })
})
