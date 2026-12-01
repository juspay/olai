/**
 * THE SIZE OBSIDIAN WRITES ON A PICTURE: a width, `100`, or a width and a
 * height, `100x20` — after the bar of an embed (`![[handle.png|100]]`) and of
 * a standard picture's words (`![the handle|100](handle.png)`), or as a
 * standard picture's words alone (`![100](handle.png)`). One reader for both,
 * so the two spellings cannot size a picture differently.
 */

/** The size `text` writes, or nothing. */
export const sizeOf = (text: string | null): string | undefined =>
  text !== null && /^\d+(?:x\d+)?$/.test(text) ? text : undefined

/** A standard picture's words, cut from the size written after their last
 *  bar — or the whole of them a size, which leaves no words. */
export const sizedWords = (alt: string): { readonly words: string; readonly size?: string } => {
  const whole = sizeOf(alt)
  if (whole !== undefined) return { words: "", size: whole }
  const bar = alt.lastIndexOf("|")
  const size = bar === -1 ? undefined : sizeOf(alt.slice(bar + 1).trim())
  return size === undefined ? { words: alt } : { words: alt.slice(0, bar).trim(), size }
}
