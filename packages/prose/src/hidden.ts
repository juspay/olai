/**
 * WHAT A COMMENT HIDES, for a reader of the text as written.
 *
 * `./read.ts` files where each comment (`%%…%%`, `./comment.ts`) sits, and a
 * reader that looks for a word in the text itself — search — blanks those
 * stretches first, so it finds what the page draws and no word it hides. Its
 * own module, holding no parser, because search runs in the browser's first
 * paint, which must not carry one: it reads a reading decode already kept.
 */

/** A stretch of a text, by offset: from `start` up to `end`. */
export interface Span {
  readonly start: number
  readonly end: number
}

/**
 * The text with each hidden stretch blanked to spaces — the same length and
 * the same lines, so an offset or a line number found in it is one in the
 * text. `hidden` is the reading's, in order.
 */
export const shownText = (text: string, hidden: ReadonlyArray<Span>): string => {
  if (hidden.length === 0) return text
  let shown = ""
  let at = 0
  for (const { start, end } of hidden) {
    shown += text.slice(at, start) + text.slice(start, end).replace(/[^\n]/g, " ")
    at = end
  }
  return shown + text.slice(at)
}

/** Whether spans read from a text still fit `text`: each a stretch from a
 *  `%%` to a `%%` of it. Spans that ride beside a text (a page carries a
 *  note's beside its row) can fall behind a text being typed in, and spans
 *  that do not fit are no answer about it. */
export const spansFit = (text: string, hidden: ReadonlyArray<Span>): boolean =>
  hidden.every(({ start, end }) =>
    end <= text.length && text.startsWith("%%", start) && text.slice(start, end).trimEnd().endsWith("%%"))

/** A text with its hidden stretches taken out, and the way back. */
export interface Without {
  /** What is left, as a line drawn from the text shows it. */
  readonly text: string
  /** The offset in the text of an offset in {@link Without.text}: where the
   *  character it names was written; past the last, the text's end. */
  readonly at: (offset: number) => number
}

/**
 * The text with each hidden stretch taken out — what a line drawn from it
 * reads, where `read`'s own words have nothing between the words around a
 * comment (`kept %%x%% words` is `kept  words`). `hidden` is the reading's,
 * in order.
 */
export const shownWithout = (text: string, hidden: ReadonlyArray<Span>): Without => {
  if (hidden.length === 0) return { text, at: (offset) => offset }
  // Each kept stretch: where it starts in the text, and in what is left.
  const kept: Array<{ readonly from: number; readonly to: number; readonly left: number }> = []
  let left = ""
  let at = 0
  for (const { start, end } of [...hidden, { start: text.length, end: text.length }]) {
    kept.push({ from: at, to: start, left: left.length })
    left += text.slice(at, start)
    at = end
  }
  return {
    text: left,
    at: (offset) => {
      // The character at `offset` is in the first kept stretch that holds it;
      // past the last character, the end of the text.
      const found = kept.find((one) => offset < one.left + (one.to - one.from)) ?? (kept.at(-1) as (typeof kept)[number])
      return Math.min(found.from + Math.max(offset - found.left, 0), found.to)
    },
  }
}
