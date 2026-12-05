/** Whether a name ends in a claimed suffix, capitals aside — answered by
 *  lookup, held to the walk it replaced. */
import { TEST_CLAIMS, WALK_CLAIMS } from "@olai/format/testlib/claims"
import { expect, test } from "bun:test"

import { hasSuffixWalked, pathsFor } from "../walks.testlib.ts"
import { hasSuffix } from "./names.ts"

// The table refuses overlapping suffixes, which is what makes one lookup per
// suffix of the name's last segment the same answer as the walk.
test("a name's suffix is found by lookup exactly as the walk found it", () => {
  for (const table of [TEST_CLAIMS, WALK_CLAIMS]) {
    for (const name of pathsFor(table)) {
      expect({ name, has: hasSuffix(table, name) }).toEqual({ name, has: hasSuffixWalked(table, name) })
    }
  }
})
