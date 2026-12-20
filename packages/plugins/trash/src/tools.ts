/**
 * THE TRASH ROW'S AGENT VERBS — the way back out of the pile, and the way to
 * end it.
 *
 * They were entries in `@olai/ops`' one closed `TOOLS` table, which meant a
 * general package named this row's vocabulary and a serve without this row
 * still offered an agent an `trash_empty` nothing stood behind. A tool leaves
 * with the row that owns it now (juspay/olai#546).
 *
 * THE UNIT IS THE WHOLE PILE, and that is the rule rather than an exception to
 * it: `trash_empty` names the `_olai/Trash.olai` the set already serves and
 * empties it whole — every record in it or none, and nothing that could name
 * part of one. `trash_restore` is the other half, and the only undo a RECORD
 * has; a file deleted has git's and nothing else's.
 */

import { EmptyRequest, UntrashRequest } from "@olai/format"
import { type Tool, write } from "@olai/ops"

export const tools: ReadonlyArray<Tool> = [
  write(
    "restore",
    "Put a subtree back",
    "Take a node and everything under it back OUT of `_olai/Trash.olai` — the inverse of `outlines_trash`. The subtree comes back intact with its ids, and it lands LAST among its new siblings (the trash does not record where in a row a node sat). Where it lands: by default the outermost scaffold title is the outline it came from, and the rest of the ancestor-title chain is matched inside that outline; the call is refused — naming what it found — when that file is gone or the chain matches nowhere or more than one place; give `parent` (it goes under that node) or `file` (top level of that outline) to decide instead. An ancestor the removal leaves empty in the trash is tidied away, provided it is the bare title scaffold `outlines_trash` wrote and nothing still names it. Work in the trash is over, so nothing in it is unfinished — and that exemption ends HERE, in both directions. A subtree holding a `todo` or `doing` that comes back under a `done` ancestor takes that ancestor's mark off; and any `done` INSIDE what comes back, standing over unfinished work in it, comes off too — those marks were true while the branch was over and are false the moment it is live again. The answer's `nudge` names every one of them. Nothing is refused: the trash is not a place you can edit a mark, so a refusal would strand the subtree there.",
    UntrashRequest,
    { op: "untrash" },
  ),
  write(
    "empty",
    "Empty the trash",
    "PERMANENTLY DELETE every record in `_olai/Trash.olai`. This destroys RECORDS (`files_delete` destroys files). `outlines_trash` puts a node away; `trash_restore` is the way out; this stops carrying the pile. What survives is git history — the file is rewritten empty through the usual gate.\n\nIt names the TRASH, never a node: the unit is the pile, because a bin is emptied rather than picked through. Use the path `outlines_index` lists; an `Archive.olai` is not the trash and is refused.\n\nRefused: an outline the set does not hold; an outline that is not the trash; an empty trash; and — the one to plan around — a record OUTSIDE the trash still pointing in. Ids move with a trashed node, so a mirror, `see`, `after` or declared `ref`/`node` property in a live outline keeps resolving at it; deleting would leave that reference naming nothing. The refusal names each record with `file:line` and the field. Re-point or retire them, or `trash_restore` them, and call again. A `.md` named by a relative note link is a file and is untouched.\n\n`was` is the count you expect — worth sending whenever a number was shown. A re-plan against a newer snapshot silently widens the delete; with `was`, that is a refusal naming both counts.\n\n`force: true` empties anyway: every reference into the deleted records is retired — a placement showing one is removed, and the id is dropped from `see`/`after`/`blocks` and from declared `ref`/`node` values. The rows holding those references stay, with everything else they say.",
    EmptyRequest,
    { op: "empty" },
  ),
]
