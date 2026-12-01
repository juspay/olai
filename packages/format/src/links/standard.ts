/**
 * WHERE A STANDARD LINK GOES — one function from a cut address (`@olai/prose`'s
 * `cut`: the path, the query and the fragment, cut once) to a place. The
 * references index, the dead-link reading and the page all ask it, so a
 * `[q](finishes.md?v=1)` is a link to `finishes.md` for all three.
 *
 * ## Which file, among the served ones
 *
 * Obsidian writes a link in its standard form as a NAME as often as a path:
 * `[the plan](plan.md)` from any folder, `[the plan](plan)` with no suffix, a
 * heading by its words, `plan.md#Next steps`. Its help calls that form and
 * `[[plan]]` equivalent. So once the directory is in hand
 * ({@link standardPath}):
 *
 *   1. the path as written, beside the file that wrote it — the rule a path
 *      has always had here, and it wins whenever it names a served file;
 *   2. when it names none and has no suffix, the same path with a Markdown
 *      document's suffix — that path, in that folder, and no other;
 *   3. when that names none either, the path looked up as a wikilink's name is
 *      (`./wikilink.ts`'s `wikilinkPath`): from the top of the directory,
 *      beside the writer, as the end of a path, or a bare name in any folder.
 *
 * And the fragment, for a Markdown document ({@link landsOn}): a heading by
 * the words written, the way a wikilink's is, so `#Diet` and `#Why%20dogs%3F`
 * land where `#diet` and `#why-dogs` do; a block by its `^id`; and a line of
 * a search hit, `#L12`, which olai writes itself, untouched. Any other file's
 * fragment is the one written: a link that worked opens what it opened.
 */
import type { Cut } from "@olai/prose/cut.ts"
import { slugOf } from "@olai/prose/slug.ts"

import { type Address, addressOf } from "../address.ts"
import type { Claims } from "../kinds.ts"
import { isPicture } from "../serving.ts"
import { hasSuffix, isProse, type Names } from "./names.ts"
import { decodeHref, pathedOf } from "./paths.ts"
import { wikilinkPath } from "./wikilink.ts"

/**
 * The picture a markdown `![](…)` names, as a path relative to the served
 * directory — or `null` for a source this app does not draw at all.
 *
 * `from` is the file the markdown was written in: the outline, for a note; the
 * document itself, for a document. So a picture is resolved beside the text
 * that names it, just like a note link.
 *
 * Only a RELATIVE path to a picture survives: the address rule is
 * `./paths.ts`'s, and the extension allowlist is this one's. A page that
 * fetched a remote image would be a page that told a third party what someone
 * is reading, and an address off the allowlist is a way of drawing something
 * that is not a file in this directory.
 */
export const pictureOf = (claims: Claims, from: string, src: string): string | null => {
  const resolved = pathedOf(from, src)
  return resolved !== null && isPicture(claims, resolved) ? resolved : null
}

/** Where a standard link goes: a FILE of the directory — its path, with the
 *  query and the fragment the link carries on — or a ROW by its id (`#id`,
 *  the one link with no file half). */
export type Place =
  | { readonly kind: "file"; readonly path: string; readonly query: string | null; readonly fragment: string | null }
  | { readonly kind: "row"; readonly id: string }

/**
 * The place a link written in `from` goes, or `null` for an address this app
 * does not resolve — a scheme, a host, an absolute path (`./paths.ts`'s
 * refusals), a folder or a `.`. Resolved from the PATH alone: a query is
 * where the page lands, never which file it is, so `finishes.md?v=1` is
 * `finishes.md`. Which files the directory holds is not asked here: that is
 * {@link standardPath}'s question.
 */
export const placeOf = (from: string, link: Cut): Place | null => {
  if (link.path === "") return link.query === null && link.fragment !== null && link.fragment !== "" ? { kind: "row", id: link.fragment } : null
  const decoded = decodeHref(link.path)
  const last = decoded?.split("/").at(-1)
  if (decoded === null || last === "" || last === "." || last === "..") return null
  const path = pathedOf(from, link.path)
  if (path === null || path === "") return null
  return { kind: "file", path, query: link.query, fragment: link.fragment }
}

/** The address a place is in the grammar — a file, a heading, block or row
 *  of one ({@link landsOn}), or a row by its id — or `null` where the grammar
 *  has none. */
export const addressOfPlace = (claims: Claims, place: Place): Address | null =>
  place.kind === "row" ? addressOf(claims, null, place.id) : addressOf(claims, place.path, landsOn(claims, place.path, place.fragment))

/**
 * The served file a standard link to a file finds from `from` — the three
 * steps of the module header — or `null` when it finds none. `place` is its
 * {@link placeOf}, the first step's path.
 */
export const standardPath = (names: Names, claims: Claims, from: string, link: Cut, place: Place & { readonly kind: "file" }): string | null => {
  if (names.served.has(place.path)) return place.path
  if (!hasSuffix(claims, place.path)) {
    const document = documentSuffixes(claims).map((ext) => place.path + ext).find((path) => names.served.has(path))
    if (document !== undefined) return document
  }
  const written = decodeHref(link.path)
  return written === null ? null : wikilinkPath(names, claims, from, written)
}

/** The suffixes a Markdown document is served under — what a path with none
 *  is tried with. */
const documentSuffixes = (claims: Claims): ReadonlyArray<string> => {
  const suffixes: Array<string> = []
  for (const claim of claims.byKind.values()) {
    if (claim.holds === "text" && claim.kept && claim.opaque !== true) suffixes.push(...claim.exts)
  }
  return suffixes
}

/** A LINE OF A SEARCH HIT, as olai writes its own fragment for one. */
const LINE = /^L\d+$/

/**
 * The fragment a standard link lands on in the file `path`: in a Markdown
 * document, a heading by the words written (`#Diet`, `#Why%20dogs%3F`) and a
 * block by its `^id`; anything else — a row of an outline, a line of a search
 * hit, a section of an HTML page — as written.
 */
export const landsOn = (claims: Claims, path: string, fragment: string | null): string | null => {
  if (fragment === null || fragment === "" || LINE.test(fragment) || !isProse(claims, path)) return fragment
  const words = decodeHref(fragment) ?? fragment
  return words.startsWith("^") ? words : slugOf(words)
}

/**
 * Where a standard link lands among the served files, or `null` for one this
 * app does not resolve or one that finds no file. The page and the index
 * both ask it once the directory is in hand.
 */
export const standardAddress = (names: Names, claims: Claims, from: string, link: Cut): Address | null => {
  const place = placeOf(from, link)
  if (place === null) return null
  if (place.kind === "row") return addressOfPlace(claims, place)
  const path = standardPath(names, claims, from, link, place)
  return path === null ? null : addressOfPlace(claims, { ...place, path })
}
