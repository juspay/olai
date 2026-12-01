/**
 * WHERE A LINK'S FRAGMENT LANDS IN A FILE — the one rule a standard link
 * (`./standard.ts`) and a wikilink (`./wikilink.ts`) both land by.
 */
import { slugOf } from "@olai/prose/slug.ts"

import { SOURCE_LINE } from "../address.ts"
import type { Claims } from "../kinds.ts"
import { isProse } from "./names.ts"
import { decodeHref } from "./paths.ts"

/**
 * The fragment a link lands on in the file `path`, or `null` for the file
 * itself.
 *
 *   - A line of a file, `#L12`, as olai writes one: as written, in any file.
 *   - In a Markdown document: a block by its `^id`, and a heading by the
 *     words written (`#Diet`, `#Why%20dogs%3F`), which land where `#diet` and
 *     `#why-dogs` do — the way olai names headings.
 *   - In any other file: a `^` part names nothing there, and the file opens;
 *     anything else — a row of an outline, a section of an HTML page — as
 *     written, so a link that worked opens what it opened.
 */
export const landsOn = (claims: Claims, path: string, fragment: string | null): string | null => {
  if (fragment === null || fragment === "") return null
  if (SOURCE_LINE.test(fragment)) return fragment
  const words = decodeHref(fragment) ?? fragment
  if (!isProse(claims, path)) return words.startsWith("^") ? null : fragment
  return words.startsWith("^") ? words : slugOf(words)
}
