/**
 * A settled phrase, as it is typed at the caret.
 *
 * The recogniser's own whitespace around a phrase is its spelling, not the
 * person's (Chrome starts every phrase after the first with a space), so it is
 * trimmed. What decides the one space this adds is the text already before the
 * caret: none at the start of a field, none after whitespace, and none after an
 * opening bracket or quote, where the next word belongs against it. Nothing
 * else is added or changed — no capital, no full stop.
 */

/** What may stand right before a word without a space between them. */
const OPENS = /[\s([{"'“‘«]$/u

export const joined = (before: string, phrase: string): string => {
  const words = phrase.trim()
  if (words === "") return ""
  return before === "" || OPENS.test(before) ? words : ` ${words}`
}
