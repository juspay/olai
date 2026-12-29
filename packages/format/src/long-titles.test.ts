/**
 * WHAT AN AGENT THAT SENT A LONG TITLE IS TOLD — `./read.ts`'s `longTitlesIn`
 * over `./writing.ts`'s `titlesSent` and `longTitleSaid`. Pure: a request, the
 * answer it got, and the one sentence (or nothing) the tool layer joins onto
 * the answer's `nudge`.
 */
import { describe, expect, test } from "bun:test"

import { longTitlesIn } from "./read.ts"
import { LONG_TITLE, type WriteRequest, type WriteResult } from "./writing.ts"

/** A title exactly `length` characters long, as typed and as read. */
const titled = (length: number): string => "a".repeat(length)
const LONG = titled(LONG_TITLE + 1)

const answered = (captured: WriteResult["captured"] = undefined): WriteResult => ({
  id: "x",
  title: "x",
  file: "house.olai",
  summary: "wrote",
  rev: 1,
  why: "waiting",
  ...(captured === undefined ? {} : { captured }),
})

const said = (request: WriteRequest, result: WriteResult = answered()): string | undefined =>
  longTitlesIn(request, result)

describe("a title the call sent over the limit is named", () => {
  test("add: the node made, by the id the answer minted", () => {
    expect(said({ op: "add", file: "house.olai", title: LONG }, answered([{ id: "k3x", title: LONG }])))
      .toBe(`The title of \`k3x\` runs to ${LONG_TITLE + 1} characters. A title is the row's name, one short line a person scans: keep the name in the title and move the rest into the note (\`desc\`) or into rows under it.`)
  })

  test("add: a child deep in the capture, by its minted id", () => {
    const request: WriteRequest = {
      op: "add",
      file: "house.olai",
      title: "Kitchen",
      children: [{ title: "Order handles", children: [{ title: LONG }] }],
    }
    const result = answered([{ id: "k1", title: "Kitchen" }, { id: "k2", title: "Order handles" }, { id: "k3", title: LONG }])
    expect(said(request, result)).toStartWith("The title of `k3` runs to 121 characters.")
  })

  test("title: the node it retitles", () => {
    expect(said({ op: "title", id: "quotes", title: LONG })).toStartWith("The title of `quotes` runs to 121")
  })

  test("update: the node, when the update names a title", () => {
    expect(said({ op: "update", id: "quotes", title: LONG, mark: "todo" })).toStartWith("The title of `quotes`")
  })

  test("split: both halves, the head by its id and the tail by the id it was minted", () => {
    const result = answered([{ id: "tail", title: LONG + "b" }])
    expect(said({ op: "split", id: "head", title: LONG, rest: LONG + "b" }, result))
      .toStartWith("The titles of `head` (121 characters) and `tail` (122 characters) run over 120 characters.")
  })

  test("apply: every op by its own rule, ids from the request and from the answer", () => {
    const request: WriteRequest = {
      op: "apply",
      ops: [
        { op: "done", id: "a" },
        { op: "title", id: "a", title: LONG },
        { op: "add", parent: "a", title: "short" },
        { op: "add", parent: "a", title: LONG },
      ],
    }
    const result = answered([{ id: "m1", title: "short" }, { id: "m2", title: LONG }])
    expect(said(request, result)).toStartWith("The titles of `a` (121 characters) and `m2` (121 characters) run over")
  })

  test("create: the seed and its children", () => {
    const request: WriteRequest = { op: "create", file: "new.olai", seed: { title: LONG, children: [{ title: LONG + "c" }] } }
    const result = answered([{ id: "s1", title: LONG }, { id: "s2", title: LONG + "c" }])
    expect(said(request, result)).toStartWith("The titles of `s1` (121 characters) and `s2` (122 characters)")
  })

  test("a born node the answer does not list is named by the id the request chose, or as a new row", () => {
    expect(said({ op: "add", file: "house.olai", title: LONG, id: "chosen" })).toStartWith("The title of `chosen`")
    expect(said({ op: "add", file: "house.olai", title: LONG })).toStartWith("The title of a new row runs to 121")
  })

  test("many: the first three are named and the rest counted", () => {
    const request: WriteRequest = {
      op: "apply",
      ops: ["a", "b", "c", "d", "e"].map((id) => ({ op: "title" as const, id, title: LONG })),
    }
    expect(said(request)).toStartWith(
      "The titles of `a` (121 characters), `b` (121 characters), `c` (121 characters) and 2 more run over 120 characters.",
    )
  })

  test("characters are code points, not UTF-16 units", () => {
    expect(said({ op: "title", id: "a", title: "🏠".repeat(LONG_TITLE) })).toBeUndefined()
    expect(said({ op: "title", id: "a", title: "🏠".repeat(LONG_TITLE + 1) })).toStartWith("The title of `a` runs to 121")
  })
})

describe("nothing is said", () => {
  test("at exactly the limit", () => {
    expect(said({ op: "title", id: "a", title: titled(LONG_TITLE) })).toBeUndefined()
  })

  test("for a request that carries no title", () => {
    for (
      const request of [
        { op: "done", id: "a" },
        { op: "update", id: "a", desc: LONG },
        { op: "desc", id: "a", desc: LONG },
        { op: "move", id: "a", parent: "b" },
        { op: "duplicate", id: "a" },
      ] satisfies ReadonlyArray<WriteRequest>
    ) expect(said(request, answered([{ id: "copy", title: LONG }]))).toBeUndefined()
  })

  test("for a short title carrying a long link: a link counts as its words", () => {
    const title = `Read [the survey](https://example.org/${"deep/".repeat(40)}survey.pdf) first`
    expect([...title].length).toBeGreaterThan(LONG_TITLE)
    expect(said({ op: "title", id: "a", title })).toBeUndefined()
  })

  test("for merge, which writes no words of its own", () => {
    expect(said({ op: "merge", id: "a", title: LONG })).toBeUndefined()
  })
})
