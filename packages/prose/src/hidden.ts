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
