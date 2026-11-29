/**
 * THE DOCUMENT ROW'S AGENT VERBS — the five tools that name a `.md`.
 *
 * They were entries in `@olai/ops`' one closed `TOOLS` table, which meant a
 * general package spelled this row's vocabulary and a serve without this row
 * still advertised `markdown_read` to an agent nothing would answer. A tool
 * leaves with the row that owns it now (juspay/olai#546).
 *
 * THE UNIT IS A WHOLE DOCUMENT, and it is the closest this surface comes to
 * file access while deliberately not being it: these five name a `.md` the SET
 * serves, and every write hands the gate its text ENTIRELY — `markdown_write`
 * as the caller sent it, `markdown_edit` as the planner spliced it from one
 * quoted passage — through the same plan → validate → stage → rename → commit
 * gate every other write goes through, while `markdown_read` answers out of the
 * same snapshot every other read answers from. So there is no offset, no range
 * and nothing for a caller to splice at either end: an edit QUOTES the words it
 * replaces, and is refused unless they are there exactly once. `markdown_index`
 * is that closure said out loud: what an agent may read is what the served set
 * holds, so the listing IS the namespace and there is no directory walk under
 * it.
 *
 * THE READS CAME LATE (`md-second-class`) and their absence was not a policy:
 * an agent could `markdown_create` a file it could never read back, and
 * `markdown_write`'s `was` — the conditional write that refuses to land on
 * words nobody saw — asked callers for text no tool of theirs could fetch. A
 * surface with a write and no read is not a narrow surface, it is a broken one.
 *
 * THE PASSAGE AND THE VERSION CAME TOGETHER (juspay/olai#744), for one cost: a
 * one-line change to a long note used to be the note three times over — read
 * whole, written whole, and its old text again as `was`. `markdown_edit` sends
 * the passage, `version` stands in for the old text, and `fields: []` asks
 * whether a held copy is still current for the price of a stamp.
 */

import {
  CreateDocumentRequest,
  DocumentAnswer,
  DocumentBody,
  DocumentRequest,
  EditDocumentRequest,
  WriteDocumentRequest,
} from "@olai/format"
import { NoArgs, read, type Tool, write } from "@olai/ops"

export const tools: ReadonlyArray<Tool> = [
  read(
    "index",
    "List documents",
    "Every document under the served directory — every `.md` the set serves — with the line it opens with, how big it is, and the named facts its frontmatter writes. The map for the other kind of file, exactly as `outlines_index` is the map for the outlines: enough to choose one, never the text of all of them.\n\n`title` IS DERIVED, NOT DECLARED. It is the document's first non-blank line with its heading marks taken off (`# Finishes` is a document called Finishes), because a `.md` has no record for a name to be written on — it is the same name the app draws in document listings. Empty for a document holding nothing. `bytes` is what its text weighs as UTF-8, which is what to decide with before asking for the whole of it.\n\n`props` is the YAML block at the top of the file — the same open map a `prop:` query answers with and a node's `custom` is. Omitted when the document wrote none, so a listing of files that have no frontmatter does not grow an empty map per row. Present, the keys are in the file's canonical order. A `date:` here is a property named date, not the journal's day; a `done:` is a property, not a mark.\n\nWHAT IS NOT IN IT is a `.html` the directory holds: the app shows those and the set keeps their path without their body, so there is nothing for `markdown_read` to answer about one and nothing here to measure. `document` is the same word `markdown_create` and `markdown_write` use, and this is the listing those two are read against — what is here is what they take.\n\nA FILE THE SET COULD NOT READ is still here, carrying `unreadable` — its own errors — INSTEAD of a title and a size, because neither is known for a file nobody read. So a row is one shape or the other, never an empty title standing in for a name nobody has. It carries no `props` either: nobody read the block.",
    NoArgs,
    DocumentAnswer,
    (asking) => asking.documents,
  ),
  read(
    "read",
    "Read a document",
    "One document, out of the same snapshot every other read here answers from: its text, whole and verbatim, and the `version` of that text. `file` is a `.md` path exactly as `markdown_index` lists it.\n\n`version` IS HOW YOU KNOW IT HAS NOT CHANGED. It is a short stamp of the text: the same text always answers the same one, and any change moves it. Pass it as the `version` of `markdown_edit` or `markdown_write` and that write is CONDITIONAL: if the document changed since — another editor, a `git pull` — it is refused instead of landing on top of words you have not seen. Every document write answers the new `version`, so the next edit needs no read in between.\n\n`fields` NAMES WHAT COMES BACK: `text`, `referencedBy`, or both; `file` and `version` always come, and `deadLinks` comes with `text`. `fields: []` answers the `version` alone — the cheap way to ask whether a document you already hold has changed: the same `version` means what you read stands, any other means read it again. Absent answers everything.\n\nTO CHANGE IT, a small change is `markdown_edit` — quote the passage and say what replaces it — and a large one is `markdown_write` with the whole new text. Neither takes an offset or a line range: a passage is named by its words.\n\nREFUSED, NOT ANSWERED EMPTY, when the path is not one. A path the set does not hold comes back with the closest one that does, in the same words `markdown_write` refuses a missing path in — one typo, one answer, whichever verb you typed it at. A `.html` is refused the same way: the set keeps its path and not its body. And a file the directory holds but could NOT read is refused with the validator's own rows, because handing back an empty text for a file that is not empty would be a lie an edit is then written against.\n\nWHAT POINTS AT IT, AND WHAT IT POINTS AT THAT IS NOT THERE: `referencedBy` lists every row and document that refers to this one, as the document's page draws it, and each entry carries the `ways` it refers in. The vocabulary is four — `see`, `mention`, `link`, `property` — and a FILE is reached by two of them: `link`, a standard link or a wikilink, `[[name]]`, in a title, a note or a body; and `property`, a value under a key declared `doc` in `_olai/Properties.olai` that names this file (`see` and `mention` name a row, so they reach one of those instead). One source doing both is ONE entry with its ways merged. `deadLinks` is every link in it that finds nothing served, each with its `kind` — `path` for a standard link whose file is not served (a `?query` is not part of the file), `name` for a wikilink no file is named by — and the nearest names. Each is absent when empty.\n\nMarkdown, stored exactly as on disk and interpreted only at view time. Nothing about it is validated.",
    DocumentRequest,
    DocumentBody,
    (asking, args) => asking.document(args),
  ),

  write(
    "create",
    "Create a document",
    "Start a new `.md` document under the served directory. `file` is a relative `.md` path (no absolute paths, no `..`, and nothing under a directory the serve's walk prunes — one starting with `.`, or `node_modules` — because a create there lands a file no reader can see); refused if that document already exists — `markdown_write` is what edits one, and the split is what keeps a typo from minting a file. `text` is what it is born holding; absent creates it empty. The new document joins the set on the write's own revision, so the sidebar and every open tab see it immediately, and the write lands and waits for `git_commit` like any other.\n\nTHE SUCCESS MEANS THE BYTES ARE THERE. After the write lands, the file is read back off the disk before the revision is answered, and a file holding anything but `text` is refused — with what the disk DOES hold, the revision it still published, and `markdown_write` as the way back (the file exists now, so a second create is refused).\n\nWHERE IT GOES IS A CONVENTION YOU READ, NOT ONE YOU PICK. This directory is somebody's vault and it already has a shape: look at `markdown_index` before choosing a path, and put the new file where its neighbours are. That matters most for a DAY'S NOTE, whose name is the whole of what makes it one (a basename that is exactly an ISO date, `2026-08-13.md`): a vault keeping `Daily/2026/08/2026-08-12.md` wants `Daily/2026/08/2026-08-13.md`, and the same file at the root is a second convention nobody asked for. The web's calendar derives exactly that from the newest existing daily note; there is no separate op for it because the answer is a path, and this is the tool that takes one. A relative link resolves beside this document, not beside the reader; a wikilink, `[[name]]`, finds the file of that name anywhere in the directory. The answer names any link that lands on nothing served, with the nearest names.",
    CreateDocumentRequest,
    { op: "create-doc" },
  ),
  write(
    "write",
    "Write a document",
    "Replace a document's text, whole and verbatim. `file` names a `.md` the set already holds (refused with the closest path otherwise); `text` is the entire new content — markdown, stored exactly as given, interpreted only at view time, never validated. For a small change to a long document, `markdown_edit` sends only the passage instead. Pass the `version` `markdown_read` answered — or `was`, the whole text you read — to make the write CONDITIONAL: if the file has changed since — another editor, a `git pull` — the write is refused instead of landing on top of words you have not seen, and the answer says to read again. Omit both only when overwriting whatever is there is what you mean. The write lands on disk, reaches every open page on its own revision, and waits for `git_commit`. And the success is EARNED, not reported: the landed file is read back off the disk first, and one holding anything but `text` is refused — with what it holds, the revision it still published, and this same verb as the way back. The answer carries the document's new `version`. A relative link resolves beside this document, not beside the reader; a wikilink, `[[name]]`, finds the file of that name anywhere in the directory. The answer names any link that lands on nothing served, with the nearest names.",
    WriteDocumentRequest,
    { op: "doc" },
  ),
  write(
    "edit",
    "Edit a document",
    "Replace ONE EXACT PASSAGE of a document and leave every other byte of it alone. `file` names a `.md` the set already holds (refused with the closest path otherwise); `old` is the passage exactly as the document has it now — every space and line break included — and `new` is what goes in its place, verbatim; an empty `new` removes the passage. No offset, no line number, no pattern: the passage is named by its words.\n\n`old` MUST BE THERE EXACTLY ONCE. Not there, and the edit is refused: copy the passage from what `markdown_read` says now. There more than once, and it is refused with the count: give more of the surrounding text until it is there once, or pass `all: true` to replace every one. A refused edit writes nothing.\n\nIT IS THE SAME WRITE `markdown_write` MAKES, without sending the document back: the passage is spliced into the text the server holds, and the whole result lands in one rename, is read back off the disk before the answer goes out, reaches every open page on its own revision, and waits for `git_commit`. A link the edit writes that lands on nothing served is named, with the nearest names. The answer carries the document's new `version`, so the next edit can be conditional without a read.\n\nCONDITIONAL ON THE PASSAGE ALWAYS, AND ON THE WHOLE DOCUMENT WHEN YOU ASK. The passage is searched in the text as it stands when the write lands, so an edit never lands where its words are not — but without a condition it can land in a document that changed elsewhere since you read it. Pass the `version` `markdown_read` or the last write answered, or `was`, the whole text you read, exactly as `markdown_write` takes them: `version` asks the same thing without sending the text back. Any change anywhere in the document then refuses the edit instead.",
    EditDocumentRequest,
    { op: "edit-doc" },
  ),
]
