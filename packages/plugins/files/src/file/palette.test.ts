/**
 * THE PALETTE'S NEW-FILE ROWS — what they list, what they refuse, and the one
 * write they call.
 *
 * The rows are drawn from the same `files.types` the `+` menu lists, so the
 * cases here are the ones that would drift if this file grew its own reading:
 * a row appears only for a kind that can mint, an empty answer is the level's
 * own sentence, a name the door does not make never reaches the write, and a
 * name that is a file is completed and handed to the KIND's `make` — the same
 * completion the sidebar box uses.
 */
import { TEST_CLAIMS } from "@olai/format/testlib"
import { expect, test } from "bun:test"

import type { PaletteItem, PaletteLevel, PaletteRunResult } from "olai-plugin-navigation/contract"

import { MAKING_DOCUMENT, MAKING_OUTLINE, type Making } from "./making.ts"
import { newFileRows } from "./palette.ts"

const OUTLINE = MAKING_OUTLINE("outline-olai")
const DOCUMENT = MAKING_DOCUMENT("markdown")

/** A door whose write records what it was asked for and answers as told. */
const door = (making: Making, refused: string | null = null) => {
  const asked: Array<string> = []
  return {
    making,
    asked,
    make: (file: string) => { asked.push(file); return Promise.resolve(refused) },
  }
}

/** The value level a row opened, narrowed so a submit can be called. */
const levelOf = (row: PaletteItem): Extract<PaletteLevel, { kind: "value" }> => {
  if (row.action.kind !== "level" || row.action.level.kind !== "value") throw new Error("a new-file row is a value level")
  return row.action.level
}

const submit = async (making: Making, text: string, refused: string | null = null): Promise<{ said?: PaletteRunResult["said"]; keepOpen?: boolean; asked: Array<string> }> => {
  const found = door(making, refused)
  const [row] = newFileRows([found], () => TEST_CLAIMS)
  if (row === undefined) throw new Error("the door minted no row")
  const result = await levelOf(row).submit(text, undefined, new AbortController().signal, false, undefined)
  return { ...result, asked: found.asked }
}

test("a row per kind that can mint, named by its own door and found by its words", () => {
  const rows = newFileRows([door(OUTLINE), door(DOCUMENT)], () => TEST_CLAIMS)
  expect(rows.map((row) => [row.id, row.label])).toEqual([
    ["new-outline", "New outline"],
    ["new-document", "New document"],
  ])
  // ...and the last word of the search haystack is what makes them findable by
  // what they do rather than only by what they are called.
  expect(rows[0]!.search).toContain("create")
  // A directory that can mint nothing lists nothing — the `+` menu's rule.
  expect(newFileRows([], () => TEST_CLAIMS)).toEqual([])
})

test("a level's placeholder is the door's own suggestion", () => {
  const rows = newFileRows([door(OUTLINE), door(DOCUMENT)], () => TEST_CLAIMS)
  expect(levelOf(rows[0]!).placeholder).toBe(OUTLINE.placeholder)
  expect(levelOf(rows[1]!).placeholder).toBe(DOCUMENT.placeholder)
})

test("an empty box is refused in the level's own words, and writes nothing", async () => {
  const [row] = newFileRows([door(OUTLINE)], () => TEST_CLAIMS)
  expect(levelOf(row!).validate?.("   ", undefined)).toBe("Type a name, like notes/plan.")
  expect(levelOf(row!).validate?.("notes/plan", undefined)).toBeNull()
})

test("a bare name is completed by the door and handed to the kind's write", async () => {
  expect(await submit(OUTLINE, "notes/plan")).toEqual({ asked: ["notes/plan.olai"] })
  expect(await submit(DOCUMENT, "notes/idea")).toEqual({ asked: ["notes/idea.md"] })
})

test("a name carrying another kind's suffix is refused before the write", async () => {
  expect(await submit(OUTLINE, "notes.md")).toEqual({
    asked: [],
    keepOpen: true,
    said: { tone: "alarm", text: "`notes.md` is a document, not an outline — type `notes` to make `notes.olai`." },
  })
  expect(await submit(DOCUMENT, "house.olai")).toEqual({
    asked: [],
    keepOpen: true,
    said: { tone: "alarm", text: "`house.olai` is an outline, not a document — type `house` to make `house.md`." },
  })
})

test("the ops layer's refusal is the sentence the palette draws, and the level stays up", async () => {
  expect(await submit(OUTLINE, "notes/plan", "`notes/plan.olai` is already an outline.")).toEqual({
    asked: ["notes/plan.olai"],
    keepOpen: true,
    said: { tone: "alarm", text: "`notes/plan.olai` is already an outline." },
  })
})
