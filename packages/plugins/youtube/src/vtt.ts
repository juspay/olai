/**
 * WEBVTT TO PLAIN TEXT: what was said, one line per caption line, nothing else.
 *
 * Dropped: the `WEBVTT` header block (with YouTube's `Kind:` and `Language:`
 * lines), `NOTE`, `STYLE` and `REGION` blocks, cue identifiers, timing lines,
 * every inline tag (`<c>`, `<00:00:01.000>`, `<v Speaker>`) and blank lines.
 * Character references are decoded.
 *
 * YouTube's automatic captions roll: each cue repeats the line before it, and
 * between two cues a ten-millisecond cue repeats it again. So a line equal to
 * the last one kept is a repeat, and is dropped. Written captions do not roll,
 * and a speaker who really says the same line twice in a row loses one copy,
 * which is the price of reading the automatic ones at all.
 */

const ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: "\"",
  apos: "'",
  nbsp: " ",
  lrm: "",
  rlm: "",
}

/** Character references, decoded. A numeric one that names no Unicode scalar
 *  value (past U+10FFFF, or a lone surrogate) is left as written: a caption
 *  track is a stranger's text, and one bad reference must not end a call.
 *  The result is plain text, never markup: `&lt;` becomes `<` by design, so
 *  no reader may treat it as safe HTML. */
const decode = (text: string): string =>
  text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (whole, name: string) => {
    if (!name.startsWith("#")) return Object.hasOwn(ENTITIES, name) ? ENTITIES[name]! : whole
    const point = name[1] === "x" || name[1] === "X" ? Number.parseInt(name.slice(2), 16) : Number.parseInt(name.slice(1), 10)
    const scalar = point <= 0x10ffff && (point < 0xd800 || point > 0xdfff)
    return scalar ? String.fromCodePoint(point) : whole
  })

/** A cue line without its tags (`<c>`, `<00:00:01.000>`, `<v Speaker>`):
 *  every `<` up to the next `>` is dropped, and a `<` with no `>` after it is
 *  kept, with the rest of the line, as written. What comes out is text for an
 *  agent to read, never markup, so this only takes the tags out of the way of
 *  the words; it does not, and need not, make anything safe as HTML. */
const untagged = (line: string): string => {
  let out = ""
  let at = 0
  for (;;) {
    const open = line.indexOf("<", at)
    const close = open === -1 ? -1 : line.indexOf(">", open + 1)
    if (close === -1) return out + line.slice(at)
    out += line.slice(at, open)
    at = close + 1
  }
}

export const vttToText = (vtt: string): string => {
  const kept: Array<string> = []
  const blocks = vtt.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split(/\n[ \t]*\n/)
  for (const block of blocks) {
    const lines = block.split("\n").filter((line) => line.trim() !== "")
    const timing = lines.findIndex((line) => line.includes("-->"))
    // The header, NOTE, STYLE and REGION blocks carry no timing line; a cue
    // always does, with its identifier (if any) before it.
    if (timing === -1) continue
    for (const line of lines.slice(timing + 1)) {
      const text = decode(untagged(line)).replace(/\s+/g, " ").trim()
      if (text !== "" && text !== kept.at(-1)) kept.push(text)
    }
  }
  return kept.join("\n")
}
