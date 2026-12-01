/**
 * THE ALPHABETS OF OBSIDIAN'S NAMED MARKS, each written once: what the
 * parser's constructs read (`./callout.ts`, `./block.ts`) and what the
 * parser-free shortcuts recognise (`./preview.ts`, `./plain.ts`). Its own
 * module, holding no parser, so a shortcut drawn at first paint carries none.
 */

/** A callout's type, `[!type]`: letters, digits, `-` and `_` — the body of a
 *  regular expression's character class. */
export const CALLOUT_TYPE = "A-Za-z0-9_-"

/** A block id, `^fact1`: letters, digits and `-` — likewise. */
export const BLOCK_ID = "A-Za-z0-9-"

/** Whether a character code is one of a class's, for a construct reading
 *  one code at a time. */
const inClass = (body: string): ((code: number | null) => boolean) => {
  const one = new RegExp(`^[${body}]$`)
  return (code) => code !== null && one.test(String.fromCharCode(code))
}

/** A character a callout's type is spelled in. */
export const calloutTypeCode = inClass(CALLOUT_TYPE)

/** A character a block id is spelled in. */
export const blockIdCode = inClass(BLOCK_ID)
