/**
 * THE FILE ROW'S AGENT VERBS — one FILE made, one FILE gone, and nothing
 * between them that names a byte.
 *
 * They were entries in `@olai/ops`' one closed `TOOLS` table, which meant a
 * general package named this row's vocabulary and a serve without this row
 * still offered an agent a `files_delete` nothing stood behind. A tool leaves
 * with the row that owns it now (juspay/olai#546) — and these two are here
 * rather than beside the outline verbs because `create` and `delete` are cases
 * of THIS row's dispatch ({@link ./surface.ts}), which is what actually answers
 * them.
 *
 * THE UNIT IS A FILE, which is the fourth unit this surface admits and the one
 * that cost the most to say honestly: its undo story is GIT's rather than the
 * set's. `trash_restore` puts a record back; nothing spells a file back. What a
 * `files_delete` call can refuse YOU against is as long as what it can do, which
 * is argued where the request is declared (`@olai/format`'s `DeleteRequest`)
 * and said again in the tool's own description, because the description is the
 * agent's only manual.
 */

import { CreateRequest, DeleteRequest } from "@olai/format"
import { type Tool, write } from "@olai/ops"

export const tools: ReadonlyArray<Tool> = [
  write(
    "create",
    "Create an outline",
    "Start a new outline file under the served directory. `file` is a relative path claimed by the configured outline row (no absolute paths, no `..`); refused if that file already exists. This is how a brand-new outline is born: `outlines_add` only writes into outlines that are already loaded.\n\nSEED IT WITH EVERYTHING YOU ALREADY KNOW. `seed` is a whole capture — the same fields and the same nested `children` `outlines_add` takes — so a new outline and the dozen nodes in it are ONE call: one validation, one atomic write, one commit. A seed that is refused anywhere in its tree leaves NO file behind, which is why this beats creating an empty outline and filling it afterwards (that way, a refused second call leaves an empty outline nobody asked for). Create without a `seed` only when you genuinely do not know yet what goes in it; `outlines_add` fills it later, and takes the same `children`. A seed meets the same refusals a capture does, including the one that matters here: a node born `done` with an unfinished task born under it in the same call is refused, and no file is created.\n\nTWO FILENAMES ARE A CONVENTION rather than a choice, and both are minted under `_olai/` — where olai puts the files it names itself, rather than at the top level of somebody else's directory. `_olai/Inbox.olai` is where a captured line goes when the directory has no inbox yet, and `_olai/Pins.olai` is where a pin goes when it has no shelf (`outlines_index` says how to look for either one first, and how a directory that keeps its own elsewhere is found — the reading matches the convention stem directly under `_olai/`, using any node-holding suffix; the configured outline row supplies the mint suffix). Seed it with the line or the address — one call, so a refused write leaves no empty file behind.",
    CreateRequest,
    { op: "create" },
  ),
  write(
    "delete",
    "Delete a file",
    "Remove ONE file entirely: a `.md` document of any content, or an `.olai` outline holding NO records. The file leaves the directory, sidebar and live collections on the write's revision and waits for `git_commit`. That is also the undo story: there is no file trash; git's history is all that survives. `trash_restore` returns a RECORD; nothing returns a FILE.\n\nRefused, each naming what to settle first:\n- an outline still carrying records — use `outlines_trash` per record, not this;\n- a document still named by a live title/note link, a served body link, or a declared `doc` property — remove or re-point the reference first;\n- a path the set does not hold — answered with the closest path;\n- a file the set could not read — answered with the validator's rows, because dropping unseen bytes is a loss.\n\n`.html`, `.csv`, images and `.pdf` are shown, never written by olai: refused however empty. A dead pin row, a stale link, or a `path` property is not yours to settle — only a declared `doc` property promised a target.\n\nNot in `outlines_apply`. There is no `was`: the path is the condition.",
    DeleteRequest,
    { op: "delete" },
  ),
]
