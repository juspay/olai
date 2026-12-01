/**
 * A TEXT'S FIRST LINE AS WORDS, without the parser.
 *
 * The line drawn under a closed row — a tree node, a day entry — is one dim
 * clamped line of a note, and it is drawn at first paint, before the parser
 * has loaded (`olai-plugin-outlines`'s `note/preview.ts`). So it is a
 * SHORTCUT, under the rule every shortcut here lives by: `./preview.test.ts`
 * holds it equal to `read(text).firstLine` over every fixture note and every
 * docs page, or it goes.
 *
 * The first non-blank line is taken and its common marks are dropped —
 * `**walnut**` is a note that mentions walnut, and the asterisks are markup
 * rather than the word. Not a second renderer and not a second parser: only
 * the shapes that would otherwise print as source, which is why the test
 * above is what keeps it honest.
 *
 * A COMMENT (`%%…%%`, `./comment.ts`) is where the READING says it is: the
 * note's `hidden` spans, which decode kept with the rest of what the note says
 * (`./hidden.ts`), are taken out before the line is looked for. This file has
 * no rule of its own for where a comment ends, so it cannot draw a word the
 * parse hid.
 */
import { BLOCK_ID, CALLOUT_TYPE } from "./alphabets.ts"
import { type Span, shownWithout } from "./hidden.ts"
import { wikilinksShown } from "./shown.ts"

/** Where a text's first drawn line is: the offset it starts at, and the
 *  line as written from there, untrimmed. `undefined` for a text that draws
 *  none. Exported for the caller that maps a caret back to the note
 *  (`note/preview.ts`'s `measuredAt`), so the two find one line. Asked of a
 *  text with its comments already taken out. */
export const firstLine = (text: string): { readonly start: number; readonly raw: string } | undefined => {
  // Scanned rather than split: a preview reads the top of a note, and
  // `split("\n")` would allocate every line of one to throw all but the first
  // away — on a page that draws this beside every note-carrying row.
  let at = 0
  while (at < text.length) {
    const newline = text.indexOf("\n", at)
    const raw = newline === -1 ? text.slice(at) : text.slice(at, newline)
    // A callout's marker with no title draws no words of its own: its body's
    // first line is the note's (`./callout.ts`).
    if (raw.trim() !== "" && !TITLELESS.test(raw)) return { start: at, raw }
    if (newline === -1) break
    at = newline + 1
  }
  return undefined
}

/** A quote that opens with a callout's marker and nothing after it. */
const TITLELESS = new RegExp(`^\\s*>\\s?\\[![${CALLOUT_TYPE}]+\\][+-]?\\s*$`)

/** A quote's marks and a callout's marker, at the start of a line. */
const QUOTED = new RegExp(`^(?:>\\s?)+(?:\\[![${CALLOUT_TYPE}]+\\][+-]?\\s*)?`)

/** A block id that ends a line. */
const LAST_ID = new RegExp(`\\s\\^[${BLOCK_ID}]+\\s*$`)

/** The first line a text draws, as words; `hidden` is the reading's comment
 *  spans. */
export const previewLine = (text: string, hidden: ReadonlyArray<Span>): string => {
  const first = firstLine(shownWithout(text, hidden).text)
  return first === undefined ? "" : withoutMarks(first.raw.trim())
}

/** Drop the marks a first line commonly carries, leaving the words. Exported
 *  for the one caller that maps a caret on the drawn line back to the note it
 *  was taken from (`note/preview.ts`'s `measuredAt`), which walks the same
 *  two strings this makes. */
export const withoutMarks = (line: string): string => {
  // A wikilink is the words it shows, as the drawn note shows it.
  let text = wikilinksShown(line)
  // Leading block marks: a quote and a callout's marker, a heading or a list
  // item is still a line of words.
  text = text.replace(QUOTED, "")
  text = text.replace(/^#{1,6}\s+/, "")
  text = text.replace(/^([-*+]|\d+[.)])\s+/, "")
  // Images first, so their brackets are not mistaken for links.
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
  text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
  // Emphasis and code, paired. Unmatched marks stay — a lone `*` is a character.
  text = text.replace(/\*\*([^*]+)\*\*/g, "$1")
  text = text.replace(/__([^_]+)__/g, "$1")
  text = text.replace(/\*([^*]+)\*/g, "$1")
  text = text.replace(/_([^_]+)_/g, "$1")
  text = text.replace(/`([^`]+)`/g, "$1")
  // A block id that ends the line is the block's name, not a word.
  text = text.replace(LAST_ID, "")
  // A highlight, opened where a word starts and closed where one ends.
  text = text.replace(/==(?![\s=])([^=]*?[^\s=])==/g, "$1")
  // Closing ATX hashes, counted off the end rather than `replace(/\s+#+$/, "")`
  // — the same linear spelling ./slug.ts chose. The regex is quadratic: an
  // unanchored `\s+` restarts at every position of a line of spaces.
  // Space and tab only, on purpose: CommonMark's closer, and the two
  // characters a heading's words give up.
  let end = text.length
  while (end > 0 && text[end - 1] === "#") end--
  if (end < text.length) {
    let before = end
    while (before > 0 && (text[before - 1] === " " || text[before - 1] === "\t")) before--
    if (before < end) text = text.slice(0, before)
  }
  return text.trim()
}
