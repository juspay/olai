/**
 * THE PAGE AS "WHAT IS ABOVE EACH NODE", answered for ONE node at a time and
 * derived beside the reading it is about — `../contracts/ancestry.ts`'s lookup,
 * implemented where the tree is held.
 *
 * ## Why it is here and not in the asker
 *
 * It was a walk in a consumer (`olai-plugin-chat`'s `agents/above.ts`), built
 * lazily inside whatever tracking scope asked first — a row's `•••` catalog,
 * an agent pill, a palette row. A walk of the reading reads `kind`, `id`,
 * `parent` and `children` of every row, so that scope subscribed to all of
 * them: 686 sources on one `<For>` of the row menu, re-running the catalog
 * whenever any cell of any row of any open page moved (Solid's
 * WIDE_SCOPE_DEPS). The answer is the same for every asker, so it is derived
 * once per pane, by the row that owns the page, and an asker asks about one
 * id.
 *
 * ## NOBODY READS THE WHOLE PAGE, which is the shape of this file
 *
 * A by-id index is the one thing a walk UP needs and the one thing a nested
 * array cannot give without being read whole, so the reading is cut into
 * scopes the way the tree is: `mapArray` gives every row a scope of its own,
 * in which it reads ITS two cells (`kind`, its id) and puts itself in a plain
 * register, and forces the rows under it. A row's scope therefore tracks its
 * own cells and its own children — never a page — and the deepest fan-in here
 * is one page's ROOT count rather than its row count.
 *
 * The register is plain, and the ANSWER is where the tracking happens: the
 * caller's scope reads `parent` off each row on the asked node's own chain, so
 * it subscribes to that chain and nothing else — a handful of sources for a
 * question whose answer is a handful of crumbs. That is the true dependency,
 * and it is why there is no `untrack` in this file.
 *
 * {@link Reading.at} is the one coarse source in it: a row that LEAVES the
 * page takes its scope (and its entry) with it, and the chain the caller read
 * cannot report its own disappearance. The generation is the page's own "the
 * answer moved", one source, and it is what makes a torn-down row an answer
 * that gets asked again.
 *
 * ## LAZY, because most pages are never asked
 *
 * Only a tab with a chat in it asks at all, and then only about the handful of
 * nodes a roster names. A pane nobody asks about builds no register and makes
 * no scopes.
 */

import type { Row as TreeRow, PageReading, Shown } from "@olai/format"
import { type Accessor, createMemo, mapArray, onCleanup } from "solid-js"

export type { Ancestry } from "../contracts/ancestry.ts"
import type { Ancestry } from "../contracts/ancestry.ts"

/**
 * WHERE THE ROWS PUT THEMSELVES, and what the page already states.
 *
 * Plain maps rather than stores: what is reactive is each row's own scope,
 * which keeps its entry here, and the caller's reads of the cells it walks.
 * `trails` is the answer a page has already walked — a zoomed subject's
 * ancestry, a day entry's — and `rows` is a row by the id it shows, which is
 * also a mirror's: a mirror is keyed by the record it SHOWS, the same node its
 * crumbs are about.
 */
interface Register {
  readonly rows: Map<string, TreeRow>
  readonly trails: Map<string, ReadonlyArray<string>>
}

const NOTHING: ReadonlyArray<TreeRow> = []

/** The id a row is about, or `undefined` for a row that is not a node. */
const shownBy = (row: TreeRow): string | undefined =>
  row.kind === "node" || row.kind === "mirror" ? row.shows.node.id : undefined

/**
 * ONE ROW'S SCOPE: it puts itself in the register and forces the rows under
 * it, each of which gets a scope of the same shape.
 *
 * The returned accessor is how a row's PARENT forces it, which is what makes
 * the register whole without anything reading the page: the index below forces
 * the roots, each root forces its children, and the fan-in of any one scope is
 * that row's own children.
 */
const indexRow = (row: TreeRow, into: Register): Accessor<void> => {
  const under = mapArray(
    () => (row.kind === "node" || row.kind === "mirror" ? row.children : NOTHING),
    (child) => indexRow(child, into),
  )
  return createMemo(() => {
    const id = shownBy(row)
    if (id !== undefined) {
      into.rows.set(id, row)
      // The forgetting is this row's own disposal — a row that left the page
      // is not a row the next question may be answered from.
      onCleanup(() => { if (into.rows.get(id) === row) into.rows.delete(id) })
    }
    for (const force of under()) force()
  })
}

/** ...and one dated entry's: the trail it already carries, said once. */
const indexTrail = (
  entry: { readonly shows: { readonly node: { readonly id: string } }; readonly trail: ReadonlyArray<{ readonly node: { readonly id: string } }> },
  into: Register,
): Accessor<void> =>
  createMemo(() => {
    const id = entry.shows.node.id
    into.trails.set(id, entry.trail.map((crumb) => crumb.node.id))
    onCleanup(() => { into.trails.delete(id) })
  })

/** The dated entries of a day or an agenda, whichever this page is, as one
 *  list of lists — the two kinds hold them under different keys and neither
 *  says anything else this module wants. */
const groupedIn = (shows: Shown): ReadonlyArray<ReadonlyArray<Parameters<typeof indexTrail>[0]>> => {
  const nodesIn = (groups: ReadonlyArray<{ readonly nodes: ReadonlyArray<Parameters<typeof indexTrail>[0]> }>) =>
    groups.map((group) => group.nodes)
  switch (shows.kind) {
    case "day": return nodesIn(shows.groups)
    case "agenda": return [
      ...nodesIn(shows.agenda.today),
      ...[...shows.agenda.overdue, ...shows.agenda.upcoming].flatMap((day) => nodesIn(day.groups)),
    ]
    default: return []
  }
}

const registerOf = (shows: Shown | undefined): Register => {
  const into: Register = { rows: new Map(), trails: new Map() }
  if (shows === undefined) return into
  const force = (forcing: Accessor<ReadonlyArray<Accessor<void>>>): void => {
    for (const one of forcing()) one()
  }
  switch (shows.kind) {
    case "outline":
      force(mapArray(() => shows.rows, (row) => indexRow(row, into)))
      break
    case "node":
      if (shows.zoomed.kind === "node") {
        const zoomed = shows.zoomed
        force(mapArray(() => [zoomed], (one) => indexTrail(one, into)))
        force(mapArray(() => zoomed.children, (row) => indexRow(row, into)))
      }
      break
    case "day":
    case "agenda":
      for (const nodes of groupedIn(shows)) {
        force(mapArray(() => nodes, (entry) => indexTrail(entry, into)))
      }
      break
  }
  return into
}

/** One page's answer for a node, read where the caller asks it: every `parent`
 *  on the chain is a read of that row's own cell, so the caller subscribes to
 *  the chain and to nothing beside it. */
const ancestryIn = (into: Register, node: string): ReadonlyArray<string> | undefined => {
  const told = into.trails.get(node)
  if (told !== undefined) return told
  const row = into.rows.get(node)
  if (row === undefined) return undefined
  const parentOf = (one: TreeRow): string | undefined =>
    one.kind === "node" || one.kind === "mirror" ? one.shows.node.parent : undefined
  const out: Array<string> = []
  const seen = new Set([node])
  let parent = parentOf(row)
  // A walk and not a recursion: a set the validator would condemn has loops,
  // and a crumb trail that never ends is worse than a short one.
  while (parent !== undefined && !seen.has(parent)) {
    // A page that STATES an ancestor's trail has already walked above it (a
    // zoomed subject, a day entry). The rows stop at that node, so splice the
    // stated trail in front and stop: every crumb above it is in there,
    // already outermost first.
    const above = into.trails.get(parent)
    if (above !== undefined) {
      out.unshift(...above, parent)
      break
    }
    out.unshift(parent)
    seen.add(parent)
    const next = into.rows.get(parent)
    parent = next === undefined ? undefined : parentOf(next)
  }
  return out
}

export const createAncestry = (
  page: Accessor<PageReading | undefined>,
  /** How many frames this reading has moved on — see the header. */
  at: Accessor<number>,
): Accessor<Ancestry> => {
  const register = createMemo(() => registerOf(page()?.shows), { lazy: true })
  const lookup: Ancestry = (id) => {
    at()
    return ancestryIn(register(), id)
  }
  return () => lookup
}
