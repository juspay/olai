/**
 * WHERE A LINK LANDS — the one answer both kinds give: the place it found, or
 * that it found nothing and what it looked for. A standard link looks for a
 * path beside the file that wrote it, and then for the name it spells
 * (`./standard.ts`); a wikilink looks for a name across the directory
 * (`./wikilink.ts`). The dead-link reading (`../references/dead.ts`), the
 * referrers (`../references/referring.ts`) and the page (`@olai/markdown-ui`'s
 * `rewrite/links.ts` for a standard link, `wikilinks.ts` for a `[[name]]`) ask
 * this, so a link is dead for an agent exactly when it is drawn dead, and live
 * exactly when it counts where it lands.
 *
 * Nothing here parses: a link arrives already read (`@olai/prose`'s `Cut` and
 * `WikilinkName`), and the modules this reaches hold the directory's names and
 * the address grammar, never the parser.
 */
import { cut, type Cut } from "@olai/prose/cut.ts"
import type { WikilinkName } from "@olai/prose/wikilink.ts"

import type { Address } from "../address.ts"
import type { NamedLink } from "../document.ts"
import type { Claims } from "../kinds.ts"
import type { Names } from "./names.ts"
import { addressOfPlace, type Place, placeOf, standardAddress } from "./standard.ts"
import { wikilinkAddress } from "./wikilink.ts"

/** The address a link found, or the path or name it looked for and did not. */
export type Landing =
  | { readonly found: Address }
  | { readonly lookedFor: string }

/** Where a standard link lands among the files `names` holds, or `null` for
 *  one this app does not resolve (`./standard.ts`'s `placeOf`) or one the
 *  address grammar has no address for. What it looked for, when it finds
 *  nothing, is the path as written beside the file that wrote it.
 *
 *  A PICTURE is found by that path alone, never by the name it spells: the
 *  page draws `![](x.png)` from the path as written (`./standard.ts`'s
 *  `pictureOf`), and a picture the page cannot draw is one the reading calls
 *  dead. */
export const standardLanding = (
  names: Names,
  claims: Claims,
  from: string,
  link: Cut & { readonly picture?: boolean },
  place: Place | null = placeOf(from, link),
): Landing | null => {
  if (place === null) return null
  if (place.kind === "row") {
    const found = addressOfPlace(claims, place)
    return found === null ? null : { found }
  }
  const found = link.picture === true
    ? (names.served.has(place.path) ? addressOfPlace(claims, place) : null)
    : standardAddress(names, claims, from, link, place)
  return found === null ? { lookedFor: place.path } : { found }
}

/** Where a wikilink lands from `from`, or `null` for one that names no file
 *  to look for — a heading of the writer, written somewhere with none. */
export const wikilinkLanding = (
  names: Names,
  claims: Claims,
  from: string,
  link: WikilinkName,
): Landing | null => {
  const found = wikilinkAddress(names, claims, from, link)
  if (found !== null) return { found }
  return link.target === "" ? null : { lookedFor: link.target }
}

/**
 * The address a link the index filed by NAME lands on ({@link NamedLink}) —
 * a wikilink's, or a standard link's, which carries the address it was
 * `written` with and is resolved by the standard rule, path as written first
 * ({@link standardAddress}).
 */
export const nameAddress = (names: Names, claims: Claims, from: string, name: NamedLink): Address | null =>
  name.written === undefined ? wikilinkAddress(names, claims, from, name) : standardNameAddress(names, claims, from, name.written)

/**
 * WHERE EACH STANDARD LINK THE INDEX FILED AS A NAME LANDS, kept as a
 * wikilink's landing is (`./wikilink.ts`'s `LANDINGS`): by the name index it
 * was asked of, then by the writer's folder and the address as written,
 * since nothing else of the writer moves the answer. A reading asks the same
 * link again on every read; this is what makes the second ask a lookup.
 */
const STANDARD_LANDINGS = new WeakMap<Names, Map<string, Address | null>>()

const standardNameAddress = (names: Names, claims: Claims, from: string, written: string): Address | null => {
  if (claims !== names.claims) return standardAddress(names, claims, from, cut(written))
  const key = `${from.slice(0, Math.max(0, from.lastIndexOf("/")))}\0${written}`
  let memo = STANDARD_LANDINGS.get(names)
  if (memo === undefined) {
    memo = new Map()
    STANDARD_LANDINGS.set(names, memo)
  }
  const held = memo.get(key)
  if (held !== undefined) return held
  const found = standardAddress(names, claims, from, cut(written))
  memo.set(key, found)
  return found
}
