/** The shortcut that draws a note's first line before the parser has loaded:
 *  what one line's wikilinks show, and that the line it makes is the line the
 *  parse makes, over every real text this repository holds. */
import { describe, expect, test } from "bun:test"

import { fixtureRows, realDocuments } from "./corpus.testlib.ts"
import { generatedTexts } from "./generated.testlib.ts"
import { previewLine } from "./preview.ts"
import { read } from "./read.ts"
import { wikilinksShown } from "./shown.ts"

describe("what a line's wikilinks show", () => {
  // The forms themselves are `./wikilink.test.ts`'s, which holds the one
  // reader of what is between the brackets. What is tested here is the other
  // half: where a line's brackets are, and what stands in their place.
  const shows: ReadonlyArray<readonly [string, string]> = [
    ["[[Note]]", "Note"],
    ["[[Note|the note]]", "the note"],
    ["[[Note\\|the note]]", "the note"],
    ["[[Note#Heading]]", "Note > Heading"],
    ["[[#Heading]]", "Heading"],
    ["![[picture.png]]", "picture.png"],
    ["![[picture.png|200]]", "200"],
    ["[[ spaced name | the words ]]", "the words"],
  ]
  for (const [written, shown] of shows) {
    test(`${written} shows its words`, () => {
      expect(wikilinksShown(`before ${written} after`)).toBe(`before ${shown} after`)
    })
  }

  test("several links on a line are all replaced, in order", () => {
    expect(wikilinksShown("[[a]] and ![[b.png]] then [[c|d]]")).toBe("a and b.png then d")
  })

  test("the innermost opening brackets start the link", () => {
    expect(wikilinksShown("[[[x]]]")).toBe("[x]")
    expect(wikilinksShown("[[a [[b]]")).toBe("[[a b")
  })
})

describe("what is not a link stays as it is written", () => {
  const not: ReadonlyArray<readonly [string, string]> = [
    ["a code span", "see `[[finishes]]` here"],
    ["a double code span", "see ``a [[finishes]] b`` here"],
    ["after a backslash", "\\[[finishes]]"],
    ["unclosed", "[[finishes"],
    ["closed by one bracket", "[[finishes]"],
    ["empty", "[[]]"],
    ["blank", "[[   ]]"],
    ["only an alias", "[[|words]]"],
    ["only a hash", "[[#]]"],
    ["a lone bracket inside", "[[fin]shes]]"],
  ]
  for (const [what, line] of not) {
    test(`${what} is left alone`, () => {
      expect(wikilinksShown(line)).toBe(line)
    })
  }

  test("an escaped `!` leaves a plain link, not an embed", () => {
    expect(wikilinksShown("\\![[picture.png]]")).toBe("\\!picture.png")
  })

  test("prose beside a code span still shows its links", () => {
    expect(wikilinksShown("`[[a]]` and [[b]]")).toBe("`[[a]]` and b")
  })
})

describe("arbitrary lines", () => {
  const ALPHABET = ["[", "]", "[[", "]]", "|", "#", "!", "\\", "`", " ", "a", "^", "/"]

  /** A repeatable stream of numbers — the same shapes every run, so a failure
   *  here is a failure anybody can read back. */
  const seeded = (seed: number): (() => number) => {
    let at = seed >>> 0
    return () => {
      at = (at + 0x6D2B79F5) | 0
      let mixed = Math.imul(at ^ (at >>> 15), 1 | at)
      mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
      return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
    }
  }

  test("never throws, and leaves a line with no closed brackets as it is", () => {
    const random = seeded(710)
    for (let round = 0; round < 2_000; round++) {
      let line = ""
      const length = Math.floor(random() * 60)
      for (let at = 0; at < length; at++) line += ALPHABET[Math.floor(random() * ALPHABET.length)]
      const shown = wikilinksShown(line)
      if (!line.includes("]]")) expect(shown).toBe(line)
    }
  })

  /** THE WORK ONE CALL DOES, counted rather than timed.
   *
   * A wall clock measures the machine beside the code. This counts the
   * string reads the shortcut and its wikilink reader do: every character
   * read or copied, every range sliced, every search scanned, and the
   * characters built by replacing, splitting, trimming and repeating. The
   * input is an instrumented string-like object for the index reads in
   * `withoutCodeSpans`; the String methods count the masked copy and the
   * reader's own primitives. */
  const workOf = (line: string): number => {
    let visits = 0
    const charCodeAt = String.prototype.charCodeAt
    const slice = String.prototype.slice
    const indexOf = String.prototype.indexOf
    const includes = String.prototype.includes
    const replaceAll = String.prototype.replaceAll
    const split = String.prototype.split
    const trim = String.prototype.trim
    const repeat = String.prototype.repeat
    const scanned = (text: string, at: number, needle: string, from: number): number =>
      at === -1
        ? Math.max(0, text.length - from)
        : Math.max(0, at - from + needle.length)

    String.prototype.charCodeAt = function (this: string, at: number): number {
      visits++
      return charCodeAt.call(this, at)
    } as typeof String.prototype.charCodeAt
    String.prototype.slice = function (this: string, start?: number, end?: number): string {
      const out = slice.call(this, start, end)
      visits += out.length
      return out
    } as typeof String.prototype.slice
    String.prototype.indexOf = function (this: string, needle: string, from?: number): number {
      const at = indexOf.call(this, needle, from)
      visits += scanned(this, at, needle, from ?? 0)
      return at
    } as typeof String.prototype.indexOf
    String.prototype.includes = function (this: string, needle: string, from?: number): boolean {
      const at = indexOf.call(this, needle, from)
      visits += scanned(this, at, needle, from ?? 0)
      return includes.call(this, needle, from)
    } as typeof String.prototype.includes
    String.prototype.replaceAll = function (
      this: string,
      searchValue: string | RegExp,
      replaceValue: string | ((substring: string, ...args: string[]) => string),
    ): string {
      const out = replaceAll.call(this, searchValue as never, replaceValue as never)
      visits += this.length + out.length
      return out
    } as typeof String.prototype.replaceAll
    String.prototype.split = function (
      this: string,
      separator?: string | RegExp,
      limit?: number,
    ): string[] {
      const out = split.call(this, separator as never, limit)
      visits += this.length + out.length
      return out
    } as typeof String.prototype.split
    String.prototype.trim = function (this: string): string {
      visits += this.length
      return trim.call(this)
    } as typeof String.prototype.trim
    String.prototype.repeat = function (this: string, count: number): string {
      const out = repeat.call(this, count)
      visits += out.length
      return out
    } as typeof String.prototype.repeat

    try {
      const target = new String(line)
      const tracked = new Proxy(target, {
        get(object, property, receiver) {
          if (property === "length") return object.length
          if (typeof property === "string" && /^\d+$/.test(property)) {
            visits++
            return object[Number(property)]
          }
          const value = Reflect.get(object, property, receiver)
          return typeof value === "function" ? value.bind(object) : value
        },
      })
      wikilinksShown(tracked as unknown as string)
      return visits
    } finally {
      String.prototype.charCodeAt = charCodeAt
      String.prototype.slice = slice
      String.prototype.indexOf = indexOf
      String.prototype.includes = includes
      String.prototype.replaceAll = replaceAll
      String.prototype.split = split
      String.prototype.trim = trim
      String.prototype.repeat = repeat
    }
  }

  test("does a linear amount of work on a line built to be slow", () => {
    const shapes = [
      (n: number) => "[[".repeat(n),
      (n: number) => "[[a".repeat(n),
      (n: number) => "[[a|".repeat(n) + "]]",
      (n: number) => "\\".repeat(n) + "[[a]]",
      (n: number) => "[[a#".repeat(n) + "]]",
      (n: number) => "`[[".repeat(n),
      (n: number) => "![[a]]".repeat(n),
    ]
    for (const shape of shapes) {
      const small = workOf(shape(20_000))
      const large = workOf(shape(160_000))
      // Eight times the text: linear work is about eight times the visits,
      // and quadratic work would be sixty-four. Counted visits do not move
      // with machine load.
      expect(small).toBeGreaterThan(0)
      expect(large).toBeLessThan(small * 12)
    }
  })
})

describe("Obsidian's marks and a quote on the first line", () => {
  const same: ReadonlyArray<readonly [string, string]> = [
    ["%%\nhidden\n%%\n\nShown", "Shown"],
    ["%%hidden%%\n\nShown", "Shown"],
    ["%%hidden%% shown", "shown"],
    ["%%\nhidden\n%% shown after", "shown after"],
    ["kept %%hidden%% words", "kept  words"],
    ["%%\nnot closed", "%%"],
    ["kept %%hidden\nmore%% words", "kept  words"],
    ["a `%%` and %%hidden%% b", "a %% and  b"],
    ["a %%\n\nthen %%hidden%% end", "a %%"],
    ["a ==marked== word", "a marked word"],
    ["a == b and c == d", "a == b and c == d"],
    ["> [!note] Read me first\n> Then this.", "Read me first"],
    ["> [!faq]-\n> The body first.", "The body first."],
    ["> quoted words", "quoted words"],
  ]
  for (const [text, line] of same) {
    test(`${JSON.stringify(text)} draws ${JSON.stringify(line)}, as the parse does`, () => {
      expect([previewLine(text, read(text).hidden), read(text).firstLine]).toEqual([line, line])
    })
  }

  test("over generated texts, the line never holds a word the reading does not", () => {
    // A fence's info string is not a word either, and the shortcut does not
    // know fences: those texts are the fixtures' business, above.
    for (const text of generatedTexts(3000, 12, 23, ["secret", "%%secret", "secret%%"]).filter((one) => !one.includes("```"))) {
      const said = read(text)
      if (said.words.includes("secret")) continue
      expect([text, previewLine(text, said.hidden).includes("secret")]).toEqual([text, false])
    }
  })
})

// ── the shortcut, held to the parse ────────────────────────────────────

/**
 * THE RULE THIS FILE EXISTS FOR: a shortcut lives here only beside a test that
 * holds it equal to the parse over the fixture directories. The line a note
 * shows under a row is `read`'s first line, written without the parser.
 */
test("the first line of every fixture note and docs page is the line the parse draws", () => {
  const texts = [
    ...fixtureRows().filter((row) => row.field === "desc"),
    ...realDocuments(),
  ]
  expect(texts.length).toBeGreaterThan(50)
  for (const one of texts) {
    expect([one.from, previewLine(one.text, read(one.text).hidden)]).toEqual([one.from, read(one.text).firstLine])
  }
})
