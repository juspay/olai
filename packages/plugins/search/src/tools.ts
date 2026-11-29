/**
 * THE SEARCH ROW'S ONE AGENT VERB — the question two faces ask, on the face an
 * agent reads it from.
 *
 * It was an entry in `@olai/ops`' one closed `TOOLS` table, which meant a
 * general package spelled this row's vocabulary and a serve without this row
 * still advertised `search_nodes` to an agent — which is exactly the tool that
 * then answers no hits AND THE REASON, because core's own door refuses in words
 * when nobody is matching. A tool leaves with the row that owns it now
 * (juspay/olai#546), so a serve minus this row offers no search at all.
 *
 * The reader is one call onto `Asking.search`, the same envelope the ⌘K palette
 * reaches through `search.nodes` — one snapshot, one clock, one vocabulary, so
 * the two faces cannot be told different things. `./tools.test.ts` runs the
 * shared walk with this row's real matcher behind that door.
 */

import { SearchAnswer, SearchRequest } from "@olai/format"
import { read, type Tool } from "@olai/ops"

export const tools: ReadonlyArray<Tool> = [
  read(
    "nodes",
    "Search the directory",
    "Find nodes by title, id, `#tag` or note, and by what they are, using `text` operators: `is:`, `has:`, `date:`, `created:`, `changed:`, `prop:`, `-` to negate, `\"quoted phrases\"` and `OR`. Examples: `is:open`, `is:blocked`, `is:trashed`, `date:today`, `prop:pr`, `prop:agent=claude-opus`. A key declared `int` or `date` in `_olai/Properties.olai` also takes a span (`prop:records=190..200`, `prop:dispatched=2026-08-20..`); a range on any other key is refused. Every word must appear in the same node unless `OR` joins alternatives.\n\nResults carry `file:line`, ancestor titles, `parent` id (absent at a root; `path` is titles, writes take the id) and the node's fields. `withDesc: true` adds each hit's whole note as `desc`; it is off by default because notes are unbounded.\n\nScope with `file` (one outline) or `under` (a node and its subtree).\n\nIt also finds documents. Every hit carries `at` — `#id` for a node, the path for a `.md` — which tells them apart. A document matches by title, path (`2026-08-12` finds that day's note), `#tag`/`@mention`, and prose; it has no `file:line`, status or ancestors. `prop:` selects documents too, from YAML frontmatter. A hit carries the node's `after` edges, its `custom` properties and `matchedProps`.",
    // `@olai/format`'s, and so is what comes back — ONE declaration behind the
    // JSON Schema this tool advertises and the wire shape the palette's
    // `search.nodes` procedure carries, so the two faces cannot ask for
    // different things or be told different ones. The operator prose above and
    // the per-field prose in that schema are the same grammar described from
    // the two ends a caller reads it from.
    SearchRequest,
    SearchAnswer,
    (asking, args) => asking.search(args),
  ),
]
