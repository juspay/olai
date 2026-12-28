/**
 * Where in a title a click lands.
 *
 * A title is drawn as rendered markdown and edited as its SOURCE, in a
 * wrapping `<textarea>` that is not yet on the page when the click arrives
 * (`./RowEditor.tsx`). The click's point is a fact about the span that is
 * about to go away; the caret is a fact about the string that will replace it.
 * This file is the map between them.
 *
 * **A title wraps, so a click names a LINE first** ({@link offsetOnLines}):
 * the line under the pointer's Y, then the character under its X within that
 * line. The lines are read off the drawn title, character by character, at
 * the moment of the click; the editor wraps its source in the same box, so for
 * a plain title the line a person clicked is the line the caret lands in.
 *
 * **Past the glyphs is the end of the line**, not a position in it. The
 * title's cell stretches to the pane (`../NodeLine.tsx`'s filler), and a
 * press there has always meant "open this row" rather than "put me in a
 * character". Returning `undefined` is that answer, and `takeCaret` already
 * reads absent as the end.
 *
 * **Inside the glyphs, the source is measured as it will be typed.** A
 * hidden canvas, the element's own font, prefix widths. For a plain title
 * that is exact; for `**bold**` it is the honest approximation, because the
 * editor will show the asterisks and the mouse will no longer be over the
 * same pixels — and on a second line, the line's start in the source is
 * that line's share of the drawn words. Binary search rather than a walk so
 * a long title is still one click.
 *
 * Pure of the DOM beyond the numbers it is handed, so the part anybody
 * would get wrong — past-the-text, before-the-first, the closer of two
 * neighbours — is a unit test.
 */

export interface Box {
  readonly left: number
  readonly width: number
}

/**
 * The caret offset into `source` for a click at `clientX` on `box`, or
 * `undefined` when the click is past the glyphs (the filler, the badges)
 * and the editor should open at the end.
 *
 * `widthOf` is the width of a PREFIX of `source` in the font the title is
 * drawn in. The caller owns the canvas; this file does not touch one.
 */
export const offsetAt = (
  source: string,
  box: Box,
  clientX: number,
  widthOf: (text: string) => number,
): number | undefined => {
  if (source.length === 0) return 0
  const x = clientX - box.left
  if (x <= 0) return 0
  // Past the box is the filler. Equal to the box's right edge is the last
  // pixel of the last glyph; that one is still a character, so the bound
  // is strict.
  if (x > box.width) return undefined
  let lo = 0
  let hi = source.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (widthOf(source.slice(0, mid)) < x) lo = mid + 1
    else hi = mid
  }
  if (lo === 0) return 0
  const left = widthOf(source.slice(0, lo - 1))
  const right = widthOf(source.slice(0, lo))
  return x - left <= right - x ? lo - 1 : lo
}

/** One line the title is drawn on: its box, and which characters of the DRAWN
 *  words (`start` up to `end`) stand on it. */
export interface Line extends Box {
  readonly top: number
  readonly bottom: number
  readonly start: number
  readonly end: number
}

/**
 * The caret offset into `source` for a click at (`clientX`, `clientY`) on a
 * title drawn as `drawn` across `lines`, or `undefined` for a click past the
 * words of the LAST line — the end, as {@link offsetAt} answers it.
 *
 * The line is the one the pointer's Y is over: the first whose bottom is below
 * it, the last when it is below them all. Within it the character is
 * {@link offsetAt}'s answer over that line's slice of the source. A click past
 * the words of an EARLIER line is the end of that line, before the space it
 * broke at, which is where a caret after its last word stands.
 *
 * `drawn` equal to `source` is a plain title, and the lines map exactly. A
 * title with markup draws fewer characters than it is typed with, so a line's
 * start in the source is its start in the drawn words, scaled — the same
 * honest approximation {@link offsetAt} makes about pixels.
 */
export const offsetOnLines = (
  source: string,
  drawn: string,
  lines: ReadonlyArray<Line>,
  clientX: number,
  clientY: number,
  widthOf: (text: string) => number,
): number | undefined => {
  const last = lines.length - 1
  if (source.length === 0) return 0
  // No words drawn at all (a title that is only a picture): nothing to aim
  // at, so the end, as a click past the words is.
  if (last < 0) return undefined
  const index = lines.findIndex((line) => clientY < line.bottom)
  const at = index === -1 ? last : index
  const line = lines[at]!
  const scale = drawn === source || drawn.length === 0 ? 1 : source.length / drawn.length
  const start = Math.min(source.length, Math.round(line.start * scale))
  const end = at === last ? source.length : Math.max(start, Math.min(source.length, Math.round(line.end * scale)))
  const within = offsetAt(source.slice(start, end), line, clientX, widthOf)
  if (within !== undefined) return start + within
  if (at === last) return undefined
  return end > start && /\s/.test(source[end - 1]!) ? end - 1 : end
}

/**
 * The title's own box inside a click that opened it, and a measurer in
 * that box's font.
 *
 * The click is on the LINE (`../NodeLine.tsx`), which also holds the
 * filler, the date, the ⇢ of a mirror. The glyphs are `[data-testid=
 * node-title]`; measuring from there rather than from the line is what
 * keeps a press on the filler from being read as a character.
 *
 * `null` is "there is no title box", which the caller treats as the end
 * — the same answer as a click past the glyphs.
 */
export const titleBox = (
  event: MouseEvent,
): {
  readonly box: Box
  readonly widthOf: (text: string) => number
  /** The words as drawn, and the lines they stand on ({@link linesOf}). */
  readonly drawn: string
  readonly lines: ReadonlyArray<Line>
} | null => {
  if (!(event.currentTarget instanceof Element)) return null
  const host = event.currentTarget.querySelector("[data-testid=\"node-title\"]")
  if (!(host instanceof HTMLElement)) return null
  // The ⇢ of a mirror is a sibling in front of the words. Measuring the
  // markdown span (when it is there) rather than the host keeps that mark
  // from shifting every offset by a character of padding.
  const glyphs = host.querySelector(".olai-md")
  const el = glyphs instanceof HTMLElement ? glyphs : host
  const rect = el.getBoundingClientRect()
  const { drawn, lines } = linesOf(el)
  return { box: { left: rect.left, width: rect.width }, widthOf: widthIn(el), drawn, lines }
}

/**
 * The lines `el`'s words are drawn on, read one character at a time — the
 * only way to learn WHICH characters stand on a line, which a line box does
 * not say. Paid once per click, on one title.
 */
const linesOf = (el: Element): { readonly drawn: string; readonly lines: ReadonlyArray<Line> } => {
  const lines: Array<Line> = []
  let drawn = ""
  const range = document.createRange()
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  for (let node = walk.nextNode(); node !== null; node = walk.nextNode()) {
    const text = node.textContent ?? ""
    for (let i = 0; i < text.length; i += 1) {
      const offset = drawn.length + i
      range.setStart(node, i)
      range.setEnd(node, i + 1)
      const rect = range.getBoundingClientRect()
      if (rect.width === 0 && rect.height === 0) continue
      const line = lines.at(-1)
      if (line === undefined || rect.top >= line.bottom - rect.height / 2) {
        lines.push({ left: rect.left, width: rect.width, top: rect.top, bottom: rect.bottom, start: offset, end: offset + 1 })
        continue
      }
      const right = Math.max(line.left + line.width, rect.right)
      const left = Math.min(line.left, rect.left)
      lines[lines.length - 1] = { ...line, left, width: right - left, bottom: Math.max(line.bottom, rect.bottom), end: offset + 1 }
    }
    drawn += text
  }
  return { drawn, lines }
}

/** Prefix widths of `source`, in `el`'s computed font. */
export const widthIn = (el: Element): ((text: string) => number) => {
  const font = getComputedStyle(el).font
  return (text: string): number => {
    const ctx = context()
    ctx.font = font
    return ctx.measureText(text).width
  }
}

let canvas: CanvasRenderingContext2D | undefined

const context = (): CanvasRenderingContext2D => {
  if (canvas !== undefined) return canvas
  const node = document.createElement("canvas")
  const ctx = node.getContext("2d")
  if (ctx === null) {
    throw new Error("olai: no 2d canvas — cannot measure a title click")
  }
  canvas = ctx
  return ctx
}
