/**
 * WHAT A NOTE EMBED SHOWS OF THE NOTE — `![[Dog]]`, `![[Dog#Diet]]`,
 * `![[Dog#^fact1]]` — cut out of the note's prose (its frontmatter already
 * taken off) by where the parse says each block starts and ends, so an embed
 * draws the very characters the note holds there and reads them again as a
 * text of their own.
 *
 *   - No `#` part: all of it.
 *   - A heading: from that heading to just before the next heading of its
 *     level or higher, found by the rule a link to a heading lands by — the
 *     slug of the last `#` part, against each heading's slug as the reading
 *     numbers it (`./read.ts`), so `![[Dog#Diet]]` shows what `[[Dog#Diet]]`
 *     opens at. A heading inside a quote or a list shows the whole of the
 *     block that holds it: the cut is never made inside a block.
 *   - A block, `#^fact1`: the block that carries that id (`./block.ts`) — a
 *     paragraph, an item, or the list, quote or table an id on its own line
 *     names.
 *
 * A `#` part that names nothing there is said to be missing, never drawn as
 * the whole note; so is any part of a text the parser could not read, which
 * has no blocks to cut.
 */
import type { Heading, Nodes, Root } from "mdast"

import { guarded } from "./parse.ts"
import { readTree } from "./read.ts"
import { slugOf } from "./slug.ts"

/** What an embed shows: some of the note's prose, or that its `#` part names
 *  nothing in the note. */
export type Part =
  | { readonly kind: "shown"; readonly text: string }
  | { readonly kind: "missing" }

const MISSING: Part = { kind: "missing" }

/** One run of characters of the text, by offset. */
interface Run {
  readonly start: number
  readonly end: number
}

/** What an embed with these `#` parts shows of `prose`. */
export const partOf = (prose: string, fragments: ReadonlyArray<string>): Part => {
  const last = fragments.at(-1) ?? ""
  if (last === "") return { kind: "shown", text: prose }
  const parsed = guarded(prose)
  if (parsed.refused !== undefined) return MISSING
  const run = last.startsWith("^") ? blockRun(parsed.tree, last.slice(1)) : headingRun(parsed.tree, slugOf(last))
  return run === null ? MISSING : { kind: "shown", text: prose.slice(run.start, run.end).trimEnd() }
}

const runOf = (node: Nodes): Run | null => {
  const start = node.position?.start.offset
  const end = node.position?.end.offset
  return start === undefined || end === undefined ? null : { start, end }
}

/** The part under the heading whose slug is `slug`. */
const headingRun = (tree: Root, slug: string): Run | null => {
  if (slug === "") return null
  // Every heading, in the order the reading lists them, each with the top
  // block it sits in — so the two lists are one list.
  const headings: Array<{ readonly node: Heading; readonly top: number }> = []
  const visit = (node: Nodes, top: number): void => {
    if (node.type === "heading") headings.push({ node, top })
    if ("children" in node) for (const child of node.children) visit(child, top)
  }
  tree.children.forEach((child, top) => visit(child, top))
  const at = readTree(tree).headings.findIndex((heading) => heading.slug === slug)
  const found = headings[at]
  if (found === undefined) return null
  const block = tree.children[found.top] as Nodes
  if (block !== found.node) return runOf(block)
  const start = runOf(found.node)?.start
  if (start === undefined) return null
  const next = tree.children.slice(found.top + 1).find((child) => child.type === "heading" && child.depth <= found.node.depth)
  return { start, end: next === undefined ? (tree.position?.end.offset ?? start) : (runOf(next)?.start ?? start) }
}

/** The block that carries the id `id`. */
const blockRun = (tree: Root, id: string): Run | null => {
  const find = (node: Nodes): Nodes | null => {
    if (node.data?.blockId === id) return node
    if (!("children" in node)) return null
    for (const child of node.children) {
      const found = find(child)
      if (found !== null) return found
    }
    return null
  }
  const found = find(tree)
  return found === null ? null : runOf(found)
}
