/**
 * SHORT TEXTS MADE FROM THE MARKS, generated from a fixed seed: Obsidian's
 * and Markdown's own, mixed, so a property asked of all of them holds of the
 * shapes nobody thought to write down. The same texts every run.
 */
const PIECES = [
  "%%", "%", "==", "=", "^ab", "^", " ", "  ", "\t", "\n", "\n\n", "> ", "- ", "1. ", "* ",
  "> [!note] T", "> [!tip]- ", "# ", "## ", "word", "x", "`", "```", "[[a]]", "![[b#c]]", "[[a#^id]]",
  "#tag", "@sam", "|", "| a |", "|---|", "~~", "*", "**", "\\", "[x](y.md)", "![p|20](q.png)", "<b>", "- [ ] ",
]

/** A seeded generator: the same texts every run. */
const seeded = (seed: number): (() => number) => {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

/** `count` texts of up to `pieces` pieces each, drawn from the marks and
 *  any `more` a test needs among them. */
export const generatedTexts = (count: number, pieces: number, seed = 7, more: ReadonlyArray<string> = []): ReadonlyArray<string> => {
  const next = seeded(seed)
  const from = [...PIECES, ...more]
  return Array.from({ length: count }, () => {
    const length = 1 + Math.floor(next() * pieces)
    let text = ""
    for (let at = 0; at < length; at++) text += from[Math.floor(next() * from.length)]
    return text
  })
}
