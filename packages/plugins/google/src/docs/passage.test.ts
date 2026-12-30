/**
 * FINDING A PASSAGE, over invented documents in the shape Google's Document
 * reference gives: a section break at 0, text from 1, each paragraph ending in
 * its `\n`, indexes in UTF-16 code units.
 */

import { expect, test } from "bun:test"

import { type Located, readable } from "./passage.ts"

/** A non-text element one index long: an inline picture. */
const PICTURE = { picture: true } as const
type Piece = string | typeof PICTURE

/** Paragraphs from `start`, each a list of runs and pictures; answers the
 *  structural elements and the index after the last. */
const paragraphs = (start: number, ...lines: ReadonlyArray<ReadonlyArray<Piece>>) => {
  let at = start
  const content = lines.map((pieces) => {
    const from = at
    const elements = pieces.map((piece) => {
      const begin = at
      if (typeof piece === "string") {
        at += piece.length
        return { startIndex: begin, endIndex: at, textRun: { content: piece, textStyle: {} } }
      }
      at += 1
      return { startIndex: begin, endIndex: at, inlineObjectElement: { inlineObjectId: "kix.picture" } }
    })
    return { startIndex: from, endIndex: at, paragraph: { elements } }
  })
  return { content, end: at }
}

/** A body: the section break at 0, then the paragraphs from 1. */
const bodyOf = (...lines: ReadonlyArray<ReadonlyArray<Piece>>) => ({
  content: [{ endIndex: 1, sectionBreak: { sectionStyle: {} } }, ...paragraphs(1, ...lines).content],
})

/** `read_doc`'s answer for a one-tab document with this body. */
const answerOf = (body: unknown, more: Record<string, unknown> = {}) => ({
  content: { documentId: "d-plan", title: "kitchen plan", revisionId: "rev-1", tabs: [{ tabProperties: { tabId: "t.0" }, documentTab: { body } }], ...more },
})

const locate = (answer: unknown, passage: string): Located => {
  const read = readable(answer)
  if (read.kind !== "readable") throw new Error(`not readable: ${read.kind}`)
  return read.locate(passage)
}

test("a passage there once is one range in its tab, and the revision comes with it", () => {
  const answer = answerOf(bodyOf(["The cabinets stand along the north wall.\n"]))
  const read = readable(answer)
  expect(read.kind === "readable" && read.revisionId).toBe("rev-1")
  expect(locate(answer, "north wall")).toEqual({ count: 1, every: [{ startIndex: 30, endIndex: 40, tabId: "t.0" }] })
})

test("a passage not there counts none, and one there twice counts two", () => {
  const answer = answerOf(bodyOf(["Oak worktop.\n"], ["The worktop is 40 mm.\n"]))
  expect(locate(answer, "walnut")).toEqual({ count: 0, every: [] })
  expect(locate(answer, "worktop")).toEqual({
    count: 2,
    every: [{ startIndex: 5, endIndex: 12, tabId: "t.0" }, { startIndex: 18, endIndex: 25, tabId: "t.0" }],
  })
})

test("a passage over runs of different styles, and over two paragraphs with its line break, is one range", () => {
  const answer = answerOf(bodyOf(["The ", "oak", " worktop.\n"], ["Cabinets below.\n"]))
  expect(locate(answer, "oak worktop")).toEqual({ count: 1, every: [{ startIndex: 5, endIndex: 16, tabId: "t.0" }] })
  expect(locate(answer, "worktop.\nCabinets")).toEqual({ count: 1, every: [{ startIndex: 9, endIndex: 26, tabId: "t.0" }] })
})

test("a passage never matches across an inline picture", () => {
  const answer = answerOf(bodyOf(["before ", PICTURE, " after\n"]))
  expect(locate(answer, "before  after").count).toBe(0)
  expect(locate(answer, "before ").every).toEqual([{ startIndex: 1, endIndex: 8, tabId: "t.0" }])
  expect(locate(answer, " after").every).toEqual([{ startIndex: 9, endIndex: 15, tabId: "t.0" }])
})

test("text in a table cell and in a table of contents is searched, and a cell's end does not join the next cell", () => {
  // A table at 13: its own marker, then each row and cell a marker, then the cell's paragraph.
  const intro = paragraphs(1, ["Measurements\n"])
  const first = paragraphs(16, ["60 cm\n"])
  const second = paragraphs(first.end + 1, ["40 cm\n"])
  const table = { startIndex: intro.end, endIndex: second.end + 1, table: { rows: 1, columns: 2, tableRows: [{ tableCells: [{ content: first.content }, { content: second.content }] }] } }
  const contents = paragraphs(second.end + 1, ["Measurements\n"])
  const toc = { startIndex: second.end + 1, endIndex: contents.end, tableOfContents: { content: contents.content } }
  const answer = answerOf({ content: [{ endIndex: 1, sectionBreak: {} }, ...intro.content, table, toc] })
  expect(locate(answer, "40 cm")).toEqual({ count: 1, every: [{ startIndex: first.end + 1, endIndex: first.end + 6, tabId: "t.0" }] })
  expect(locate(answer, "cm\n40").count).toBe(0)
  expect(locate(answer, "Measurements").count).toBe(2)
})

test("every tab's body is searched, child tabs too, and a match in a child tab names it", () => {
  const answer = {
    content: {
      revisionId: "rev-1",
      tabs: [{
        tabProperties: { tabId: "t.0" },
        documentTab: { body: bodyOf(["Kitchen.\n"]) },
        childTabs: [{ tabProperties: { tabId: "t.1" }, documentTab: { body: bodyOf(["The worktop.\n"]) } }],
      }],
    },
  }
  expect(locate(answer, "worktop")).toEqual({ count: 1, every: [{ startIndex: 5, endIndex: 12, tabId: "t.1" }] })
})

test("with no tab carrying a body, the legacy body is searched, with no tab named", () => {
  const answer = { content: { revisionId: "rev-1", tabs: [{ tabProperties: { tabId: "t.0" } }], body: bodyOf(["The worktop.\n"]) } }
  expect(locate(answer, "worktop")).toEqual({ count: 1, every: [{ startIndex: 5, endIndex: 12 }] })
  expect(locate({ content: { revisionId: "rev-1", body: bodyOf(["The worktop.\n"]) } }, "worktop").every).toEqual([{ startIndex: 5, endIndex: 12 }])
})

test("positions are UTF-16 code units: a character outside the basic plane before the passage counts two", () => {
  const answer = answerOf(bodyOf(["🪵 oak worktop\n"]))
  expect(locate(answer, "oak")).toEqual({ count: 1, every: [{ startIndex: 4, endIndex: 7, tabId: "t.0" }] })
})

test("overlapping occurrences count, and every one is replaced left to right, each after the last", () => {
  const answer = answerOf(bodyOf(["aaa\n"]))
  expect(locate(answer, "aa")).toEqual({ count: 2, every: [{ startIndex: 1, endIndex: 3, tabId: "t.0" }] })
})

test("a run whose indexes disagree with its text makes the whole document unreadable", () => {
  const body = bodyOf(["The worktop.\n"], ["Oak.\n"])
  const broken = { ...body, content: [...body.content.slice(0, 2), { startIndex: 14, endIndex: 30, paragraph: { elements: [{ startIndex: 14, endIndex: 30, textRun: { content: "Oak.\n" } }] } }] }
  expect(readable(answerOf(broken))).toEqual({ kind: "unreadable" })
})

test("a document with no body, or a body not in Google's shape, is unreadable", () => {
  expect(readable({ content: { revisionId: "rev-1", title: "kitchen plan" } })).toEqual({ kind: "unreadable" })
  expect(readable({ content: { revisionId: "rev-1", body: { content: [{ startIndex: 1, endIndex: 5, somethingNew: {} }] } } })).toEqual({ kind: "unreadable" })
  expect(readable({ content: { revisionId: "rev-1", body: { content: [{ paragraph: { elements: [{ startIndex: 1, textRun: { content: "x" } }] } }] } } })).toEqual({ kind: "unreadable" })
  expect(readable({ content: "kitchen plan" })).toEqual({ kind: "unreadable" })
  // A tab with a body beside one without: the one without is not skipped.
  expect(readable({ content: { revisionId: "rev-1", tabs: [{ tabProperties: { tabId: "t.0" }, documentTab: { body: bodyOf(["x\n"]) } }, { tabProperties: { tabId: "t.1" } }] } })).toEqual({ kind: "unreadable" })
})

test("a document with no revision, as Google answers where the person cannot edit, says so", () => {
  const answer = answerOf(bodyOf(["The worktop.\n"]))
  const { revisionId: _, ...rest } = answer.content
  expect(readable({ content: rest })).toEqual({ kind: "no-revision" })
})
