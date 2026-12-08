/**
 * NOW'S OWN ADDRESS — `/now`, and `/now/<word>` for one of its parts, which
 * takes a filter the way a narrowable page does (`/now/agenda?q=is%3Atodo`).
 * The bare `/` stays the front page and the first outline's `/?q=…` and
 * `/#<id>` keep their meaning; this is the address a part, a link or an older
 * page's address answers with.
 */
import { defineSelfDrawnRoute, type Route } from "olai-plugin-navigation/routes"
import { nowPartHref } from "./index.ts"

export interface NowAddress {
  /** The part this address opens, by its word. */
  readonly part?: string
}

const WORD = /^[a-z][a-z0-9-]*$/

export const nowRoute = defineSelfDrawnRoute<NowAddress>({
  claims: [{ kind: "exact", path: "/now" }, { kind: "prefix", path: "/now/" }],
  parse: (pathname) => {
    if (pathname === "/now") return {}
    const word = pathname.slice("/now/".length)
    return WORD.test(word) ? { part: word } : null
  },
  href: (value) => value.part === undefined ? "/now" : nowPartHref(value.part),
  breadcrumb: () => "Now",
  narrowable: true,
})

/** Now with one part unfolded and in view, narrowed by `filter` when given. */
export const nowPartRoute = (part: string, filter?: string): Route =>
  ({ ...nowRoute.to({ part }), ...(filter === undefined || filter === "" ? {} : { filter }) })
