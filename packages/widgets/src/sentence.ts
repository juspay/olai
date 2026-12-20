/**
 * THE AGENT'S OWN WORDS — the sentence on top, a title, a caption, a reason — held to
 * one rule: plain text, within its length, carrying no address and no long
 * number. A sentence is drawn as text and never as a link or markup, so the
 * rule refuses what would only make sense as one, and what a hostile text
 * would try to smuggle through an agent: an address, a mailbox, a phone or
 * account number.
 */

/** The longest each kind of sentence may be, in characters. */
export const LENGTHS = { sentence: 240, why: 140, title: 40, caption: 40 } as const

/** Why `text` is refused as the agent's `what`, or `undefined` when it holds. */
export const refusalOf = (text: string, max: number, what: string): string | undefined => {
  if (text.trim() === "") return `The ${what} is empty; write a few plain words.`
  if ([...text].length > max) return `The ${what} is longer than ${max} characters; shorten it.`
  // eslint-disable-next-line no-control-regex -- control characters are what this refuses
  if (/[\u0000-\u001f\u007f]/.test(text)) return `The ${what} must be one line of plain text, with no line breaks.`
  if (/[<>`[\]]/.test(text)) return `The ${what} must be plain text, with no markup.`
  if (/:\/\/|www\.|@/i.test(text)) return `The ${what} may not carry an address; say it in words.`
  if (/\d{7,}/.test(text)) return `The ${what} may not carry a run of seven or more digits.`
  return undefined
}
