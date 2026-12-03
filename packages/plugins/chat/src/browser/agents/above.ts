/**
 * WHICH ANCESTOR HAS AN AGENT, as a client join over readings this tab already
 * holds.
 *
 * A node's ancestry is a FORMAT/OUTLINES fact — no server map of node → nearest
 * agent exists, and none should: the answer moves whenever any ancestor's
 * binding or conversation moves, and the page readings already carry every fact
 * needed to join it in the tab. What this module owns is the other half of the
 * join, which is this row's own: the roster, and which crumb of a trail has a
 * conversation on it.
 *
 * ## Where the ancestry comes from, which is not here any more
 *
 * It used to be a walk over the page reading itself — every row's `parent`,
 * built lazily inside whatever tracking scope asked first. That is a
 * subscription to every cell of every row of every open page, and it landed
 * wherever the asking happened: the row menu's catalog asks this face while it
 * lists, so one `<For>` of somebody else's panel ended up with 686 sources
 * (Solid's WIDE_SCOPE_DEPS) and re-ran the whole catalog whenever any row
 * anywhere moved.
 *
 * A page's shape is the page's own fact, so outlines publishes it:
 * `Readings.ancestry(pane)` is a lookup BY NODE ID, derived once beside the
 * reading it is about (`olai-plugin-outlines`' `contracts/ancestry.ts`). This
 * row asks it for one id.
 *
 * ## Where the reading comes from
 *
 * `pageReadings()` is split per pane (`../pages.ts`), so the order is the panes'
 * own: the page the node is on answers, and a second pane's page is asked only
 * when the first did not hold it. That is what lets a row's `•••`, a palette
 * row and a split's two pages all share one answer without any of them naming
 * a pane.
 */
import { navigation } from "../navigation.ts"
import { pageReadings } from "../pages.ts"
import type { Roster } from "./answered.tsx"
import type { Row } from "./roster.ts"

/**
 * The ancestors of `node`, outermost first, from the open pages. Reading this
 * inside a memo tracks the panes and each page's ancestry table, so a moved
 * page or a started/stopped agent retargets it.
 *
 * THE FIRST PANE THAT HOLDS THE NODE ANSWERS, and the answer is the same
 * whichever that is — an ancestry is a fact about the vault and two open pages
 * cannot disagree about it. A pane that does not hold the node says so
 * (`undefined`), which is what tells it apart from a node drawn at the top of
 * its tree, whose trail is empty.
 */
export const trailOf = (node: string): ReadonlyArray<string> => {
  const nav = navigation()
  const readings = pageReadings()
  if (nav === undefined || readings === undefined) return []
  for (const pane of nav.panes()) {
    const found = readings.ancestry(pane.id)(node)
    if (found !== undefined) return found
  }
  return []
}

/** The nearest of these ancestors the live roster knows, or `undefined`. */
export const agentAbove = (trail: ReadonlyArray<string>, roster: Roster): Row | undefined => {
  // Reversed: the CLOSEST ancestor is the last crumb, and the pill names only
  // that one even where several ancestors have agents.
  for (let at = trail.length - 1; at >= 0; at--) {
    const row = roster.at(trail[at]!)
    if (row !== undefined) return row
  }
  return undefined
}

/** ...and the same answer for a node, resolved against the pages now open. */
export const agentAboveOf = (node: string, roster: Roster): Row | undefined =>
  agentAbove(trailOf(node), roster)
