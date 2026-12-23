# Fixture corpora

One directory per corpus. A scenario picks one with a `@corpus:<name>` tag, and
`support/hooks.ts` starts a server on that directory the first time some
scenario asks for it (see the header there). Nothing in this file is served —
only the corpus directories below it are.

`outside.png` is the exception that proves it: a real picture sitting HERE,
one directory above every served root, so that the traversal scenario in
`packages/plugins/markdown/e2e/features/documents.feature` refuses a URL because it climbs and not because
there is nothing at the end of it. It is also the one picture in this tree that
is NOT a member of any set — a picture is a served kind now, so every one under
a corpus directory is listed, addressed and drawn.

These directories are **read-only to a scenario**. A scenario that has to edit
the files — everything in `packages/plugins/vault/e2e/features/it_stays_live.feature` — asks for
`@scratch:<name>` instead and is served a temp copy. By default that copy has
a server of its own, thrown away with the scenario; a feature that opts in with
`@share-scratch` shares one copy per worker and restores the fixture between
scenarios (see `packages/tests/README.md`). Writing into the tree below would
leave the next scenario reading a fixture the repository does not contain.

The fixtures are meant to be read. A person who wants to know what a valid
outline looks like should be able to answer it from `good/` in under a minute,
and a person who wants to know what a *good error* looks like should get it
from `broken/` and `tangled/`.

## `empty/` — a vault with no served files

Only an ignored `.gitkeep` keeps this directory tracked. `empty_vault.feature`
starts a fresh server here before creating its first outline or document, and
checks discovery of a first external outline without reloading.
`first_outline_recovery.feature` uses the same scratch base to open a vault
whose only outline is broken, then correct it or create healthy content beside it.
`empty_vault_capture.feature` creates the Inbox through capture on desktop and
through the phone header’s touch control.

## `google/` — two rows to talk from

One outline, `house.olai`, holding two rows, `kitchen` and `pantry`: one
conversation, and a second for when two wait on Google at once. The scenarios in
`packages/plugins/google/e2e/features/` are about a serve's Google account and
the tools an agent calls on it: the row is where a conversation opens, and what
the tools read and write lives in the fake Google, never in this directory.
`@scratch:google` says which row's scenarios these are.

## `good/` — a set that validates

Three outlines, three documents, two saved `.html` pages, three pictures, a
`.csv` and a `.pdf`. Between them they exercise one
of each thing the view has to draw:

| what | where |
|---|---|
| nesting | `kitchen` → `install` → `handles` (house.olai) |
| a done child | `demo` (house.olai:2) |
| a doing child | `order` (house.olai:3) |
| a todo child | `knobs` — an unstarted task nothing is waiting on, so an EMPTY box |
| a todo child that is BLOCKED | `hinges` — the waiting glyph in the mark column instead, and the row dimmed |
| a parent hiding finished work must not hide | `frames` (garden.olai) — both its tasks done, and NOBODY marked it |
| a note that must survive hiding finished work | `slugs` under `frames` — nobody finished it, nobody called it work |
| a subtree that is entirely done | `compost` (garden.olai) — two done children, nothing unmarked, so Prefs-hidden empties its page |
| a bullet that is not a task | `handles` — no mark, so no status and no box at all |
| a marked parent | `kitchen` is `doing`, `herbs` is `doing` — stored, like any other mark |
| a rollup | `kitchen` shows `1/2`: `demo` done, `order` under way, `install` not a task |
| an inline `#tag` | `kitchen remodel #home`, `garden #outdoors` |
| a `date` | `order` is dated `2026-08-10` |
| a markdown `desc` | `order` — a paragraph, a two-item list, bold and italic |
| an `after` edge that BLOCKS | `hinges` after `order`, which is under way — so `hinges` cannot start |
| two `todo` leaves, one blocked and one not | `hinges` and `knobs` under `install` — the whole difference the mark column draws |
| an `after` edge that is clear | `order` after `demo`, which is done — nothing left to wait for |
| an `after` edge that must NOT block | `hinges` after `handles`, a bullet nobody marked: not work, so nothing to wait for |
| a note link | `install` links to `finishes.md` |
| a document no node links | `notes/palette.md` — still a page, still in the sidebar |
| a document with YAML frontmatter | `notes/palette.md` again — the `---` block is off the page and off the title, and its keys answer `prop:`. It carries a `date:` and a `tags:` on purpose: a property named `date` is not a day, and `tags: '#swatches'` is the document's tag `#swatches`, as Obsidian files a note's tags there |
| a nested outline | `Daily/2026-08.olai` — the sidebar's Outlines tree, not a path string |
| a fenced code block, a footnote | `finishes.md` |
| every mark the markdown pipeline draws, once each | `kitchen-sink.md` |
| a relative picture | `finishes.md` names `art/handle.png`; `notes/palette.md` names the same file through `../`. The same file is a set member with a page of its own, which is the distinction those two rules keep: an `![](…)` is an embed off `/media/`, a `[…](…)` is a link to the picture's page |
| a `.html` in the vault | `report.html` — a saved page, previewed on its own page, with a hostile script in it that MUST run (2026-08-16: a preview whose own JavaScript is dead is not a preview) and reach none of the four things it tries, and five addresses of which exactly one may be fetched |
| a `.html` made of files beside it | `quarter.html` with `data/report.css` and `data/chart.js` — a saved dashboard's shape: the page, its stylesheet and its script, each fetched off `/media/`, which is what the preview's evidence screenshot is taken against |
| a picture whose height is only known once it loads | `art/tall.png` — 1200px tall, no dimensions in the markup, for the preview that has to be re-measured when its pictures land |
| a `.csv` in the vault | `data/sales.csv` — a header row, a field whose comma is CONTENT (`"steady, no returns"`), a doubled quote that is one quote, and an empty field that is a value. Five rows, so the whole file fits on a page and the clamp has nothing to say; the file bigger than a page is written by the scenario that is about size |
| a `.pdf` in the vault | `reports/q3.pdf` — a minimal, well-formed PDF 1.4 of one page, generated with correct xref offsets rather than checked in as opaque bytes. Real Chrome draws it in its own viewer; the suite's Chromium ships no viewer at all, which is what makes the honest fallback assertable |
| an `.svg`, which is a document that can script | `art/diagram.svg` — a fixture with teeth, like `report.html`: it carries a script that tries to rename this document and mark it, and neither may ever happen. Drawn in an `<img>`, and answered by the media route with `default-src 'none'; sandbox` |
| a cross-file mirror | `kitchen-herbs` (house.olai) mirrors `herbs` (garden.olai) |

`report.html` carries a script that tries four things — write the app's `localStorage`, set a cookie on this app's origin, mark the app's own DOM, and navigate the tab away — and every one of them has to fail. It also rewrites its own paragraph, and that one has to SUCCEED: the file's own JavaScript runs now, and the paragraph is where both halves are read. It is a fixture with teeth on purpose: a preview is only worth having if a file the vault's owner did not write cannot use it as a way in, and a scenario that previewed inert markup would prove nothing about the file that matters. `packages/plugins/hypertext/e2e/features/html_previews.feature` reads the evidence that all four failed.

It carries a second probe of the same kind, about the one thing a sealed frame MAY fetch. Its pictures are `art/handle.png` (beside it, so it draws), `../outside.png` (the real picture one directory above every served root — the traversal), the same climb spelled `%2e%2e`, a remote host and a `data:` URI; and it opens with a `<base href="https://example.invalid/vault/">` trying to move every one of those to somebody else's server. Exactly one of the five may be drawn, none of the other four may reach the network, and the file's own base must lose to the seal's — the feature reads each as its own line. The sixth address a page can try, a file INSIDE the vault that is not a picture, is written by a scenario instead of living here: it is the only one the policy lets through to the server, so it 404s, and an ordinary console error in this shared fixture would blunt the assertion that the only complaints on these pages are refusals.

`kitchen-sink.md` is the odd one out and says so in its own first paragraph: it
is not there to be a plausible document but to be LOOKED AT, in a light theme
and a dark one, by whoever is changing how markdown is set. Only the few of its
claims that can go silently wrong are asserted
(`packages/plugins/markdown/e2e/features/documents.feature`) — the rest are for the eye.

The mirror is why there are two files. Every `.olai` is an independent tree —
a `parent` may not cross files — so showing the herb bed inside the kitchen
remodel is exactly what a mirror is *for*, and it is the one relation that
cannot be exercised with a single file.

The marks on the parents are the point rather than an oversight. `kitchen` and
`herbs` carry their own, because a mark is a stored fact on whatever carries it
— children or not — and nothing is computed from what hangs below (resolved
2026-08-11). `install` carries none, and that is a second real state: a `todo`
child does not make it a task, so it draws no box at all, exactly like a note.

`frames` is the case worth reading twice, because it is the bug this model
replaced. Nobody marked it; both of its task children are done; a plain note
(`slugs`) hangs beside them. Deriving a status made it read `done`, so the done
toggle hid the branch and took the note with it — the view whose job is showing
what is left hiding exactly what was left. Now the two done rows go and `frames`
and `slugs` stay.

The `after` edges are one rule read three ways, and `hinges` carries two of
them at once: `b` blocks `a` while `b` is a task that is *not done*, so `order`
(under way) holds `hinges` up while `handles` — which nobody marked — never
blocked anything to begin with, and `demo` (done) has cleared the way for
`order`. Reading the `handles` edge as an obstacle would be reading every plain
bullet as work that can never be finished. Both ends of the blocking edge carry
a mark somebody wrote, so what the scenarios assert is the rule rather than
anything about the nodes' children.

## `wikilinks/` — notes that link to each other by name

A directory written the way an Obsidian vault is: notes that name each other
with `[[…]]` rather than with paths, and the other marks Obsidian adds to
Markdown. `good/` holds none on purpose, because many scenarios list its files
exactly. A new file here keeps `o` and `fin` out of its name: the `[[`
completion scenarios count the names that hold them.

| what | where |
|---|---|
| every form a wikilink is written in, once each | `every-form.md` |
| two notes with one name, in two folders | `rooms/Note.md`, `garden/Note.md` — `rooms/plan.md` and `garden/beds.md` each name the one beside them, and `every-form.md` names the first in path order |
| a name written with other capitals | `Greenhouse.md`, written `[[greenhouse]]` |
| an accented name | `Café.md` |
| a name with a space | `paint colours.md` |
| headings to land on | `kitchen-sink.md` — `Tables`, and `Nested` under `Lists` |
| an outline, and a row of it | `house.olai`, `[[house.olai#kitchen]]` — and `[[house]]`, which finds nothing, since a bare name finds documents only |
| wikilinks in a row's title and in its note | `kitchen` and `sink` in `house.olai` |
| a picture, an SVG and a PDF named by name alone | `art/handle.png`, `art/diagram.svg`, `reports/report.pdf` |
| a name that finds nothing | `[[nowhere]]` |
| a comment and a highlight in a document, in a heading and around emphasis | `marks.md` |
| a comment, a highlight and a tag in a row's title and in its note, and a note whose first line ends with an id and a space | `herbs` in `house.olai` |
| a callout of each form: no title, a title with marks, no body, folded, open, nested, in capitals, of an unknown type, and an ordinary quote | `asides.md` |
| a callout in a row's note | `tray` in `house.olai` |
| block ids to land on, on a paragraph, an item and a quote, and headings named by words with spaces and punctuation, far enough down to scroll to | `almanac.md`, and `^abc123` in `finishes.md` |
| links into those written the way Obsidian writes them: to a block, by name from another folder, with no suffix, to a heading by its words; and standard pictures with a size | `trips/ledger.md` |
| tags in a document's text, in code and in a link, and `tags:` in its frontmatter | `tagged.md`; `matter.md` holds tags in its frontmatter alone |
| an id with a space after it, a caret mid-line, words after a block comment's close, a block comment straight under a paragraph's line, and a `%%` that never closes above a list | `edges.md` |
| a row's note with a `%%` in code before a comment, one with a `%%` that never closes above a comment, and one linking to a block | `ledges.olai` |

## `move-chats/` — a vault written by the phase before notes had chats

One `_olai/Inbox.olai` holding the shape PR #700 left behind: a **Chats**
container with four rows, each carrying `chat-agent-session`, and the rows are
the whole point — `packages/plugins/chat/e2e/features/the_move_of_chats.feature`
is about which of them the one-time move touches and which it must not.

| row | title | what the move must do |
|---|---|---|
| `plan-row` | `[plan](/notes/plan.md)` | move the tie into `notes/plan.md` and take the property off the row, keeping its two memory children |
| `house-row` | `[house](/house.olai)` | nothing: an outline is not a note |
| `ordinary-row` | `an ordinary chat` | nothing: it never stood in for anywhere |
| `kept-row` | `[kept](/notes/kept.md)` | nothing: `notes/kept.md` already carries a DIFFERENT tie, so both are left to the person |

`notes/plan.md` has no front matter at all, which is the case the move writes
a block for; `notes/kept.md` has one with a tie in it already. `house.olai` is
three rows, there so the outline the `house-row` names is actually held.

## `chat/` — a set the agent writes to

Deliberately plain: one outline, one parent, its children — one done, one under
way, one carrying no mark at all — a grandchild and a pair of twins for the `@`
list to have to tell apart, two documents beside them, and one thing put away.
Everything `packages/plugins/chat/e2e/features/the_agent.feature` asks for is a property of that shape
rather than of anything ornamental in it:

| what | where |
|---|---|
| a leaf the agent can mark | `order` — a bullet, so marking it is what makes it a task |
| a leaf that is already done | `demo` |
| a leaf still under way | `install` |
| a parent to mark | `kitchen` — an ordinary write, answered with a nudge naming `install` |
| a document at the root | `finishes.md` — a path the `@` completion can offer whole |
| a document in a folder | `notes/cabinets.md` — the nested case: the row reads its NAME with the folder beside it, and what is written into the message is the whole path |
| a node two levels down | `hinges` under `install` — so a completion row has ancestors to say, nearest first |
| a node found by its NOTE | `hinges` again: `brass` is in its note and in no title anywhere, which is the row that has to say why it is there |
| two nodes of ONE title | `chase-supplier` under `install`, `chase-tiler` under `kitchen` — the pair a vault gets by copy-paste, and the reason a row says more than its title |
| something put away | `_olai/Trash.olai`'s `tiles` — out of every list unless the query says `is:trashed` |

The two documents are what `packages/plugins/chat/e2e/features/chat_at_completion.feature` completes
against, and they are the smallest set that asks the question: one file whose
name is enough to find it and one whose folder is part of what is written, in a
corpus that also holds an outline, so the completion is over the whole served
directory rather than over one kind of file. The nodes above them are what
`packages/plugins/chat/e2e/features/chat_at_nodes.feature` completes against, for the same reason one
level in: a row with ancestors, a row found by something a reader cannot see on
it, and two rows nothing but their place tells apart.

The trash is `_olai/Trash.olai` — the one trash, same as every other corpus.
`outlines_index` answers in path order and that file sorts first, so the
scripted agent's `add` verb skips it: capturing into the trash is not a
capture, and a row written there is drawn on no page (#226).

The third child is the model in one line: `order` carries no mark, so it is a
bullet rather than a task nobody has started, and the nudge above does **not**
name it — an unmarked child is not an unfinished one (website/docs/format.md's Status
section). `install` is the one task still open under `kitchen`, and it is the
whole of what the nudge names.

Every chat scenario is `@scratch:chat`, because the agent WRITES: it is served a
private temp copy with a server of its own, and both go away with the scenario.

## `journal/` — a set with dates in it, and a vault of daily notes

Two outlines whose nodes carry `date`, for the month in the sidebar and the day
view. Neither OUTLINE is a journal and neither is named like one: that is the
point, since a day is a query over the whole set.

Beside them is the one filename that does mean something — a `Daily/YYYY/MM/`
tree of documents, laid out the way the human's own vault is, for
`packages/plugins/journal/e2e/features/daily_notes.feature`:

| what | where |
|---|---|
| a daily note on a day that also has nodes | `Daily/2019/11/2019-11-05.md` — the composition: the note first, `ferry`/`posts`/`rails` below |
| a relative `.md` → `.md` link, climbing three directories | that same note → `../../../notes/ferry.md`, whose target is `notes/ferry.md` |
| a daily note on a day with NO dated nodes | `Daily/2019/11/2019-11-08.md` — a note-day is a link, and does not claim to be empty |
| a document that merely NAMES a date | `Daily/2019/11/2019-11-09-recap.md` — so the 9th stays unmarked |
| TWO documents claiming one date | `Daily/2019/11/2019-11-12.md` and `notes/2019-11-12.md` — a vault mid-migration, both listed in path order |
| a day with neither | the 7th — quiet marks, still a link to the empty page. Creating the note is that page's + day note (`document_editing.feature`) |

The link is written with `..` on purpose. The note is drawn on `/d/2019-11-05`,
which is not a file at all, so a link left relative would be resolved by the
browser against the ROUTE; the base is the note's own directory, and the only
way to say so is a path that climbs out of it.

The two claimants sit in *different* folders on purpose too — the old note where
the vault used to keep them, the new one under `Daily/` — because that is the
directory the design named, and because path order has to be a real order
between them rather than two names in one folder.

| what | where |
|---|---|
| one day, two outlines | `2019-11-05` has `ferry` (life.olai) and `posts` + `rails` (work.olai) |
| a bare date and a datetime on the same day | `posts` is `2019-11-05`, `rails` `2019-11-05T14:30` |
| a datetime that must count for its own day | `ferry` is `2019-11-05T09:00` |
| a day with one node | `2019-11-06` — `pack` |
| a day in the month before | `2019-10-28` — `survey`, which is what paging back finds |
| a node scheduled one day and FINISHED another | `survey`: `date` `2019-10-28`, `done` `2019-10-29`, so it is on both, once each |
| a dated `todo`, which no day reads | `filed` is `todo: 2019-11-21`, and the 21st is unmarked — only `date` and a dated `done` place a node |
| a dated node with a note, a tag and a mark | `posts` (`doing`), `rails` (`#home`) |
| undated nodes, which no day may collect | `deck`, `trip`, `sweep` |

**The dates are in 2019 on purpose.** A calendar is one of the few things whose
behaviour depends on what day it *is*, and `packages/plugins/journal/e2e/features/journal_and_calendar.feature`
has a scenario that asserts `/today` is empty. Dating the fixtures to a year
that has already happened is what keeps that scenario honest on every day it
will ever run. The one scenario that needs a note on TODAY writes one, under
`@scratch:journal` — a day nobody knows in advance cannot be a tracked file,
and writing it is also the honest test of a `.md` dropped into the directory
while a page is open.

## `agenda/` — a set with something owed in it

Two outlines whose dates are all in the past, for `packages/plugins/journal/e2e/features/agenda.feature`.
The agenda reads `date` and the mark TOGETHER, so this corpus is one of each
pair they can make:

| what | where |
|---|---|
| a `todo` whose day has gone | `posts` — `2019-11-05`: overdue |
| a `doing` whose day has gone | `permit` — `2019-10-30`: overdue too, and the older of the two, though written after it |
| a dated bullet | `delivery` — `2019-11-02` with no mark: an OCCURRENCE, never late, and never on the agenda |
| finished work with a date on both fields | `survey` — on the 1st and the 4th's day pages, and on no agenda |
| work with no `date` at all | `paint` — a `todo` nobody scheduled, so there is no *when* to be late against |
| a date on the MARK and nowhere else | `latch` — `todo: 2019-11-21`, which no view reads as a day |
| overdue AND blocked | `visas` (life.olai) — after `photos`, which is under way, so the row says both |
| the blocker itself | `photos` — `doing` and undated, so it holds `visas` up without being on the agenda |

**The dates are in 2019 for the reason the journal corpus's are** — everything
here is overdue on every day this suite will ever run, and today and the days
ahead are empty until a scenario writes into them, which the `@scratch:agenda`
scenarios do.

Two outlines, again for one reason: the agenda groups by outline within each of
its sections, and one file cannot show a grouping. `visas` (life.olai) is
dated between `permit` and `posts` (work.olai), so the two orders — path order
across the groups, oldest first inside one — cannot both be satisfied by
accident.

## `now/` — a morning with something owed and a chat to start

One outline and one note, for the Now page's features under `packages/plugins/now/e2e/`. `worktop` is a `todo` dated `2026-08-09`, so it is late on every day this suite runs; the other two kitchen rows are undated until a scenario writes today's date onto one, which is how a row comes to be due today. `demo` is done and never owed. `cabinets.md` is a note a chat can belong to. Scenarios here are `@scratch:now`, because an agent and a person both write.

## `standing/` — a garden and some chores, with one standing instruction

One outline, one note and one declarations file, for the standing instructions' features under `packages/plugins/standing/e2e/`. `plants` is an instruction that starts off, with no chat. A scenario first writes its rule from the clock, half a day from now, then turns it on and writes its `standing-ran` back by whole days to make a time due, as a person editing the file would, so nothing depends on the hour it runs at. `pantry-list` and `chores` are ordinary rows a scenario makes into instructions. `pantry.md` is the note a run tries and fails to edit, and `_olai/Properties.olai` is where an agent tries to declare aliases. Scenarios here are `@scratch:standing`, because olai, an agent and the scenario all write.

## `now-plugin/` — a plugin the vault defines, with a list of its own on Now

`house.olai` is `now/`'s outline, so `worktop` is late on every day this suite
runs and the Agenda has a line before this plugin's list does. Beside it is
`plugins/bin-day/`, two files, for
`packages/plugins/now/e2e/features/a_plugin_in_the_served_directory.feature`,
and `plugins/errands/`, which hands in two named lists (`Shopping` and
`To post`) and nothing else.

The plugin is the OTHER half of what core's `Attention` door is for: the Now
page's agent is handed what is waiting from the plugins a build ships, and this
is a folder somebody wrote into their own directory this morning doing exactly
the same thing — one `register` call in `server.ts`, no browser half, no slot,
and two lines of invented data (`Put the green bin out`, `Flatten the packing
boxes`) that no file in the corpus holds. `read` is handed the day the page is
drawn for and stamps each line with it, which is why the source needs no clock.

**There is no consent anywhere in the corpus** — no `_olai/Settings.olai` — so
the folder arrives off and unapproved, like `morning-agenda/` and `plugins/`,
and a scenario that wants its list in the agent's sort presses **Turn on** on the
plugin's own page. Scenarios are `@scratch:now-plugin`, because approving
writes the settings file and one scenario edits `server.ts` to pause the plugin.

## `broken/` — two broken files and a healthy one

- `pantry.olai:3` — an unquoted key, so the line is not JSON (`not-json`).
  The whole file contributes no nodes.
- `shed.olai:2` — `parent` is `shhed`, which no node declares
  (`unknown-parent`, with `shed` as the did-you-mean).
- `larder.olai` — nothing wrong with it, and `larder.olai:2` has
  `see: ["flour"]`.

The two ways a file can be broken, side by side, and a third file that is not.
`pantry.olai` is *unparsed* — its lines could not be read — and `shed.olai` is
*invalid*: it reads perfectly and says something the set cannot hold. Since the
human's ruling of 2026-08-29 those cost exactly the same thing, which is
themselves: each keeps its place in the sidebar, each draws its own rows where
its tree would be, and `larder.olai` is live, drawn and editable beside them.

`larder.olai`'s `see` is the third claim and the reason it points where it does.
`flour` is declared on a line of `pantry.olai` that did not parse, so "no node
declares `flour`" is a **guess** while that file is mid-edit — the validator
withholds it rather than reporting it, and a withheld finding may not take a
healthy page down. Two `see` edges of exactly this shape served an empty vault
for thirty minutes on 2026-08-25 (`cold-boot-all-or-nothing`). What a reader
gets instead is the dangling face the derivation already draws.

## `tangled/` — findings that name two files at once

Every line here is valid JSON and a well-formed record, so the whole-set
validator definitely runs. That is the point: this is where a finding that
names TWO files is exercised, which needs errors that reach across one — and
where the two ways of naming a second file are told apart, since one darkens it
and the other does not.

- `attic.olai:3` — `after` names `donate`, which nothing declares
  (`unknown-target`) → belongs to `attic.olai` alone.
- `cellar.olai:2` — `parent` is `attic`, which lives in `attic.olai`
  (`foreign-parent`) → **names** the other file, and breaks only this one.
- `cellar.olai:3` — a second `boxes`; `attic.olai:2` claimed it first
  (`duplicate-id`) → **breaks both**.
- `cellar.olai:4` — `parent` is `nowhere` (`unknown-parent`) → belongs to
  `cellar.olai` alone.
- `cellar.olai:5` — `parent` is `porch`, which lives in `porch.olai`
  (`foreign-parent`) → the pointed-at file is HEALTHY, which is what this line
  is here for.
- `porch.olai` — nothing wrong with it at all, and pointed at all the same.

**A finding NAMES a second file and BREAKS one or two, and the two are not the
same question** (`implicatedBy` against `blamed`, in
`packages/format/src/verdict.ts`). Both ends of a duplicate id go dark and both
carry the row, because "which file is broken" has no single answer there —
while the duplicate stands nobody can draw the second claim, and filing it
under one of the two would put a page on screen the validator has just refused.
A `foreign-parent` is the other kind: the record that reached across is at
fault, the file it reached AT did nothing, and the fix is the `parent` field in
the file that goes dark — so the parent's file keeps its tree and keeps
accepting writes (`Related.broken: false`, said by the rule that made the
finding). So `attic.olai` and `cellar.olai` are broken here, `porch.olai` is
NAMED and live, and the corpus says something rather than simply being a vault
where everything is wrong.

## `typed/` — a vault that declares its property types

Six keys declared in `_olai/Properties.olai`, and four lanes carrying values of
them. It is its own corpus rather than a corner of `good/` for one reason worth
knowing: **a declaration fences a key across the whole vault**, so typing `pr`
here would have made `good/`'s `pr: https://…/179` a broken file and taken a
dozen scenarios about the chip run down with it. Two vaults is what "declaring
a key changes the whole namespace" looks like from a test suite.

| what | where |
|---|---|
| a `ref` whose variants are its own children | `merge` → `auto`, `human` |
| a `ref` pointing at a roster elsewhere | `agent` → the children of `agents` in `agents.olai` |
| an `int` | `records` — 189, 193, 200, and a 1000 that a string comparison would put inside `190..200`. NOT `pr`, deliberately: olai's own vault declares `pr-url` as text (the human, 2026-08-25), and a fixture teaching the opposite about the same word would be the one place in this repository that disagrees with the board it ships beside. |
| a `date`, both stored widths | `dispatched` — an instant on `props`, a bare day on `chips` |
| a `doc` | `brief` on `props`, naming `briefs/tp.md` |
| a `path` | `worktree` on `props` — a checkout path, one of the format's own kinds, not a live face |
| a kind a PLUGIN contributed | `run` on `board-lane`, declared `{"type":"odu-run"}` — `olai-plugin-odu`'s word, which is what licences the CI chip. A path it is not: the value is a run id, and a chip that offered to open it would be offering a page that does not exist |
| an UNDECLARED key on a typed board | `terminal` on `far` — prose, legal, untouched. Deliberately NOT declared here: `terminal` is `olai-plugin-kolu`'s kind, and this corpus is about the format's own vocabulary |

The set validates as it stands, which is the point: a declaration never lands on
a board with violations (https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/typed-properties.md's
clean-then-declare), so a fixture that shipped one would be a fixture nobody
could serve.

## `lanes/` — a board whose steps name terminals

`backlog.olai` is the bare SECOND page this corpus owes the sidebar press: it
carries no terminal and no `agent-session`, so the vault's roster is still the
nine of `lanes.olai` — its whole job is to be a page none of those agents live
on, so that pressing one from the roster has somewhere to CARRY the reader and
the navigation half of the gesture is assertable rather than vacuous.

Four lane steps in three states, each carrying a `terminal`, and the lines of
`_olai/Properties.olai` that make them mean anything:

```jsonl
{"id":"prop-terminal","ord":"a0","title":"terminal","custom":{"type":"kolu-terminal"}}
{"id":"prop-agent-session","ord":"a2","title":"agent-session","custom":{"type":"chat-agent-session"}}
```

**The second row is a BOARD KEEPING THIS KIND ON A COLUMN OF ITS OWN NAME,
exercised rather than described.** `chat` is a plugin, so the key a node agent
carries is its composed kind word `chat-agent-session` — and `lanes.olai` carries
the bare `agent-session` instead, which is a word olai claims for nobody and
reads as a binding only because that row says to. This corpus keeps the bare key
on purpose so that the declared-column path is the path the suite walks. A
fixture renamed to the claimed word would have tested the easy half.

**That row is load-bearing and its absence is silent.** `terminal` is a kind
`olai-plugin-kolu` contributes, and the ownership walk finds its key by that
DECLARATION rather than by the key's name (`claimants.ts`) — so a `lanes/`
without this file draws no Dock row on any step, says nothing about why, and
every scenario in `terminal_door.feature` fails on an empty page. It used to work
without one, which is exactly the name-matching the kind replaced: a property
somebody happened to call `terminal` got a door in a vault that had said nothing
at all.

The VALUES are ids and prefixes of them (`11111111`, and one whole uuid),
because the fleet resolves a prefix and the block says so when one names
several. They are hex, which is what that kind admits — a value with a remark
stapled to it is refused, and `typed/`'s `far` is where that mistake is kept, on
a key deliberately left undeclared.

## `morning-agenda/` — a plugin the vault defines, standing on one the build ships

`work.olai` is four dated rows and a node to seat an agent on: two pieces of
un-done work owed in 2019 (so they are overdue whenever this runs) and one
OCCURRENCE — a dated row with no mark — which is on the day and is nobody's late
work. That third row is the assertion, not the padding: it must not appear on an
overdue line.

`plugins/morning-agenda/` is the plugin: a `README.md` saying in a heading and a
sentence what it is, and `server.ts` beside it. There is no `browser.tsx`,
because a plugin that draws nothing is a whole plugin. There is **no consent
anywhere in the corpus** — no `_olai/Settings.olai` with a `morning-agenda` node
on it — so the folder arrives off and unapproved, exactly as one copied in from
another vault does, and a scenario that wants it running presses **Turn on** on
its page.

The source is `website/docs/dynamic-plugins.md`'s worked example with **two lines
changed, both of them the clock**: it looks from midnight rather than seven and
beats every second rather than every five minutes, because a scenario cannot sit
out either.

That sentence is checked rather than promised. `../morning_agenda.test.ts` reads
`plugins/morning-agenda/server.ts`, substitutes the two lines back, and asks the
page whether it carries the result — so **this file is not edited by hand**:
change the page and regenerate it, or the suite says which line wandered.
Everything else — the key
it names (`journal.agenda`), the shape both ends spell, the delivery, the
once-a-day guard — is the source a person would paste.
`packages/plugins/vault-plugins/e2e/features/the_morning_agenda.feature` is what it is for.

## `plugins/` — the folder a plugin the vault defines IS

Two of them, and they are the two kinds:

- `plugins/swatch/` is all three files. Its `server.ts` teaches the vault the
  kind `hex` and its `browser.tsx` hangs a chip on any value wearing the
  composed word `swatch-hex` — which `colours.olai`'s `amber` row carries. The
  chip draws `data-swatch`, an attribute the FIXTURE's own source writes, because
  a plugin a vault defines is by definition not in this build's testid table.
- `plugins/greeting/` is two, and it draws nothing. It is here for its **knobs**:
  a `Config` with one of each control the settings reader draws — a short
  choice (`tone`), a switch (`bright`), a bounded integer (`size`) and a long
  choice (`shape`) — so the controls under *Settings* on the plugin's own page
  and in its row on the plugins panel have something real to write, and an
  out-of-range number has something real to refuse.

`toolbox.ts` sits at the root and is the point of the claim's scope: `.ts` is
claimed **only under `plugins/`**, so this file is not served at all — no
address names it, the sidebar's file tree does not list it, and nothing compiles it.
A vault is somebody's directory and is full of files that are none of olai's
business.

**Nothing here carries consent.** There is no `_olai/Settings.olai`, so both
plugins arrive off and unapproved and every scenario that wants one running says
yes to it on its page — which is the gesture under test rather than a fixture's
say-so.

## `plugin-services/` — one vault plugin standing on another

`plugins/swatch/` and `plugins/palette/`, where swatch's `server.ts` names
`serviceTag("palette.colours")` in its `needs` and palette's offers it with
`Offers.own`. Neither is in any build. The scenarios are about what happens to
the consumer when the provider is approved, switched off, switched on and
replaced — and the regex palette's `server.ts` carries is what a step edits to
replace it, so the consumer's kind starts admitting a different set of colours.

Consent is absent here too, so each plugin is turned on at its page in the order
a scenario means to prove something about.

## `reader/` — the reading companion, a vault plugin that draws outside outlines

`plugins/reader/` is a companion for reading a book in French, and the worked
material of `website/docs/dynamic-plugins-examples.md`: every code file that
page prints is held equal to it by `../reader.test.ts`. Change the page and copy
it here, never the other way round.

- `book.olai` is the book: a page row, and under it a sentence row `s1` whose
  `reader-pair` property holds the French, ` | `, and the English. The text is
  the opening of Jules Verne's *Le Tour du monde en quatre-vingts jours*, which
  is in the public domain.
- `vocabulary.olai` is where the words being learnt go: a root row whose id is
  `vocabulary`, which the server file adds each new word under, and one word,
  `maison`, due `2026-01-01`, so the review always has a word to offer.
- The plugin is seven code files: the two entries, `words.ts` (the surface,
  imported by both), `columns.tsx`, `pairs.ts` (imported by both), `types.ts`,
  and `lib/sm2.ts` (imported by the server file). The status line on its page
  reads `7 files, 446 lines`, which a scenario asserts: change a file and that
  number moves.
- The browser file adds a **Reading** section to the sidebar linking both
  files and the review, the shortcut `Cmd` + `Shift` + `Y` that opens the
  vocabulary, a palette row that opens the book, the two columns under every
  sentence with each French word a button, and the review at the foot of the
  page of the vocabulary's top row (`/zoom/#vocabulary`; a whole file's page
  draws no page foot).
- Its own page is `/plugins/reader/app`, and the review is
  `/plugins/reader/app/review`, opened by the command **Start review** in the
  palette and by `Cmd` + `Shift` + `E`. The key and the command open their
  addresses with `Navigate`, navigation's own verb. Each face is found by a
  `data-reader` attribute the files write themselves.
- The server file answers `words.add`, `words.next` and `words.grade`, typed
  by `ImplementSurfaceDeps`, and lists the two that write in `writes`, passing
  the caller's writer and session rule from `RequestAuthority` to the gate. A
  scenario finds the added word's file in the commit panel and the graded
  word's next due date on its row; another rewrites `vocabulary.olai` without
  its `vocabulary` row, and the gate's refusal is drawn under the sentence
  (`data-reader="refused"`) with nothing written.
- `chapter-1.reader` is a transcribed page, two lines of French ` | ` English.
  The server file claims `.reader` with `FileKinds` (kept, opaque) and answers
  `pages.read` from the gate's reading; the browser file's `file.page` face
  draws it as two columns, and a scenario rewrites it on disk to one line.
  Another holds the drawn element while a built row is switched off and on,
  and finds the same element after. Unclaimed — the reader off — its address
  says olai can't open `.reader`.
- `notes.md` is an ordinary note, above which the reader's
  `document.page.head` face says **Reading companion** and under which its
  `document.page.foot` face draws a link to the review. It holds one fenced
  block whose language is `reader`, a sentence whose French names
  `[[maison]]`: with the reader on, its `document.block` face draws the block
  as columns and is handed the `[[maison]]` as written; with it off, the block
  is code. A scenario rewrites the note on disk to a two-line block.
- The plugin's `README.md` ends with a `reader` block too, which its approval
  page draws as code.

There is no consent here: `reader` arrives off and unapproved, and a scenario
turns it on at its page. It is an ordinary plugin and nothing in it is about
getting past that page.
`packages/plugins/vault-plugins/e2e/features/the_reading_companion.feature` is
what it is for.

## `tour/` — the directory the website's pictures are taken in

No scenario names this corpus. `../tour.sh` copies it to a scratch directory
and serves the copy, and `../tour.ts` photographs and records that server for
olai.page (`just website-tour`). Nothing serves this tree itself.

Every date is written as though today were `2026-08-12`, the docs' example
day. `tour.sh` moves each date in the copy by the days between that day and
the real one, because the Agenda counts from the server's clock:

| row | mark and date | on the Agenda |
|---|---|---|
| `cabinets` | `doing`, `2026-08-07` | 5 days late |
| `plumber` | `todo`, `2026-08-12` | today |
| `deposit` | `todo`, `2026-08-15` | in 3 days |
| `tiler` | `todo`, `2026-08-26` | in 2 weeks |

`paint` has no mark until the scripted agent marks it done. The ids
`paint`, `deposit`, `tiler`, and `plumber` are the ones the exchanges in
`../tour-agent.ts` name.

`notes/cabinets.md` is the document the pictures show beside the outline:
frontmatter, two headings, a table, a task list, links to `finishes.md` and
`quote.html`, a link to the row `cabinets`, and `art/handle.png`, a copy of
the one in `good/`. It holds no math or callout, because olai draws those as
text today and the pictures must not show them as working. It holds no
wikilink either: the pictures were taken with standard links.

`notes/quote.html` is the HTML page in `html-page.png`: its own `<style>`, no
script. `money.journal` is the ledger in `ledger.png`, a copy of
`packages/plugins/hledger/e2e/fixtures/household.journal`. `tour.sh` shifts
dates only in `.olai` and `.md` files, so the ledger keeps its 2024 dates.

`_olai/Settings.olai` switches off `odu` and `kolu`, which would reach for
services on the machine, and the four agents other than Claude Code, which the
tour does not set up. The Plugins panel would otherwise list each of them
under *Needs attention*. `tour.sh` refuses to start the server when the copy
does not switch `odu` and `kolu` off.
