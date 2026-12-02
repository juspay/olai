/**
 * WHAT A ROW SAYS WHILE SOMEBODY IS WAITING FOR IT, over values.
 *
 * The defect these are written from: the line was keyed by the ENGINE, so two
 * conversations wanting one agent at once shared one entry and the first of
 * them to finish deleted it — a person watching the second press read
 * "Downloading OpenCode…" one frame and nothing at all the next, with the
 * download still going.
 */

import { describe, expect, test } from "bun:test"

import { waiting } from "./waiting.ts"

const DOWNLOADING = { step: "downloading" as const, detail: "copying 3 paths" }
const CHECKING = { step: "checking" as const, detail: null }

describe("the downloads a row is waiting on", () => {
  test("nobody waiting is no line", () => {
    expect(waiting().on("opencode")).toBeNull()
  })

  test("one waiter's line is its own, and clearing it clears the row", () => {
    const lines = waiting()
    const one = {}
    lines.note(one, "opencode", DOWNLOADING)
    expect(lines.on("opencode")).toEqual(DOWNLOADING)
    expect(lines.on("codex")).toBeNull()
    expect(lines.done(one)).toBe(true)
    expect(lines.on("opencode")).toBeNull()
    // ...and a waiter that was never waiting says so, which is what keeps a
    // caller from publishing a frame nothing moved in.
    expect(lines.done(one)).toBe(false)
  })

  test("the first of two conversations to finish leaves the second's line standing", () => {
    const lines = waiting()
    const first = {}
    const second = {}
    lines.note(first, "opencode", DOWNLOADING)
    lines.note(second, "opencode", DOWNLOADING)

    expect(lines.done(first)).toBe(true)
    expect(lines.on("opencode")).toEqual(DOWNLOADING)

    // ...and the row follows whichever of them last reported, because both are
    // behind the one download.
    lines.note(second, "opencode", CHECKING)
    expect(lines.on("opencode")).toEqual(CHECKING)

    expect(lines.done(second)).toBe(true)
    expect(lines.on("opencode")).toBeNull()
  })

  test("two agents at once are two rows", () => {
    const lines = waiting()
    const one = {}
    const other = {}
    lines.note(one, "opencode", DOWNLOADING)
    lines.note(other, "codex", CHECKING)
    expect(lines.on("opencode")).toEqual(DOWNLOADING)
    expect(lines.on("codex")).toEqual(CHECKING)
    lines.done(one)
    expect(lines.on("opencode")).toBeNull()
    expect(lines.on("codex")).toEqual(CHECKING)
  })
})
