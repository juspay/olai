/**
 * THE OUTLINE ROW'S AGENT VERBS — the tools that name a NODE, and the row that
 * answers them.
 *
 * They were entries in `@olai/ops`' one closed `TOOLS` table, which said two
 * untrue things at once: a general package spelled every row's vocabulary, and
 * a serve without this row still advertised `outlines_subtree` to an agent that
 * would then be told there was nothing behind it. A tool leaves with the row
 * that owns it now (juspay/olai#546), so switching this row off takes its verbs
 * with it.
 *
 * WHAT DID NOT MOVE IS THE RULE THEY ARE WRITTEN AGAINST. The unit is a NODE:
 * there is no shell here, no grep, no read or write that names a byte or an
 * offset, and every write goes through the planner to whole records and the
 * format's own writer — so the glued-line file of 2026-08-09 is not a thing
 * these tools can express, and a refusal comes back as the validator's own rows
 * rather than as prose. The grammar the four kinds are built in is still
 * `@olai/ops`' ({@link @olai/ops}'s `tools.ts`); what is here is this row's
 * vocabulary in it.
 *
 * Each entry carries its request schema, and the JSON Schema an agent sees is
 * DERIVED from it rather than written beside it; a READ carries its reader in
 * the same entry, so a tool this table declares and nothing answers is a type
 * error rather than a runtime throw. `./tools.test.ts` walks the reads over one
 * maximal fixture and decodes every answer through the shape its own entry
 * declares.
 */

import {
  AddRequest,
  AfterRequest,
  ApplyRequest,
  DateRequest,
  DescRequest,
  DuplicateRequest,
  LEGAL_FIELDS,
  MARKS,
  MarkRequest,
  MergeRequest,
  MirrorRequest,
  MoveRequest,
  NodeAnswer,
  NodeRequest,
  OutlineAnswer,
  PropRequest,
  REPEAT_GRAMMAR,
  RepeatRequest,
  SeeRequest,
  SplitRequest,
  type Status,
  SubtreeAnswer,
  SubtreeRequest,
  TitleRequest,
  TrashRequest,
  UnmirrorRequest,
  UpdateRequest,
} from "@olai/format"
import { NoArgs, read, type Tool, write } from "@olai/ops"

/**
 * What each MARK's tool says. The prose is per mark — they refuse for
 * different reasons and mean different things — but WHICH marks there are is
 * not this table's to decide, which is what the spread below is for.
 */
const MARK_TOOL = {
  done: {
    title: "Mark done",
    description:
      "Mark a node done, or undo that with `undo: true`. The mark RECORDS THE INSTANT it is made — a local ISO datetime with this machine's UTC offset, written for you — so the node appears on that day's journal page; there is no way here to write a bare `true` or to choose the day, and `outlines_date` is what schedules a node for one. Works on any node, children or not — a mark is a stored fact, never computed from what hangs below. Done-hidden hides a done node WITH its subtree, so this is a claim about the whole branch: it is REFUSED while the branch below holds a task that is not done, and the refusal names them (title, id and mark). Finish those first, or `outlines_cancelled` the ones that are not happening — a cancelled task settles and stands in nobody's way, and neither does an unmarked bullet. That is the ONLY thing that gates this verb: the `after` order does not, because finishing out of order is sometimes simply what happened. THE INSTANT ALSO CLOSES THE ROUND a `outlines_doing` stamp opened: its span banks into the record's `worked`, and `outlines_read` answers the whole of the work as `took`, in whole seconds — rounds summed, the pauses between them never counted. ONLY A LIVE ROUND BANKS: settle, undo, settle again — with no `outlines_doing` in between — and the second settle mints nothing (and buries the now-orphaned stamp), so no settle can ever count the same seconds twice. A round put down early — queued, or its start un-done — already banked at the peel, so this settle meeting no `doing` mints nothing either. The answer to this call is the write, not a report: a span is asked of a READING.",
  },
  cancelled: {
    title: "Mark cancelled",
    description:
      "Mark a node as NOT HAPPENING, or undo with `undo: true`. This is how work is called off: the decision becomes a stored fact rather than a row quietly going blank.\n\nIt RECORDS THE INSTANT, like `outlines_done` — a local ISO datetime with this machine's offset — so the node appears on that day's journal page, struck through, labelled `cancelled`. That is why it is a mark and not `outlines_todo` undo: clearing a mark leaves a bullet with no instant and no day.\n\nIT SETTLES: anything waiting on this node is unblocked, it stops being overdue and counted in what a day owes, and a parent may be marked `done` over it. The two settling marks share exactly that property.\n\nNothing is refused about the branch below. Cancelling a parent is a decision, not a reason to clear the branch first; nothing is hidden, so unfinished work under it stays visible, owed and blocking, and `nudge` names it. Cancel those too if they are not happening.\n\nA node already `done` must be undone first, and one already `cancelled` must be un-cancelled before another mark. The call-off BANKS THE ROUND: time under a live `doing` lands in `worked`, exactly as a finished round does. Only a live `doing` opens a round, so a settle that found none mints nothing.",
  },
  doing: {
    title: "Mark doing",
    description:
      "Mark a node as under way, or undo with `undo: true`. Stored as `true`, undated — a date here places the node nowhere; `outlines_date` schedules. Starting is STAMPED beside the mark: every start re-stamps `started`, because earlier rounds are already banked.\n\nUndoing before a settle closes the round at the peel: its span banks into `worked` and the stamp goes with the `doing`. A settle (`done`, or `cancelled` for time sunk) banks the live round the same way; `outlines_read` answers `worked` and `started`, and once settled, `took` — total work in whole seconds, derived at read time. A todo-to-done jump banks nothing. A settled node must be undone before another mark.\n\nA node whose `after` targets include unfinished work cannot start; the refusal names them. Finish them, cancel the ones not happening, or start what is ready. `done` and `cancelled` both clear the way. `outlines_done` and `outlines_cancelled` are not gated this way.\n\nWorks on any node. If an ancestor is `done`, its mark comes OFF — starting under a finished branch says it is not finished — and `nudge` names every mark removed. A `cancelled` ancestor is left alone.",
  },
  todo: {
    title: "Mark todo",
    description:
      "Mark a node as work that has not started, or undo that with `undo: true`. Stored as `true` and not dated, and a date written here by hand would place the node nowhere: the journal reads a node's `date` and its SETTLING instant only — a dated `done` or a dated `cancelled` — so `outlines_date` is what says which day a task is FOR. This is what makes a bullet a TASK: a node with no mark is not an unstarted task, it is not a task at all, so there is nothing to search for until someone says otherwise. THE ORDER IS NOT A LAW FOR THIS VERB — filing work is not starting it, and a blocked node must be able to stop claiming to be under way — and a LIVE round put back on the pile CLOSES there, at the peel: the span it had run banks into `worked` and the `started` goes with the `doing`, so the pause spent queued is nobody's work and the settle that lands later is an ordinary one — but a node that has already SETTLED must be undone first, whichever mark it carries: nothing walks a `done` or a `cancelled` back on your behalf, because each carries an instant that is on that day's journal page. Works on any node, children or not — a parent whose children are all notes is marked exactly like a leaf. IF AN ANCESTOR IS DONE, its `done` comes OFF — done-hiding would sweep this new task off the page with the branch, and a mark that has gone stale is not a reason to refuse work somebody is filing; the write lands and the answer's `nudge` names every mark it took off. (A `cancelled` ancestor is left alone: nothing hides a cancelled row, so there is nothing for the arrival to repair.)",
  },
} as const satisfies Record<Status, { readonly title: string; readonly description: string }>

/** One tool per mark, keyed by the format's own list: written out one by one,
 *  a mark could be plannable, writable and derivable everywhere and still have
 *  no way for an agent to set it, silently. Keyed, that is a missing key. */
const MARK_TOOLS: ReadonlyArray<Tool> = MARKS.map((mark) =>
  write(
    `${mark}`,
    MARK_TOOL[mark].title,
    MARK_TOOL[mark].description,
    MarkRequest,
    { op: mark },
  )
)

export const tools: ReadonlyArray<Tool> = [
  read(
    "index",
    "List outlines",
    "The map: every outline under the served directory, with its top-level titles and node count. Start here.\n\nA file that did not parse is a row too, carrying `unreadable` (the validator's reason) instead of a count and roots — never a zero standing in for an unknown answer.\n\nThree filenames mean something, by name only. `_olai/Trash.olai` holds what was put away (`trash_restore` is the way out). An `Inbox.olai` (case-insensitive stem directly under `_olai/`) is where a line goes when nobody named a place: capture into it, or `files_create` `_olai/Inbox.olai` seeded with the line when none exists. Two matches are ambiguous. A `Pins.olai` is the shelf above the directory: its top-level nodes are pins in `ord` order, and a pin is a node whose TITLE is an app address — `/#<id>` reveals a node, `/zoom/#<id>` its page, `/<path>` a document or outline, `/d/<ISO>` a day, `/today`, `/agenda`, `/trash`, each with optional `?q=<filter>`. Find the shelf the same way; `outlines_add` into it pins, `outlines_move` reorders, `outlines_trash` unpins. A markdown link names a pin; a bare address takes its name from its target. A row that is not an address is not drawn.",
    NoArgs,
    OutlineAnswer,
    (asking) => asking.outlines,
  ),
  read(
    "read",
    "Read a node",
    "One node in full: its record, `custom` properties, tags (`#topic`, `@person` as written), ancestors, `parent` id (absent at a root; `path` is titles, writes take the id), immediate children, and its mark — no `status` means not a task. `progress` counts done child tasks. `worked` is banked work in whole seconds; `started` is when the current `doing` round opened; `took` is total work once settled (the bank, or settle minus start), in whole seconds, absent while running. `see` and `after` are included when set. The node is always whole; `fields` shapes only the CHILD rows.\n\n`fields` takes " + LEGAL_FIELDS + "; the id always rides and unnamed fields are absent. A timings ask is `fields: [title, status, took]`. `mirrors`, `placed`, `referencedBy` and `blockedBy` stay full rows either way. An unknown name is refused with the legal ones.\n\nA placement is not a node, so search and `children` never return one. `mirrors` lists every placement OF this node (each `id` is what `outlines_unmirror` takes); `placed` lists placements UNDER it, each with the node it `shows` — how a curated list is read.\n\n`referencedBy` reads references backwards: each source with its `ways` — `see`, `mention` (its `@id` written), `link` (a link or wikilink to it), `property` (a declared `ref`/`node` key naming it). Several ways are one entry. Placements are `mirrors`, not references.\n\n`blockedBy` is what stops the node starting NOW: unfinished `after` targets, including an edge written as `blocks` on the other record. Settled targets, unmarked bullets and trashed nodes block nothing. Absent when nothing is in the way.",
    NodeRequest,
    NodeAnswer,
    (asking, args) => asking.node(args),
  ),
  read(
    "subtree",
    "Read a subtree",
    "A node and everything under it, nested, with `truncated` saying when the walk stopped at `depth` rather than at a leaf. Mirrors are not walked, but are named: a row with placements under it carries `placed` on its row — each placement's id (what `outlines_unmirror` takes), where it sits, and `shows`, the node it stands for. `shows` is fully situated unless `fields` was named, then it is the same projection as the walk's rows. A curated list therefore reads as what is on it rather than as empty.\n\nEach node carries `parent`, its parent's id (absent at a root; `path` is titles, writes take the id).\n\n`withDesc` is ON by default; `withDesc: false` is the lean structural read. `depth` bounds levels, not the prose each row carries.\n\n`fields` shapes every row with the same legal names as `outlines_read`, `custom.<key>` included; `depth` stays depth, and `children`/`truncated`/`placed` are structure and cannot be dropped. `deadLinks` is independent of `fields`, each with `kind` (`path` or `name`). Naming both `fields` and `withDesc` is refused.\n\nGive `file` instead of `id` for a whole outline: `{file, roots, placed?}` with every top-level node walked to `depth`, in reader order (which differs from `outlines_index` file order). A top-level mirror is named in `placed`, not `roots`. Exactly one of `id` and `file` is required. A file that is not an outline is refused with the closest path; an unreadable one is refused with the validator's rows.",
    SubtreeRequest,
    SubtreeAnswer,
    (asking, args) => asking.subtree(args),
  ),
  write(
    "add",
    "Add a node",
    "Capture a new node, and with `children` everything under it. `parent` puts it under a node; `file` puts it at the top level of an existing outline. It goes last among siblings unless `before`/`after` names one. For a brand-new outline file use `files_create`, whose `seed` takes this same shape.\n\nUse `children` whenever you know more than one node: one validation, one atomic write, one commit, and nothing lands unless all of it does. The answer's `captured` names every node made (id and title).\n\nEvery node in the tree may also carry `waitsOn` (dependency edges), `see` (free cross-references) and `props` (named facts). Targets may point FORWARD to a node declared later in the same call, anywhere else in the tree, or already in the set. It is `waitsOn`, not `after`: at the top of a capture `after` names the SIBLING to sit after, and `after` anywhere else is refused rather than dropped.\n\nWith no `parent`, a capture lands in the directory's `Inbox.olai`; see `outlines_index`, and `files_create` mints one when none exists.\n\nCapturing under a finished branch is allowed: if anything in the capture is `todo`/`doing` under a `done` ancestor, that ancestor's mark comes OFF and `nudge` names it. A node born `done` with an unfinished child in the same call is refused. Unknown targets are refused with the closest id, loops are named, a `props` key spelled like a record field is turned toward that verb, and a value that does not fit its declared type is refused with the values allowed.",
    AddRequest,
    { op: "add" },
  ),
  write(
    "update",
    "Write several fields of one node",
    "Write any of one node's fields in ONE call — `title`, `desc`, `date`, `repeat`, `props`, `after`, `mark` — leaving unnamed fields untouched.\n\nUse it whenever you would otherwise send two writes about one node: one validation, one atomic write, one revision, and nothing lands unless all of it does.\n\nEach field is the single verb folded in, so its refusals arrive word for word: a `props` key shadowing a record field, an unknown `after` target (with the closest id), a loop, a mark already carried, or `done` over open work.\n\nTwo fields differ. `props` MERGES key by key; `null` or an empty string removes one key. `after` REPLACES the whole list, `[]` clears it — read first to add one edge, or use `outlines_after`. It is `after` here and `waitsOn` on `outlines_add` because a capture's `after` already means the sibling to sit after.\n\n`was: {title, desc}` makes those two conditional: the write is refused if either changed, checked on every retry. A `was` for another field, or for a field not being written, is refused.\n\nField order is fixed: `repeat` is written after `date` (so schedule and rule are one call), and when clearing a recurrence the rule comes off first. `mark` is applied LAST, judged against the finished node. `mark: null` clears any mark. A relative link resolves beside the node's file; the answer names links that land on nothing served. For several nodes use `outlines_apply`.",
    UpdateRequest,
    { op: "update" },
  ),
  ...MARK_TOOLS,
  write(
    "title",
    "Retitle a node",
    "Replace a node's title. Inline tags live in the title — `#topic` and `@person` — so this is also how a tag is added or removed. A relative link resolves beside the file this node lives in, not beside the reader; a wikilink, `[[name]]`, finds the file of that name anywhere in the directory (a name with no suffix finds a `.md` only, so an outline is `[[house.olai]]`). The answer names any link that lands on nothing served, with the nearest names.",
    TitleRequest,
    { op: "title" },
  ),
  write(
    "desc",
    "Write a note",
    "Replace a node's note (markdown, stored verbatim). `null` removes it. A relative link resolves beside the file this node lives in, not beside the reader; a wikilink, `[[name]]`, finds the file of that name anywhere in the directory. The answer names any link that lands on nothing served, with the nearest names.",
    DescRequest,
    { op: "desc" },
  ),
  write(
    "date",
    "Schedule a node",
    "Set the node's ISO date, making it a scheduled node, or clear it with `null`.",
    DateRequest,
    { op: "date" },
  ),
  write(
    "repeat",
    "Make a node repeat",
    "Give a dated node a REPEAT RULE — `outlines_repeat {id, repeat: \"every week on monday\"}` — or stop the recurrence with `null`.\n\nTHE GRAMMAR IS SMALL AND IT IS THE WHOLE GRAMMAR: " + REPEAT_GRAMMAR + ". Nothing else parses — no intervals (`every 2 weeks`), no end dates, no counts, no lists of days, no cron. The rule is stored as WORDS, so the file says out loud how the node repeats and a person reading the `.olai` needs no key to it. Reading is forgiving and writing is not: case does not matter, `mon` is `monday` and `every monday` is the same rule said shorter, and whichever you send lands as the grammar's own spelling — two files meaning the same thing must not differ byte for byte.\n\nIT NEEDS A `date`, which is what it repeats FROM: the rule says how often and the date says when the next one is. `outlines_repeat` on a node with no date is refused by the validator, naming the line — `outlines_date` first, or write both in one `outlines_update`.\n\nCOMPLETING THE NODE MAKES THE NEXT ONE. `outlines_done` on a node that repeats stamps the `done` instant as it always does AND captures a FRESH node at the next date — same title, same note, same rule, born `todo`, placed immediately after it — so the journal keeps every completion as its own record rather than one row whose date keeps moving. The answer names it in `captured`, and the `nudge` says the day it landed on. The rule TRAVELS to that new node and comes off the finished one: un-doing the `done` therefore spawns nothing when you re-do it, and the occurrence already made stays — it is owed whatever anybody says about the one before it.\n\nThe next date is one period after the node's OWN date, never after today: a chore finished three weeks late spawns the occurrence that was genuinely next, which may itself be overdue. Skip a backlog by clearing those nodes, not by asking the rule to catch up.",
    RepeatRequest,
    { op: "repeat" },
  ),
  write(
    "prop",
    "Set a property",
    "Put a named FACT on a node — `outlines_prop {id, key, value}` — or remove one with `value: null`. Any key, any text: `pr`, `agent`, `stage`, `isbn`, `source`. Nothing gives a key meaning or parses its value.\n\nUse properties for facts you want to query: `search_nodes` finds `prop:pr` and `prop:agent=claude-opus`. Keep the story in the note.\n\nThis writes only inside `custom`, the record's open field. A key spelled like a record field (`done`, `doing`, `todo`, `cancelled`, `status`, `started`, `worked`, `date`, `see`, `after`, `id`, `title`, `created`, `changed`) is refused and turned toward the verb that writes that fact.\n\nA key DECLARED in `_olai/Properties.olai` has a type and fences the value: an enum's variants, a whole number, a date, a document this directory serves, or a node under a roster. A value that does not fit is refused with the allowed values and the closest one; an accepted spelling is stored in its canonical form. A `ref` value is the variant's id, never its title. Typing is opt-in per key; undeclared keys are free text.\n\n`outlines_read` answers `custom`, so read before overwriting. Pass the value you read as `was` to make the write conditional (`null` expects the key absent); a changed key is refused and the answer names what it says now.",
    PropRequest,
    { op: "prop" },
  ),
  write(
    "move",
    "Move a node",
    "Reparent, reorder, or move a node INTO ANOTHER OUTLINE — node and subtree in one atomic write. `parent: null` puts it at top level; `file` names another outline's top level; `before`/`after` place it among siblings. Moving unfinished work under a `done` ancestor takes that mark OFF and `nudge` names it.\n\nCrossing outlines KEEPS EVERY ID: `see`, `after`, `blocks`, mirrors and typed `node` properties aimed at the node or its descendants keep resolving, because ids are unique across the directory. Pins keep working too (a pin names the id). Do not copy-and-trash instead: fresh ids detach every reference in silence.\n\nA declared `ref` property asserts its value is a child of that declaration's `under` root. Moving the root carries its variants; moving a variant out is refused `bad-prop`, naming the key and allowed values. Nothing is re-stamped — marks, dates, notes and properties travel untouched; only the moved record gets a `changed`. For the trash use `outlines_trash`/`trash_restore`; naming a trash here is refused toward them.\n\nRefused when the move would make the tree draw itself: a parent among the node's descendants, or moving a branch under something it draws through a mirror (and a mirror under its own target).",
    MoveRequest,
    { op: "move" },
  ),
  write(
    "split",
    "Split a node in two",
    "Cut one node into two siblings: `title` is what it KEEPS, `rest` is what comes off it as a brand-new node placed immediately after it. One op — one validation and one atomic write — because a `outlines_title` followed by an `outlines_add` can half-land, and both halves of the half are wrong: the tail written over an untouched head duplicates the sentence, and a truncated head with a refused tail loses what came off it.\n\nTWO TITLES, NEVER AN OFFSET. Nothing here names a character position — a position re-planned against a newer snapshot would cut somebody else's retitle in half, and no write in this table names a range into a field.\n\nEverything that DESCRIBED the node stays with the head: its children, note, mark, date and edges. The new node is born a bullet — no mark, so it is not an unstarted task until someone says so — and the answer's `id` names it. `outlines_merge` on that id is the exact inverse.",
    SplitRequest,
    { op: "split" },
  ),
  write(
    "merge",
    "Merge a node into the one above",
    "Join a node into the sibling ABOVE it: the titles are concatenated with nothing between them, the notes are joined one blank line apart, the children MOVE to the end of that sibling's own — an arrival, so if any of them is unfinished work and that sibling (or something above it) is `done`, that mark comes off and the `nudge` names it — and the merged node's record goes to `_olai/Trash.olai` keeping its id. One op, because a retitle plus N reparentings plus a trash can stop in the middle and leave the outline saying something nobody wrote.\n\nTHE ROW ABOVE IS NOT AN ARGUMENT: which sibling that is is a fact about the set, read where the write is judged, so the request re-plans cleanly when something else writes first. Refused when the node is first among its siblings (there is nothing above it) or when the row above is a MIRROR (a placement has no title to merge into).\n\nWHAT DOES NOT SURVIVE ON THE PAGE: the merged node's mark, date and edges. The format allows one mark per node and the survivor already has its own answer, so they go with the record into the trash — nothing is destroyed, `trash_restore` brings it back with its id, and the answer's `nudge` says so whenever there was anything to say. What the merged node's own mark never does is reach the destination: only the children it hands over can re-open anything there (above), by the same rule `outlines_todo` and `outlines_move` follow.",
    MergeRequest,
    { op: "merge" },
  ),
  write(
    "trash",
    "Move a subtree to the Trash",
    "Move a node and everything under it into `_olai/Trash.olai` — the one trash for the served directory — recording the outline it left as the outermost scaffold title, then the chain of ancestor titles it hung off. Ids move with the nodes, so mirrors and edges pointing at them keep resolving. This is the way OUT of a live outline, not a way between two: `outlines_move` takes a subtree to another outline, with the same promise about ids. Nothing is stamped: trashing is not finishing. What DOES change beyond the file is which readings draw it: a node put away is out of every date reading — no day page, no calendar day, nothing owed on the agenda — and out of a search unless the query says `is:trashed`. Its own dates and marks are untouched, and `trash_restore` is the way back.",
    TrashRequest,
    { op: "trash" },
  ),
  write(
    "duplicate",
    "Duplicate a subtree",
    "Copy a node and everything under it as the sibling immediately below it. One call, one write: the whole subtree lands or none does, at any depth.\n\nEVERY ID IN THE COPY IS FRESH. The copy is a second thing, not a second claim. `captured` names every node made, parent before child; `id` is the copy's root.\n\nEverything else comes across verbatim, marks included: a `done` keeps its instant, a `todo` stays `todo`, and date, repeat, note and properties come with it. Only `created` (now) and `changed` (absent) are the copy's own. Sweep its marks afterwards with `outlines_apply`.\n\nReferences INSIDE the subtree are re-aimed at the copy of what they named, so it is self-contained. References OUT keep their target. References pointing INTO the subtree from outside are not followed — that record keeps its target. A mirror is copied as a placement, not an identity, so a curated list inside the subtree still shows the same node.\n\nRefused on a mirror's id (a placement is not a node) and on an unknown id, with the closest one. The copy always lands beside the original; use `outlines_move` to carry it elsewhere.",
    DuplicateRequest,
    { op: "duplicate" },
  ),
  write(
    "see",
    "Set see references",
    "Add and/or remove free cross-references (`see`) on an existing node. `see` is a link and nothing more — no ordering, no blocking, cycles fine. Give `add` and/or `remove` (ids of targets in the loaded set); an unknown add is refused with the closest id that exists. Search and node reads carry a node's `see` so you can traverse what is already there. For \"this cannot start until that is done\", use `outlines_after` instead — that one is the ordering graph.",
    SeeRequest,
    { op: "see" },
  ),
  write(
    "after",
    "Set what a node waits on",
    "Add and/or remove `after` edges on an existing node: the ids it must come AFTER. This is how a DEPENDENCY is written — `outlines_after(id: \"install\", add: [\"order\"])` says installing waits on ordering, and olai then draws `install` as blocked while `order` is an unfinished task. Say it from the waiting node: `a blocks b` is spelled as `b after a`, and the ops layer writes the arrow one way. A target with no mark blocks nothing (a bullet is not work — mark the node, or its branch, with `outlines_todo`/`outlines_doing`), and neither does one that has SETTLED: `done` and `cancelled` both end the wait, so anything after them is free to start. Unknown adds are refused with the closest id that exists, and an add that would close a loop is refused NAMING the loop, because nothing in a cycle could ever start first. Node reads carry a node's `after` so you can see what is already there before changing it.",
    AfterRequest,
    { op: "after" },
  ),
  write(
    "mirror",
    "Place a mirror",
    "Show a node that already exists in a SECOND place, without moving or copying it. The record written is a placement — `{id, parent, ord, mirror}` and nothing else — so the mirror has no title, no mark and no note of its own: it draws its target's, wherever the target lives, and edits go on landing at the target. It may cross outlines (a `parent` is same-file, a mirror is how a node appears in another file at all), and its target may itself be a mirror.\n\nTHIS IS HOW A CURATED LIST IS BUILT — a Now/Focus section is mirrors of the items that are live, so the entry and the item can never drift apart the way a re-typed copy does. Place it with `parent` (under a node) or `file` (top level of an outline), `before`/`after` among the siblings there; give `id` to keep a naming convention (`now-<item>`), or let it be minted — the answer's `id` names the placement either way, and that is what retires it. Refused if the placement would sit inside the subtree it shows, which would expand forever.\n\nA PLACEMENT IS NOT CONTAINMENT, so this verb is not gated the way the ones that move work are: mirroring an unfinished task under a `done` branch is neither refused nor does it take that branch's mark off, because the work it draws keeps its own row where the node really lives and hiding a second view of something hides no work.",
    MirrorRequest,
    { op: "mirror" },
  ),
  write(
    "unmirror",
    "Retire a mirror",
    "Take one placement out. `id` is the MIRROR's own id — the placement — never the id of the node it shows: what goes is that one line, and the node keeps its title, its mark, its children, its own place in the outline that defines it, and every other placement of it. So this is what retires a finished item from a Now list without touching the work: nothing is trashed, nothing is deleted, nothing is unsaid. Find the id with `outlines_read`: `mirrors` on the finished ITEM says where it is placed, and `placed` on the LIST says what is on it. Refused on the id of a regular node (`outlines_trash` is what puts a node and its subtree away), and refused while anything still names the placement — another mirror chained onto it, an edge written at it, or a property whose key the vault declared `ref` or `node` — naming what to re-point first.",
    UnmirrorRequest,
    { op: "unmirror" },
  ),

  write(
    "apply",
    "Run several ops as one write",
    "Run a LIST of write ops as one write. Each entry is exactly what its own tool takes plus the `op` tag: `{op: done, id: order}`, `{op: prop, id: lane, key: pr, value: ...}`, `{op: move, id: x, parent: y}`. They apply in order. A `prop` op keeps its `was` conditional.\n\nALL OR NOTHING: one validation, one atomic write, one revision, one pending row. If any op is refused, nothing is written and the answer names which — `ops[3]` with that verb's refusal. A loop of calls cannot give you this.\n\nEACH OP SEES WHAT THE OTHERS BEFORE IT DID. Each is planned against the set the earlier ops would leave, so a later op may name a node an earlier one created, mark a capture, or move a retitled node.\n\nUse it for several NODES at once — sweeping lanes to done, retiring mirrors, reconciling a roadmap. Do NOT use it to build a subtree (`outlines_add` already takes `children`, `waitsOn`, `see`, `props`) or for several fields of one node (`outlines_update`). It excludes file writes — `files_create`, `markdown_*`, `files_delete` — and itself.\n\nThe answer carries `captured` (every node the run created, in order) and a `nudge` joining what the ops had to say.",
    ApplyRequest,
    { op: "apply" },
  ),
]
