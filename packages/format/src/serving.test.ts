/** Whether markdown may draw a path as a picture — answered by lookup, held to
 *  the walk it replaced, capitals rule and all. */
import { TEST_CLAIMS, WALK_CLAIMS } from "@olai/format/testlib/claims"
import { expect, test } from "bun:test"

import { isPictureWalked, pathsFor } from "./walks.testlib.ts"
import { isPicture } from "./serving.ts"

test("a picture path is found exactly as the walk found it", () => {
  for (const table of [TEST_CLAIMS, WALK_CLAIMS]) {
    for (const path of pathsFor(table)) {
      expect({ path, picture: isPicture(table, path) }).toEqual({ path, picture: isPictureWalked(table, path) })
    }
  }
})
