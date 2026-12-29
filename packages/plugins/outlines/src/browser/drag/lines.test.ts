/**
 * What a gesture measures of a row in a branch that scrolls sideways: the part
 * of its line a person can see. A branch seen through x 100–400.
 */
import { describe, expect, test } from "bun:test"

import { clipToBranch } from "./lines.ts"

const branch = { left: 100, right: 400 }

describe("clipToBranch", () => {
  test("a row wholly inside the branch's box is measured whole", () => {
    expect(clipToBranch({ left: 150, right: 330 }, branch)).toEqual({ left: 150, right: 330 })
  })

  test("a row run past the right edge is measured to the edge", () => {
    expect(clipToBranch({ left: 300, right: 480 }, branch)).toEqual({ left: 300, right: 400 })
  })

  test("a row scrolled past the left edge is measured from the edge", () => {
    expect(clipToBranch({ left: 40, right: 220 }, branch)).toEqual({ left: 100, right: 220 })
  })

  test("a row wholly out of sight is a sliver at the edge it went past, not nothing", () => {
    expect(clipToBranch({ left: 420, right: 600 }, branch)).toEqual({ left: 400, right: 400 })
    expect(clipToBranch({ left: -200, right: -20 }, branch)).toEqual({ left: 100, right: 100 })
  })

  test("a row in no branch is not cut", () => {
    expect(clipToBranch({ left: -50, right: 2000 }, null)).toEqual({ left: -50, right: 2000 })
  })
})
