/**
 * The band's arithmetic: which rows a pull crosses, and which end is which.
 *
 * Rows are laid out at 20px each with no gap, so a y is easy to read as a row
 * number — the point of every case below is a RULE, and a fixture nobody can
 * hold in their head turns a failing rule into a puzzle about the fixture.
 */

import { describe, expect, test } from "bun:test"

import type { Line } from "./lines.ts"
import { onScrollbar, planSweep } from "./sweep.ts"

/** Four rows down the page, the second and third indented — the shape that
 *  makes "a band is not a box" checkable: a rectangle drawn down the left of
 *  this would miss them. */
const line = (key: string, at: number, left: number): Line =>
  ({ key, top: at * 20, bottom: at * 20 + 20, left, right: 500, start: left, shift: 0, edge: -Infinity })
const ROWS: ReadonlyArray<Line> = [
  line("/a", 0, 100),
  line("/a/b", 1, 132),
  line("/a/b/c", 2, 164),
  line("/d", 3, 100),
]

describe("planSweep", () => {
  test("an empty page has nothing to sweep and nothing to draw", () => {
    expect(planSweep([], 10, 90)).toBeNull()
  })

  test("crosses every row the pull passed over, in drawn order", () => {
    expect(planSweep(ROWS, 10, 50)?.run?.keys).toEqual(["/a", "/a/b", "/a/b/c"])
  })

  test("the end it began at is the anchor, pulling down", () => {
    const run = planSweep(ROWS, 10, 50)?.run
    expect(run?.from).toBe("/a")
    expect(run?.to).toBe("/a/b/c")
  })

  test("...and pulling UP the two ends swap, which is what a person means", () => {
    const run = planSweep(ROWS, 50, 10)?.run
    expect(run?.keys).toEqual(["/a", "/a/b", "/a/b/c"])
    expect(run?.from).toBe("/a/b/c")
    expect(run?.to).toBe("/a")
  })

  test("depth is not read at all: the deepest row is crossed like any other", () => {
    // The whole of "a band, not a box". The pull is entirely to the LEFT of the
    // indented rows' own left edge, and they are crossed regardless — a
    // rectangle would have had to miss them.
    expect(planSweep(ROWS, 45, 55)?.run?.keys).toEqual(["/a/b/c"])
  })

  test("a band that touches a row's edge has crossed it", () => {
    // Clipping the top pixel of a row and not picking it is the answer nobody
    // means — this is deliberately not the drop planner's middle-crossing rule,
    // which is choosing between two gaps rather than passing over a line.
    expect(planSweep(ROWS, 58, 60)?.run?.keys).toEqual(["/a/b/c", "/d"])
  })

  test("a live sweep that has crossed nothing is still a band", () => {
    const sweep = planSweep(ROWS, 100, 140)
    expect(sweep?.run).toBeNull()
    expect(sweep?.top).toBe(100)
    expect(sweep?.bottom).toBe(140)
  })

  test("the band spans the rows' own width, whichever way it was pulled", () => {
    const down = planSweep(ROWS, 10, 50)
    const up = planSweep(ROWS, 50, 10)
    expect(down?.left).toBe(100)
    expect(down?.width).toBe(400)
    expect({ top: up?.top, bottom: up?.bottom }).toEqual({ top: 10, bottom: 50 })
  })

  test("a pull that has not left its own row yet is one row, read downward", () => {
    const run = planSweep(ROWS, 30, 30)?.run
    expect(run?.keys).toEqual(["/a/b"])
    expect(run?.from).toBe("/a/b")
    expect(run?.to).toBe("/a/b")
  })
})

describe("onScrollbar", () => {
  // A branch at (100, 200), 300 wide and 415 tall: a 1px rail on its left and
  // a 15px sideways scrollbar along its bottom, so its client box is x 101–400,
  // y 200–600.
  const branch = { left: 100, top: 200, clientLeft: 1, clientTop: 0, clientWidth: 299, clientHeight: 400 }

  test("a press on the sideways scrollbar under the rows is the scrollbar's", () => {
    expect(onScrollbar(branch, 250, 607)).toBe(true)
    expect(onScrollbar(branch, 250, 600)).toBe(true)
  })

  test("a press among the rows, or on the rail strip beside them, is not", () => {
    expect(onScrollbar(branch, 250, 599)).toBe(false)
    expect(onScrollbar(branch, 104, 300)).toBe(false)
  })

  test("the rail itself, on the start side, stays scaffolding", () => {
    expect(onScrollbar(branch, 100, 300)).toBe(false)
  })

  test("an up-and-down scrollbar beside the content is the scrollbar's too", () => {
    expect(onScrollbar({ ...branch, clientHeight: 415, clientWidth: 284 }, 390, 300)).toBe(true)
  })
})
