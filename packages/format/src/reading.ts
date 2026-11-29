/**
 * What a READ of the set asks, and what it says back.
 *
 * Data, and nothing but: there is no index in this file and nothing here walks
 * anything. It DOES reach `./derive.ts`, `./node.ts` and `./references/referring.ts`, for
 * five shapes each of them declares beside the thing that produces it —
 * {@link Progress}, {@link Status}, the record's own mark fields, {@link Site},
 * the `{file, line}` every answer here is situated by, and {@link Way}, the two
 * ways one record can refer to another — which is the same
 * borrowing `./committing.ts` does from `@olai/git/state`: the shape travels,
 * so it is declared once at its source rather than copied to the module that
 * carries it.
 *
 * It is here for the reason `./committing.ts` and `./searching.ts` are, and the
 * argument is those files' word for word — this package is the floor both the
 * ops layer and the wire spec stand on, and a vocabulary spelled in either of
 * those would have to be spelled again in the other.
 *
 * `./searching.ts` moved ONE of the four reads down here and argued it from a
 * drift that was live. These are the other three — the directory
 * (`outlines_index`), one node in full (`outlines_read`), and a node with everything
 * under it (`outlines_subtree`) — and they were **the last query answers with no
 * wire shape at all**: TypeScript interfaces in `@olai/ops`' `query.ts`, which
 * no surface can declare and no browser can be handed. They are moved BEFORE
 * anything carries them rather than after, which is the whole lesson of the
 * search case: that one was found the other way round, live on the wire, with
 * an agent reading a field the palette's encoder silently dropped
 * (https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/surface-mcp-positions.md, position (a)).
 *
 * **Three things this move had to get right, and all three were written down
 * before it was made** (that document, position (c)):
 *
 * *Here, and not `@olai/ops`.* The obvious phrasing — declare them in the
 * producing package and re-export from `@olai/surface` — is wrong in its
 * load-bearing half: it makes the wire spec depend on the ops layer, which is
 * the ban that made the duplication structural in the first place
 * (`packages/ops/package.json`: "`@olai/surface` is deliberately absent"). No
 * more than `CommitRequest` and `Pending` are re-exported from their producer.
 * The floor is the floor.
 *
 * *`Applied` is NOT one of them.* The ops layer's `Applied` and
 * `@olai/surface`'s are genuinely DIFFERENT types — the editor's adds `undo`
 * and drops `summary`, `sort`, `captured` and `rev` — and that narrowing is a
 * design argued at length in `packages/surface/src/edit.ts`. Two things spelled
 * once each, not one thing spelled twice, so there is nothing here for a shared
 * declaration to say. A vocabulary crossing a floor and a keyboard's answer are
 * not the same kind of value.
 *
 * *The summary is renamed on the way.* {@link OutlineSummary} arrives from
 * `@olai/ops` as `Outline`, and this package already exports an `Outline` —
 * one file's decoded nodes (`./set.ts`). Both carry `file` and both carry
 * `nodes`, where `nodes` is a node LIST on one and a COUNT on the other, so the
 * collision is the nastier kind: the shapes look compatible at a glance. A
 * rename away from a plausible bug rather than from a compile error, which is
 * why it is done here and not left to whoever meets it.
 *
 * **What stays in `@olai/ops`** is the same division `./committing.ts` and
 * `./searching.ts` keep. Nearly every field below is a statement about records
 * in this package's own vocabulary — an id, a `file:line`, a {@link Status},
 * the ancestor titles `ancestorsOf` walks, the mark a record stores. WHICH node
 * a read is about, which mirrors resolve to it, how far a walk descends and
 * what a broken file leaves sayable are questions about the SET, and they stay
 * with the derivations that answer them. The shape is the floor's; the walk is
 * the ops layer's.
 *
 * `truncated` on {@link Subtree} is the one exception and is named as one, the
 * way `./searching.ts` names `matched`: it is a fact about the WALK rather than
 * about the record — that it stopped where it was told to. It belongs here
 * anyway, because it is a field of an ANSWER and the answers are the floor's;
 * what it must not become is a licence to read the sentence above loosely for
 * the next field somebody proposes.
 */

import { DeadLink } from "./references/dead.ts"

import { ClaimData } from "./kinds.ts"
import { Schema } from "effect"

import { Reference, Way } from "./references/referring.ts"
import { Custom } from "./custom.ts"
import { Progress } from "./derive.ts"
import { MARKS, MirrorNode, RegularNode, Site, STAMPED, Status } from "./node.ts"

/**
 * One node, SITUATED — the shape every read of the set answers with.
 *
 * Flattened on purpose, and not a {@link Located}: a caller of a read wants the
 * node's facts beside where it lives, not a record nested under a file and a
 * line. The two are the same {@link Site} carrying different things — the
 * record verbatim on one, what a reader needs to see on the other — which is
 * why they stay two declarations and the PLACE stays one. `@olai/ops` builds
 * one with `foundOf` and every other answer in this
 * file hangs off it — {@link Detail}, {@link Subtree}, {@link Placed}, and one
 * level up the search hit in `./searching.ts`. It is the atom of the whole read
 * vocabulary, which is why it sits at the top of the module named for that
 * vocabulary rather than inside the one named for a query.
 */
export const Found = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  /** Where a person is pointed — `./node.ts`'s {@link Site}, the same pair an
   *  error names and a record in the set carries. Spread rather than respelled
   *  for the reason the mark fields below are: what it means to be somewhere in
   *  the loaded set is one declaration's to say. */
  ...Site.fields,
  /** The mark the node carries — a mirror's being its target's, since that is
   *  what it shows. ABSENT when it carries none: nobody marked it, so it is a
   *  bullet rather than a task nobody has started. */
  status: Schema.optionalKey(Status),
  /** The canonical ancestor titles, outermost first. What makes a bare title
   *  like "order" mean something in a list of strangers. */
  path: Schema.Array(Schema.String),
  /**
   * The parent node's id. Absent at a top-level root — a root has no parent,
   * and an empty string would be an id nobody minted.
   *
   * HERE rather than reconstructed from {@link path}: that field is titles,
   * and every write that names a parent takes an id. A caller that can see
   * "Bugs" and not `bugs` can only file a sibling by searching (a word match
   * for an exact structural fact) or by walking a subtree whose notes they
   * did not want. The incident that named this field (2026-08-28) was exactly
   * that: one identifier, and the cheap reads did not carry it.
   *
   * The RECORD'S OWN field, like {@link Placement.parent} one declaration
   * over — same absence rule, same id. A second spelling here would be free
   * to stop meaning what the file means.
   */
  parent: RegularNode.fields.parent,
  /** Free cross-references this node carries, as target ids. Absent when the
   *  node has none — so a reader can traverse without a second read, and a node
   *  that does not point anywhere does not pretend to.
   *
   *  The RECORD'S OWN declaration, and so are the three below it: what these
   *  fields carry is the file's value handed back verbatim, so a second
   *  spelling of them here would be free to stop meaning what the file means.
   *  The prose differs because what is worth saying about a field on an ANSWER
   *  is not what is worth saying about it on disk. */
  see: RegularNode.fields.see,
  /** What this node must come AFTER, as target ids — the edges it carries
   *  itself, exactly as they are written.
   *
   *  Here for the same reason `see` is, and now for a second one: `outlines_after`
   *  removes a target BY ID, so a reader that could not see the list could only
   *  change it by guessing. Not the derived blockedness — what is standing in
   *  the way right now is a question about marks, and this is what the record
   *  says. A node read answers both, and {@link Detail.blockedBy} is the other
   *  one; a hit answers this half alone, which is the half `outlines_after` takes. */
  after: RegularNode.fields.after,
  /**
   * The named facts this node carries that olai gives no meaning to — the
   * record's own map, handed back VERBATIM, and what `outlines_prop` writes into.
   * Absent for a node carrying none, which is the writer's own rule for
   * absence rather than an empty map on every bullet in the vault.
   *
   * Here rather than on {@link Detail} alone, which is the whole of the change:
   * a search hit is a {@link Found}, so a property answered only by `outlines_read`
   * made "every lane at review" a query PLUS one read per hit — and an agent
   * that has to read each hit to see the fact it searched by is doing by hand
   * what the query already knew. `prop:agent=claude-opus` now answers with the
   * `pr` beside it, in one call. Same for a child in a node's list and a row of
   * a subtree, for the reason `see` and `after` are read there: an answer that
   * situates a node says what that node carries.
   *
   * **The values travel WHOLE — not truncated, not reduced to their keys** —
   * and that is a decision about wire cost, not an omission of one. A cut value
   * is a value a reader cannot tell from a short one, and the first thing it
   * would cut is the half of a URL that makes it a link; keys alone would hand
   * back the question rather than the answer, and would make `custom` a list on
   * one answer and a map on another, which is precisely the drift
   * `./searching.ts`'s header exists to refuse. The size of an answer is the
   * REQUEST'S dial — `limit` — and that one is exact, where a cut inside a
   * value is a guess every reader has to second-guess. What a hit carries is
   * already unbounded prose the reader wrote: `title`, and `path`, which is
   * every ancestor's title. A property is a named fact and is smaller than
   * both.
   */
  custom: RegularNode.fields.custom,
})
export type Found = typeof Found.Type

// ── the directory ──────────────────────────────────────────────────────

/**
 * A file the set could not load — the torn arm of both listings.
 *
 * A VALUE and not a refusal: the directory still serves the file, and the
 * listing says so. The dependent facts of a successful read exist only on the
 * other arm, which is why this one is just the path and the reason.
 *
 * Shared rather than spelled twice, because {@link OutlineSummary} and
 * {@link DocumentSummary} answering a torn file differently would be the
 * inconsistency the ruling retired. What differs between the two listings is
 * the other arm; this one is the whole of what can be said about either.
 *
 * Not on the package's surface, for {@link Missing}'s reason: a consumer
 * holding a listing row narrows it with `"unreadable" in`, which needs no
 * name. It is exported the day something wants to say the arm out loud.
 */
const Unreadable = Schema.Struct({
  file: Schema.String,
  /** Why it is not loaded, in the validator's own words — and the whole of
   *  what can be said about the file, which is why it is the only other
   *  field. */
  unreadable: Schema.Array(Schema.String),
})

/**
 * One outline FILE, as a listing says it — a count and the titles at the top,
 * never the nodes.
 *
 * RENAMED at the move, for the reason the module header gives: `Outline` is
 * taken here and means one file's decoded NODES. This is the summary
 * `outlines_index` answers with, and the summary is what a map is: enough to
 * choose a file, nothing that would make listing a directory cost what reading
 * it does.
 *
 * **TWO ARMS, and the file that did not parse is the second one.** It used to
 * be one flat shape with an optional `unreadable` beside a `nodes` and a
 * `roots` filled in with `0` and `[]` — a count nobody counted and a claim
 * that the outline is about nothing, on the one file where neither could be
 * known. Each field read honestly alone; the untruth lived in the combination,
 * held apart by a convention a reader had to know: *if `unreadable` is here,
 * disbelieve the two above it.* An agent that read `nodes` and did not think
 * to look further was told an unparseable outline was an empty one.
 *
 * So the dependent facts exist only on the arm that grounds them. Ruled
 * 2026-08-22: a torn file answers `{file, unreadable}`. It is also the shape
 * this module's own neighbour already uses for the same kind of news —
 * {@link Missing} is how a read of an id the set does not hold answers — and
 * a listing spelling it as an optional field was the asymmetry saying which of
 * the two was thought through.
 */
export const OutlineSummary = Schema.Union([
  Schema.Struct({
    file: Schema.String,
    /** Regular nodes in it. Mirrors are placements, not nodes, so they do not
     *  inflate the count. */
    nodes: Schema.Int,
    /** Its top-level titles, in order — what the outline is ABOUT, in the space
     *  a listing has. */
    roots: Schema.Array(Schema.String),
  }),
  Unreadable,
])
export type OutlineSummary = typeof OutlineSummary.Type

/**
 * The whole listing, in the envelope it travels in.
 *
 * The field earns itself twice. A bare array is not a JSON object, and the MCP
 * face wraps anything that is not one under a `value` key it invented — so the
 * choice is a name that says what the list is or a name that says nothing. And
 * an envelope is where a second fact about the listing would go if the
 * directory ever grew one; an array has nowhere to put it.
 */
export const OutlineAnswer = Schema.Struct({
  outlines: Schema.Array(OutlineSummary),
})
export type OutlineAnswer = typeof OutlineAnswer.Type

/**
 * THE OUTLINE PATHS AND NOTHING ELSE — the same directory, asked the smaller
 * question.
 *
 * It exists for the one caller that never wanted the listing: a CAPTURE is
 * aimed by a convention read off the file NAMES ({@link ./inbox.ts}'s
 * `captureInto`), and a face with no store of its own — an agent's `capture`
 * over a socket — had no way to ask for them except by asking what every
 * outline HOLDS. That answer counts the regular records of every file in the
 * directory and throws all of it away but the paths, and the retry the capture
 * race needs asks for it twice (roadmap `perf-capture-paths`).
 *
 * NOT A NARROWING OF {@link OutlineAnswer}, and not derived from one: the
 * listing keeps its counts and its roots, because `outlines_index` is what an
 * AGENT reads to choose a file and those are what it chooses by. This is a
 * second question with a smaller answer, which is what makes the two doors
 * honest — one costs the directory's records and says so, the other costs its
 * names.
 *
 * IN PATH ORDER, which is the set's own ({@link ./set.ts}'s `assemble`) — the
 * browser presents that order. Convention selection separately checks stems
 * directly under `_olai/` and refuses ambiguity; order never breaks a tie.
 */
export const PathsAnswer = Schema.Struct({
  claims: Schema.Array(ClaimData),
  outlineRow: Schema.String,
  paths: Schema.Array(Schema.String),
})
export type PathsAnswer = typeof PathsAnswer.Type

// ── the documents ──────────────────────────────────────────────────────

/**
 * One DOCUMENT of the served directory, as a listing says it — its path, the
 * line it opens with, how much text is under that, and the named facts the
 * file writes about itself.
 *
 * The outline listing's twin ({@link OutlineSummary}), and deliberately the
 * same shape of answer: enough to choose a file, nothing that would make
 * listing a directory cost what reading it does. What differs is what a `.md`
 * HAS. An outline is records, so its summary counts them and names its roots;
 * a document is one text with no structure below the file, so what can be said
 * about it is the line it opens with, its size, and — when it has any — the
 * properties its frontmatter writes. Those last are already on the face the
 * decode built; reporting them costs no second read, and a listing that
 * omitted them while a search hit carried them would be two answers to one
 * map.
 *
 * `title` is a DERIVATION and not a field — the prose reading's `firstLine` (`@olai/prose`'s `read.ts`),
 * the same rule the web draws on a document's page — because a document
 * has no record for a name to be written on. That is the whole of the
 * `md-second-class` asymmetry in one field, and it is answered here rather
 * than left out: a listing of twenty paths says which directory an agent is
 * in, and a listing of twenty paths with their opening lines says which file
 * to read.
 *
 * **TWO ARMS, matching {@link OutlineSummary}.** A document the set could not
 * read used to carry `unreadable` beside a `title` and a `bytes` filled in
 * with `""` and `0` — a name nobody read and a size nobody measured, the same
 * convention a listing of outlines used to ask a reader to know. The ruling
 * that split the outline row ({@link OutlineSummary}) is the ruling that
 * splits this one: one listing answering a torn file one way and the other
 * listing answering it another would be the inconsistency that ruling removed
 * from both at once.
 */
export const DocumentSummary = Schema.Union([
  Schema.Struct({
    file: Schema.String,
    /** What the document is CALLED — its first line with the heading marks off,
     *  and its filename when the body has no line to be named by. The document's
     *  own face answers it (`./document.ts`), so this listing, the browser's rows
     *  and a search hit all say the same name. */
    title: Schema.String,
    /** Its text's size in bytes, as UTF-8 — what a caller decides with before
     *  asking for the whole of it. It is the size of the text `markdown_read`
     *  would answer with, which is the file's own size for a file that is valid
     *  UTF-8 and every `.md` anything here wrote. A file that is NOT can read
     *  larger than it is on disk, because the bytes the decoder could not read
     *  became replacement characters before this counted them — the number stays
     *  true to the text you will be handed, which is the one this field is for. */
    bytes: Schema.Int,
    /**
     * The named facts the file writes about itself — a `.md`'s YAML frontmatter,
     * the same open map a search hit carries as `props` and a node's `custom`.
     *
     * OMITTED when the document wrote none: an empty map is nothing
     * ({@link ./write.ts}'s `nothing`), and a listing of twenty files should
     * not grow twenty `{}`s to say so. Present, the keys are in the file's
     * canonical order, the same order a hit and the page's own run draw. A
     * file that could not be read is the other arm, and carries no `props`:
     * nobody read the block.
     */
    props: Schema.optionalKey(Custom),
  }),
  Unreadable,
])
export type DocumentSummary = typeof DocumentSummary.Type

/** The whole listing, in the envelope it travels in — {@link OutlineAnswer}'s
 *  twin, and the field earns itself the same two ways: a bare array is not a
 *  JSON object, and an envelope is where a second fact about the listing would
 *  go. */
export const DocumentAnswer = Schema.Struct({
  documents: Schema.Array(DocumentSummary),
})
export type DocumentAnswer = typeof DocumentAnswer.Type

/**
 * WHAT A DOCUMENT READ MAY BE ASKED FOR — the `fields` dial a node read has,
 * at file size. Two names, and the rest is not a name: `file` and `version`
 * ride every answer (the way `id` rides every row), and `deadLinks` rides with
 * `text` because it is a reading of that text — with no text asked there is no
 * reading to report, exactly as the node reads keep it outside their dial.
 */
export const DOCUMENT_FIELDS = ["text", "referencedBy"] as const
export type DocumentField = (typeof DOCUMENT_FIELDS)[number]

/** The vocabulary as one sentence, read by the parameter's description and by
 *  the refusal of a name outside it — {@link LEGAL_FIELDS}' arrangement, so
 *  the two cannot teach different lists. */
export const LEGAL_DOCUMENT_FIELDS =
  DOCUMENT_FIELDS.map((name) => `\`${name}\``).join(", ") +
  "; `file` and `version` ride every answer already"

/** Asking for one document. A node read names an id because a node HAS one; a
 *  document has no identity below the file, so this names the path — the same
 *  spelling the listing answers with and `markdown_write` takes. */
export const DocumentRequest = Schema.Struct({
  file: Schema.String.annotate({
    description:
      "Path of a document (`.md`) under the served directory, exactly as `markdown_index` lists it.",
  }),
  fields: Schema.optionalKey(
    Schema.Array(Schema.String).annotate({
      description:
        "Name what the answer carries: " +
        LEGAL_DOCUMENT_FIELDS +
        ". `deadLinks` rides with `text`. `[]` answers `file` and `version` alone — " +
        "the cheap way to ask whether a document changed since you read it. An " +
        "unknown name is refused with this same list. Absent: everything.",
    }),
  ),
})
export type DocumentRequest = typeof DocumentRequest.Type

/**
 * One document: the path that was asked for, the `version` of the text under
 * it, and as much of the rest — the text, who refers to it — as `fields` named.
 *
 * NO `{ missing }` ARM, which is where this parts company with
 * {@link NodeAnswer} and {@link SubtreeAnswer}, and the difference is real
 * rather than a style choice. A node read answers the id it does not hold
 * because "is there a node called this?" is a question worth an answer — ids
 * are minted, guessed at and carried around in prose. A path is not guessed
 * at: it was listed, or a caller typed it, and the useful answer to a typo is
 * the near miss, which only a refusal carries (`NotFoundFailure`, with
 * `didYouMean`'s closest path). That is also the voice `markdown_write`
 * already refuses a missing path in, and the two reaching for one path should
 * not be told two different things about it.
 *
 * The `file` rides back for the reason it rides back on a write's answer: an
 * agent holding several reads in flight needs each body to say which path it
 * is, and the caller's own argument is the only spelling that can.
 */
export const DocumentBody = Schema.Struct({
  deadLinks: Schema.optionalKey(Schema.Array(DeadLink)),
  file: Schema.String,
  /** Sixteen hex digits of the SHA-256 of the document's text, as UTF-8 — the
   *  text this read would answer, whether or not `fields` asked for it, the
   *  same rule `bytes` follows in the listing. The same text answers the same
   *  version on every server and after every restart; any change to it moves
   *  the version. What a document write takes as its condition. */
  version: Schema.String,
  /** Verbatim, exactly as on disk. Markdown, interpreted only at view time —
   *  never `null` here, unlike the set's own `Document`: what the set does not
   *  keep the body of is not a document this read answers (`./references/written.ts`
   *  holds that split, and the tool refuses the other kinds by name). Absent
   *  only when `fields` did not name it. */
  text: Schema.optionalKey(Schema.String),
  /** Who refers to the document — its page's **Referenced by**, standard links
   *  and wikilinks alike. Absent when nothing does, or when `fields` did not
   *  name it. */
  referencedBy: Schema.optionalKey(Schema.Array(Reference)),
})
export type DocumentBody = typeof DocumentBody.Type

// ── the row a caller shapes ────────────────────────────────────────────

/**
 * WHAT `fields` MAY NAME — the vocabulary of the caller-shaped row.
 *
 * Every name a ROW of any full answer can carry the record's own way: its
 * `title`, its parent (`parent`), the edges it writes (`see`, `after`), its
 * schedule (`date`, `repeat`), its note (`desc`), the four marks, the three
 * instants the ops layer stamps rather than the record (`started`, `created`,
 * `changed`), and the derived `status` beside the marks it reads. The one
 * open name is the map: `custom` for all of it, and `custom.<key>` for one
 * property of it.
 *
 * `took` stands beside `status`, with the same standing as it — the one
 * derived answer the membership rule admits beyond the mark (the human's
 * exception, ruled 2026-08-29, closing olai#432's recorded deferral): how
 * long the work TOOK, in WHOLE SECONDS, derived at read time and never
 * stored, absent when there is no span to tell. The arithmetic is spelled
 * once, at the derivation itself (`tookOf`'s header) — the sentences about
 * the vocabulary name the fact and its owner rather than restating it. The
 * ask it serves is the recurring one this dial was born for, and fetching
 * the record's own instants per row to do the subtraction out loud is
 * ceremony the one derivation already answers. It stays the ONLY admitted
 * derivation beyond `status`: `progress` and the rest are a caller's own
 * arithmetic over one row, which is the line a dial for imitations of them
 * would erase.
 *
 * ONE list, because the refusal of an unknown name and the sentence the two
 * requests advertise are both written from it — the `MARKS` arrangement one
 * file over: a vocabulary spelled in two places drifts, and this one is what
 * an agent is TOLD. `MARKS` is spread, not re-spelled: the day a fifth mark
 * lands, the answer's rows can already carry it, which is the closure
 * `STAMPED`'s `satisfies` buys on disk.
 *
 * THAT CLOSURE, the whole way round, since the second review made it the
 * ask: the refusal sentence and the descriptions read this list THROUGH
 * {@link LEGAL_FIELDS}; membership is {@link isProjectable} and no `as`
 * speaks for it; the layer that copies the fields onto a row holds a
 * {@code Record<Projectable, …>} the compiler asks one entry per name of, so
 * a field added HERE is a missing key THERE the moment it exists; and the
 * row schema below, the list's one remaining second spelling, is pinned by a
 * test in `@olai/ops` that fails the day the two spellings disagree. And the
 * OTHER direction is {@link NOT_PROJECTABLE} below: this list says what is
 * nameable, that one keys every remaining record field by its reason not to
 * be — typed against the record's whole `keyof`, so a field the record grows
 * in neither list is a compile error the day it is born, never again a
 * review finding (how `worked` arrived nameless).
 *
 * What is NOT nameable, and why. `id` rides every row already; `children`,
 * `truncated`, `placed` and `path` are the walk's or the derivation's, not
 * the record's;
 * `blocks` is sugar that `after` answers for. And `file`/`line` were always a
 * row's PLACE rather than one of its facts: a caller shaping a lean read drops
 * the place first, which is the whole point of the dial.
 */
export const PROJECTABLE = [
  "title",
  "parent",
  "status",
  "took",
  ...MARKS,
  "started",
  "worked",
  "date",
  "repeat",
  "desc",
  "created",
  "changed",
  "see",
  "after",
  "custom",
] as const
export type Projectable = (typeof PROJECTABLE)[number]

/**
 * THE PARTITION'S other half: every record field NOT in {@link PROJECTABLE},
 * keyed by its reason — `id` because it rides every row already, `ord`
 * because a fractional index is a sorting detail no read reports, `blocks` because
 * `after` answers the same edge said from the waiting node, `mirror`
 * because a placement's own mark is the node it shows.
 *
 * The TYPE is the fence the comment above the list only promises: a
 * `Record` over exactly the record keys {@link PROJECTABLE} does not name,
 * so a field the record grows in NEITHER list is a missing key here the
 * moment it exists, and one listed twice is an excess property — the day
 * the record says something new, the compile says which half of the
 * partition it was born into. The `DOORS` arrangement in `./node.ts` read
 * one way round: that fence keeps `outlines_prop` off the record's own words,
 * this one keeps the dial's vocabulary the whole set of them.
 */
const NOT_PROJECTABLE: Record<
  Exclude<keyof RegularNode | keyof MirrorNode, Projectable>,
  string
> = {
  id: "rides every row already",
  ord: "a fractional index is a sorting detail, not a fact a read reports",
  blocks: "`after` answers the same edge said from the waiting node",
  mirror: "a placement carries its target's id, not a life of its own",
}

/** THE one membership answer — the {@link PROJECTABLE} list read as a
 *  narrowing, so a caller learns a string is nameable and the compiler
 *  learns it too in the same breath, and neither `as` nor a second list
 *  ever speaks for it. */
export const isProjectable = (name: string): name is Projectable =>
  (PROJECTABLE as ReadonlyArray<string>).includes(name)

/**
 * The VOCABULARY AS ONE SENTENCE — the backticked enumeration with the one
 * phrasing for the property half, composed exactly here and read everywhere
 * the vocabulary is TOLD: the refusal of a name outside it, the {@link
 * FieldsRequest} parameter's own description, and the two MCP descriptions
 * that teach it. The `"title", …, "cancelled"` spelling of the same list in
 * four voices — refusal, schema prose, two tool descriptions — is the drift
 * the second review of `read-rows-shaped` caught mid-PR, and this is the
 * spelling those four now read; the enumeration is {@link PROJECTABLE}'s own
 * order, so a name added to the list joins every sentence about it.
 */
export const LEGAL_FIELDS =
  PROJECTABLE.map((name) => `\`${name}\``).join(", ") +
  ", and one property spelled as `custom.<key>`"

/**
 * The row itself: `id`, and NOTHING ELSE guaranteed — the rest is what was
 * named, or nothing.
 *
 * `Found`'s rim with every required field made optional, which is exactly the
 * claim: a caller that names three fields is handed id + the three, and a
 * caller that names none is handed the ids. The record's own fields are spread
 * or referenced rather than re-spelled, for {@link Detail}'s reason: what
 * these carry is the file's value handed back verbatim, so a second spelling
 * here would be free to stop meaning what the file means.
 *
 * NOT a narrowing of {@link Found} by Pick — the full row's `file`, `line`
 * and `path` have no business on a row poised to drop them, and a Pick would
 * have to throw those away key by key.
 */
export const Projected = Schema.Struct({
  id: Schema.String,
  title: Schema.optionalKey(RegularNode.fields.title),
  status: Schema.optionalKey(Status),
  /** How long the work TOOK, in WHOLE SECONDS — derived at read time and
   *  never stored, exactly as {@link Detail} carries it under the same name
   *  and from the same `tookOf`: the two row shapes cannot disagree, in the
   *  number nor in when there is one. Absent when there is no span to tell
   *  — which cases those are is the derivation's to enumerate ({@link
   *  Detail}'s `took` does), spelled there rather than kept in step here. */
  took: Schema.optionalKey(Schema.Int),
  ...STAMPED,
  /** When the CURRENT round of work started — the record's own instant,
   *  verbatim, re-stamped by every `outlines_doing`, exactly as {@link Detail}
   *  carries it: the span a `doing` row's live tick runs from, with the
   *  rounds before it banked in `worked`. */
  started: RegularNode.fields.started,
  /** The work already BANKED, in whole seconds — the record's own `worked`,
   *  verbatim, the way {@link Detail} carries it: without it beside
   *  `started`, a multi-round row's stamp spans one round while the work
   *  spans several, and nothing in the row would say so. */
  worked: RegularNode.fields.worked,
  date: RegularNode.fields.date,
  repeat: RegularNode.fields.repeat,
  desc: RegularNode.fields.desc,
  created: RegularNode.fields.created,
  changed: RegularNode.fields.changed,
  parent: RegularNode.fields.parent,
  see: RegularNode.fields.see,
  after: RegularNode.fields.after,
  custom: RegularNode.fields.custom,
})
export type Projected = typeof Projected.Type

/**
 * The `fields` request field itself, in the one description both verbs
 * advertise — the vocabulary above, said as the row says it, with the two
 * rules about it that are not a field: `id` rides regardless, and absent the
 * list is today's full row.
 */
const FieldsRequest = Schema.optionalKey(
  Schema.Array(Schema.String).annotate({
    description:
      "Name what each row carries: " +
      LEGAL_FIELDS +
      ". The two settles carry their instants; `started` is when the " +
      "CURRENT round opened (re-stamped on every start), `worked` is the " +
      "rounds banked before it, and `took` is how long the work took — " +
      "whole seconds, derived at read time by the format's `tookOf`, " +
      "absent when there is no span to tell. The id rides regardless, and " +
      "an unknown name is refused with this same list. Absent: the full " +
      "row this read answers today.",
  }),
)

// ── one node ───────────────────────────────────────────────────────────

/**
 * Asking for one node: an id, and — with `fields` — the shape of its
 * children.
 *
 * THE CHILD ROWS are what `fields` shapes, not the node: a `outlines_read` is "one
 * node in full" (see {@link Detail}), and the lever on a full read's cost was
 * never its own row, it is the list. The child rows with no `fields` given
 * are the full situated rows of today; with one they are id + what was named
 * — which is how a timings walk answers how long each step TOOK
 * (`fields: ["title", "status", "took"]`) without carrying the situating
 * or the prose.
 */
export const NodeRequest = Schema.Struct({
  id: Schema.String.annotate({ description: "The node's `id`." }),
  fields: FieldsRequest,
})
export type NodeRequest = typeof NodeRequest.Type

/**
 * One PLACEMENT of a node: a mirror record that shows it, and where that line
 * sits.
 *
 * Not a {@link Found} — a placement has no title, no mark and no ancestry of
 * its own; it draws the node's. What it does have is an id, and that id is the
 * only thing `outlines_unmirror` takes, which is why a node's own read is where the
 * placements of it are answered. A search never returns one: a mirror is a
 * second location of a node, and a hit for it would be the same node twice,
 * once at a place no write lands.
 */
export const Placement = Schema.Struct({
  id: Schema.String,
  /** Where the MIRROR RECORD sits — the line `outlines_unmirror` takes away, never
   *  the line the node it shows lives on. The narrowing is this declaration's;
   *  the pair is {@link Site}'s. */
  ...Site.fields,
  /** The node it is placed under. Absent at the top level of its file. */
  parent: Schema.optionalKey(Schema.String),
})
export type Placement = typeof Placement.Type

/**
 * A placement read from the OTHER end: one row of a curated list, and the node
 * standing at it.
 *
 * {@link Placement} answers "where else is this node drawn"; this answers "what
 * is on this list" — the two halves of the same fact, from whichever end the
 * caller happens to be holding. A Now section is a node whose children are
 * placements, so without this half an agent can retire an entry it already
 * knows about and can never ask what is on the list at all.
 *
 * `shows` is the node itself, situated the way every other full answer here
 * situates one — id, title, mark, `file:line`, ancestry — because that is
 * what the list is FOR: the reader wants the items, and the placement id is
 * what lets it take one off. This is `outlines_read`'s `placed`, and the walk's
 * when no `fields` were named. The projected walk's pair is
 * {@link ProjectedPlaced}: same entry, `shows` shaped like the row, so a
 * caller of this declaration is never told `title` may be absent.
 */
export const Placed = Schema.Struct({
  ...Placement.fields,
  shows: Found,
})
export type Placed = typeof Placed.Type

/**
 * {@link Placed} when the walk named `fields` — the same entry, `shows` the
 * same projection as the row. The split is {@link Subtree} /
 * {@link ProjectedSubtree}'s: one declaration that unioned the two arms
 * would tell `outlines_read` that `shows.title` may be absent, which it never
 * is.
 */
export const ProjectedPlaced = Schema.Struct({
  ...Placement.fields,
  shows: Projected,
})
export type ProjectedPlaced = typeof ProjectedPlaced.Type

// `Reference` — the one wire shape for who refers to what — lives in
// ./references/referring.ts, the module that answers the question; this one's ANSWER
// field reads it. One name, one shape, on every door that asks.

/**
 * What one node's page would say, plus the record itself.
 *
 * The stamps are `./node.ts`'s {@link STAMPED} — the record's own three mark
 * fields, spread here as they are spread into the record — because `status` on
 * {@link Found} says WHICH mark and only these say when, and what they carry is
 * the file's value handed back verbatim. Same for `date` and `desc`. One
 * declaration each, in the module that says what a record holds.
 */
export const Detail = Schema.Struct({
  deadLinks: Schema.optionalKey(Schema.Array(DeadLink)),
  ...Found.fields,
  ...STAMPED,
  /** When the CURRENT round of work started — the record's own `started`,
   *  verbatim, re-stamped by every `outlines_doing`. It is what a `doing` row's
   *  live tick runs from: the instant crosses the wire once, and the clock
   *  the chip ticks against is the reader's. */
  started: RegularNode.fields.started,
  /** The work already BANKED, in whole seconds — the record's own `worked`,
   *  verbatim: every round banked where its `doing` came off — at its
   *  settle, or at the peel that queued or un-started it — so the running
   *  readout is this plus the tick off `started` above, and the settled
   *  one is this alone. Absent when no round has closed — nothing invents
   *  a past. */
  worked: RegularNode.fields.worked,
  date: RegularNode.fields.date,
  /** The repeat rule, as the record spells it — the node's own text, handed
   *  back for the writer that is about to change it. Present only on the
   *  occurrence that is NEXT, which is where the rule lives (./repeat.ts). */
  repeat: RegularNode.fields.repeat,
  desc: RegularNode.fields.desc,
  // `custom` arrives with {@link Found}'s fields above, where it moved when
  // hits were given it: one declaration, so a read of a node and a hit for the
  // same node cannot answer different maps.
  /** The two STAMPS, when the node has them: when it was captured, and when it
   *  was last written. Both absent on a node written before olai stamped
   *  anything — nothing invents a past it did not see. */
  created: RegularNode.fields.created,
  changed: RegularNode.fields.changed,
  /** The `#topic` and `@person` tags in the title, AS WRITTEN, sigil and all —
   *  a list that dropped the character that started them could not tell a
   *  reader which of the two namespaces this node carries. */
  tags: Schema.Array(Schema.String),
  /** How many of its child tasks are done, when any of them is a task. An
   *  ANNOTATION: it decides nothing, and in particular the node's own status is
   *  `status` above whatever this says. */
  progress: Schema.optionalKey(Progress),
  /** How long the work TOOK, in WHOLE SECONDS — the banked `worked` when
   *  the record carries it (rounds summed, pauses never counted), else
   *  `done` or `cancelled` minus `started`, derived at read time and never
   *  stored (`@olai/format`'s `tookOf`). An annotation exactly as
   *  `progress` is. Absent when there is no span to tell: no bank and no
   *  `started` (a todo→done jump has neither, and `created` is never the
   *  fallback — that measures the node's age, not the work), no settling
   *  mark yet (a running node's live figure is the tick's own sum of
   *  `worked` and now-minus-`started`, not a stored duration), or a
   *  settling mark holding the instants-less `true` of work finished
   *  before olai stamped anything. */
  took: Schema.optionalKey(Schema.Int),
  /**
   * The node's own children, in sibling order — {@link Found} rows of today,
   * or {@link Projected} ones when the request named `fields`.
   *
   * A UNION and not two request arms, for {@link SubtreeAnswer}'s reason made
   * per-row: it is the WALK that is asked to shape rows, not the answer that
   * changes shape wholesale — every caller holding a row narrows it by which
   * fields it carries, and a full row answers the first arm exactly as it
   * always did.
   *
   * FOUND FIRST, and the order is load-bearing rather than a habit: the
   * floor's encoder matches the first arm that succeeds, and a projected row
   * (optional everything) sits inside the full arm's shape — the day those
   * two trade places, every walk answer becomes the lean kind.
   */
  children: Schema.Array(Schema.Union([Found, Projected])),
  /** Everywhere else this node is drawn — the mirrors that show it, chains
   *  included. Absent when nothing does, which is nearly every node.
   *
   *  It is here because a placement is otherwise UNFINDABLE: mirrors are left
   *  out of search and out of every child list on purpose, so without this the
   *  only id `outlines_unmirror` could ever be given is one the same session had
   *  just created. Asked of the node rather than answered as a node, which is
   *  the same shape every refusal about mirrors takes — a mirror is not a node,
   *  so you ask the node where it is placed. */
  mirrors: Schema.optionalKey(Schema.Array(Placement)),
  /** The placements sitting UNDER this node, in sibling order, each with the
   *  node it shows — what a curated list holds. Absent when none do.
   *
   *  `children` above is the node's own children and never a mirror, because
   *  that list is about what hangs off it; this one is about what it POINTS at,
   *  and the two are different questions with different answers. A Now section
   *  is exactly a node of the second kind: without this, "what is on Now?" is a
   *  question the ops layer could not answer at all, and the ledger it was built
   *  for is read by hand again (the 2026-08-11 review). */
  placed: Schema.optionalKey(Schema.Array(Placed)),
  /** What REFERS to this node — every record whose `see` lands on it, every
   *  record or body whose title, note or prose writes its `@id`, every link
   *  onto the node or one of its placements — each with the ways it does, in
   *  {@link Way} order. Absent when nothing does, which is most nodes.
   *
   *  It is here for {@link Detail.mirrors}' reason read one relation over: a
   *  reference points ONE way on disk, so without this the only way to find
   *  what talks about a node is to read the whole directory — and the browser
   *  draws exactly this list under a zoomed node, which would make it a fact a
   *  person could see and an agent could not. */
  referencedBy: Schema.optionalKey(Schema.Array(Reference)),
  /**
   * What is standing in this node's WAY right now — the derived blockedness,
   * each blocker situated the way every other list here situates a node.
   * Absent when nothing is, which is nearly every node.
   *
   * NOT `after` read back. That field above is the record's own, verbatim:
   * every target the line names, whether or not any of them is still work. This
   * is which of them are — and it is a different SET at both ends. An edge
   * spelled `blocks` on the OTHER record resolves into the same graph, so a
   * node carrying no `after` at all can be waiting; and a target that is
   * `done`, a target with no mark, and anything put away in an
   * `_olai/Trash.olai` stand in nobody's way, so an `after` of three can show
   * nothing here. Two fields because they answer two questions — "what does
   * this record declare" is what `outlines_after` edits, "can this start" is what a
   * reader is deciding on.
   *
   * ONE derivation, `./derive.ts`'s `blockersOf`, which is also what the app
   * dims a row with and what `is:blocked` selects on. Nothing about it is
   * spelled again here: what this declaration adds is the SHAPE the answer
   * travels in, which is {@link Found} for {@link Reference}'s reason — a
   * reader told only the ids of what it is waiting on is a reader making one
   * more read per blocker to learn whether any of them has moved.
   * A `Found` and not a narrower shape, and that choice is worth its sentence
   * because two things pull the other way. Every entry here does carry a
   * `status`, and it is `todo` or `doing` — what is in the way is unfinished
   * WORK, which `InTheWay` says in its own type (`Exclude<Status, "done">`) —
   * so `Found`'s OPTIONAL status is one notch wider than what this list can
   * hold; and each blocker arrives with its `see`, its `after` and its whole
   * `custom` map, none of which the "can this start" question has a use for.
   * Both are paid deliberately. A struct that narrowed the mark would be the
   * unfinished predicate spelled a SECOND time, in a module that argues none of
   * it — the one duplication blockedness is most written against — and a struct
   * that dropped the record's fields would be a second situated vocabulary for
   * a list that is one or two entries long. Consistency with every other list
   * on this shape costs less than either.
   *
   * A HIT does not carry this, and that is not the `custom` oversight read
   * again: `custom` is the RECORD'S, so answering it only here made a query
   * plus a read per row out of one query. This is DERIVED, like `progress`
   * above it — and derived rollups wait for the node read, because a
   * {@link Found} holding an array of `Found` is a recursive shape that would
   * nest a blocker's blockers into every child list and every subtree row. What
   * a hit answers instead is the question rather than the list: `is:blocked`
   * selects on this same index, and the situated names are this read.
   */
  blockedBy: Schema.optionalKey(Schema.Array(Found)),
})
export type Detail = typeof Detail.Type

/**
 * The stamps alone, for a reading that produces them before it has an answer to
 * put them on.
 *
 * DERIVED from {@link Detail} rather than declared beside it, which is the
 * whole of why it exists: `@olai/ops`' `stampsOf` spelled
 * `Partial<Record<Status, string | true>>` for itself, and that is this shape
 * written a second time — same fields, same rule, nothing holding the two
 * together but whoever remembers to change both. A `Pick` cannot disagree with
 * what it picks from.
 */
export type Stamps = Pick<Detail, Status>

// ── a node and everything under it ─────────────────────────────────────

/** How deep an unasked-for walk goes. Here rather than beside the walk for the
 *  reason {@link DEFAULT_SEARCH_LIMIT} is beside its request: it is part of
 *  what an absent `depth` MEANS, and the sentence below quotes it — a number
 *  changed in one place would otherwise leave every agent's JSON Schema
 *  advertising the old one. */
export const DEFAULT_SUBTREE_DEPTH = 3

/**
 * Asking for a node and what hangs off it — or for a whole OUTLINE and
 * everything in it.
 *
 * TWO WAYS IN, AND EXACTLY ONE PER CALL. A node is named by `id` and a file by
 * `file`, and the second is what makes an outline of N top-level roots one call
 * rather than N: `outlines_index` already says which files there are and what
 * each one's roots are CALLED, and until this there was no read that could
 * descend into more than one of them at a time.
 *
 * BOTH ARE OPTIONAL HERE AND THE PAIR IS CHECKED BY THE READER, which is a
 * limit of this seam rather than an oversight. A union of two structs is the
 * type-level spelling of "exactly one", and it is not available here: the tool
 * table takes a schema apart by its `.fields` (`@olai/ops`' `Arguments`, and
 * `@olai/server`'s `argsOf`), and the JSON Schema an MCP host reads is an
 * object with properties rather than an `anyOf` it may or may not honour — the
 * same constraint that unrolls `outlines_add`'s capture. What a `check` on the
 * struct COULD do is reject the pair at the decode, and that is declined rather
 * than unavailable: it answers with a complaint about a shape, where what a
 * caller who named both needs is which of the two reads it meant. So the shape
 * advertises both, the prose says the rule, and the reader refuses either
 * mistake in its own words: naming neither, or naming both.
 *
 * `depth` means one thing on both arms — how far to descend, from the node, or
 * from EACH of the file's roots.
 */
export const SubtreeRequest = Schema.Struct({
  id: Schema.optionalKey(
    Schema.String.annotate({
      description:
        "The node to read from. Give this or `file` — never both, never neither.",
    }),
  ),
  file: Schema.optionalKey(
    Schema.String.annotate({
      description:
        "An outline (`.olai`) under the served directory, exactly as `outlines_index` lists it. Reads the WHOLE file: every top-level node in it, each walked to `depth`. Give this or `id` — never both, never neither.",
    }),
  ),
  depth: Schema.optionalKey(
    Schema.Number.annotate({
      description:
        `How many levels of children to include — from the node, or from each of a file's roots. Default ${DEFAULT_SUBTREE_DEPTH}.`,
    }),
  ),
  /**
   * THE NOTES, ON THE WALK — the same flag `search_nodes` already has, and the
   * other way round on the default.
   *
   * ON BY DEFAULT, because a targeted read usually wants the note: you named a
   * node or a file, and the prose under it is why you asked. Search is the
   * other shape, so that one is off until asked ({@link SearchRequest.withDesc}).
   *
   * TURN IT OFF for a table of contents. Depth bounds how many LEVELS come
   * back, not how much PROSE each row carries, and notes dominate the cost: an
   * outline of roots with forensics under them is tens of thousands of
   * characters for the ids a structural question actually needed. `false`
   * answers ids, titles, marks, props, structure only; per-node `truncated`
   * is unchanged.
   *
   * WHOLE OR ABSENT, never cut — {@link SearchRequest.withDesc}'s own rule,
   * one field over: a shortened note is a note an edit gets written against.
   */
  withDesc: Schema.optionalKey(
    Schema.Boolean.annotate({
      description:
        "Carry each row's `desc` — its note, whole. ON by default: a targeted read usually wants the note. `false` is the lean read for a table of contents — ids, titles, marks, props, structure only. Depth bounds levels, not notes; notes dominate the cost of a walk. Per-node `truncated` is unchanged. It is the DEFAULT projection's note dial: with `fields` given the rows are exactly what was named and there is nothing left for it to turn — naming both is refused.",
    }),
  ),
  /**
   * The same `fields` as a node read's, but here every row is the read:
   * there is no "one node in full" beside a walk, so the root is shaped like
   * any other row. `children`, `truncated` and `placed` ride as the walk's
   * own keys, not fields — a projection cannot drop the naming. The ROWS
   * inside `children`, and `shows` inside `placed`, still obey the dial;
   * `truncated` is a flag and has no payload to shape.
   */
  fields: FieldsRequest,
})
export type SubtreeRequest = typeof SubtreeRequest.Type

/**
 * A node and everything under it, nested — the shape a reader draws.
 *
 * The interface is written by hand and the schema suspends into it, which is
 * the documented way to spell a genuinely recursive Effect schema. It costs
 * nothing here and would have cost something one file over: a recursive schema
 * compiles to a `$ref`, and the MCP projection inlines local refs and strips
 * the pool — which is why `outlines_add`'s capture is UNROLLED to a fixed depth
 * (`@olai/ops`' `NESTING`). That constraint is about a schema an agent READS as
 * JSON Schema. This one is an answer, advertised to nobody, so the recursion
 * can be honest.
 */
export interface Subtree extends Found {
  readonly deadLinks?: ReadonlyArray<DeadLink>
  readonly date?: string | undefined
  readonly desc?: string | undefined
  readonly children: ReadonlyArray<Subtree>
  /** The placements UNDER this node, named and never walked — {@link
   *  Detail.placed}'s very shape and very rule, carried onto every row so a
   *  node whose children are all mirrors answers with what is on it rather
   *  than with an empty `children`. Absent when none sit here, which is
   *  nearly every row. */
  readonly placed?: ReadonlyArray<Placed>
  /** True when the walk stopped at the depth it was given and this node has
   *  children it did not descend into. Said out loud, because a subtree that
   *  quietly ended would read as a leaf. */
  readonly truncated?: true
}

export const Subtree = Schema.Struct({
  deadLinks: Schema.optionalKey(Schema.Array(DeadLink)),
  ...Found.fields,
  date: RegularNode.fields.date,
  desc: RegularNode.fields.desc,
  children: Schema.Array(Schema.suspend((): Schema.Codec<Subtree> => Subtree)),
  placed: Schema.optionalKey(Schema.Array(Placed)),
  truncated: Schema.optionalKey(Schema.Literal(true)),
})

/**
 * The walk's rows when the request named `fields` — {@link Projected}, with
 * the walk's own keys carried, and `shows` shaped like the row.
 *
 * The interface-and-suspend spelling is {@link Subtree}'s, for its reason:
 * this is an answer, advertised to nobody, so the recursion is honest.
 */
export interface ProjectedSubtree extends Projected {
  readonly deadLinks?: ReadonlyArray<DeadLink>
  readonly children: ReadonlyArray<ProjectedSubtree>
  /** The placements under this node — the KEY is structure, so the dial
   *  cannot drop the naming; `shows` is the same projection this row is. */
  readonly placed?: ReadonlyArray<ProjectedPlaced>
  /** True when the walk stopped at the depth it was given and this node has
   *  children it did not descend into — the full walk's own flag, carried
   *  unchanged: it is shape, not a record field, so `fields` has nothing to
   *  say about it. */
  readonly truncated?: true
}

export const ProjectedSubtree = Schema.Struct({
  deadLinks: Schema.optionalKey(Schema.Array(DeadLink)),
  ...Projected.fields,
  children: Schema.Array(
    Schema.suspend((): Schema.Codec<ProjectedSubtree> => ProjectedSubtree),
  ),
  placed: Schema.optionalKey(Schema.Array(ProjectedPlaced)),
  truncated: Schema.optionalKey(Schema.Literal(true)),
})

/**
 * A whole OUTLINE, walked the caller's way — {@link OutlineRoots}' second
 * arm, with each row {@link Projected}: one request `fields` shapes every
 * root's walk the same, so the roots are not a per-row union the way a node
 * read's `children` is.
 */
export const ProjectedRoots = Schema.Struct({
  file: Schema.String,
  roots: Schema.Array(ProjectedSubtree),
  /** Top-level placements of the file, named and never rooted — the same
   *  list a node-walk hangs on the row, here on the answer, because a file
   *  is not a node. `shows` is shaped with the roots. */
  placed: Schema.optionalKey(Schema.Array(ProjectedPlaced)),
})
export type ProjectedRoots = typeof ProjectedRoots.Type

// ── an id that is not there ────────────────────────────────────────────

/**
 * What the two per-node reads answer when the set does not hold that id.
 *
 * A VALUE and not a refusal, and the difference is deliberate: asking about a
 * node that is gone is a fair question with a true answer, so it comes back as
 * data an agent can branch on rather than as an error it has to parse. The id
 * is echoed because the answer is otherwise indistinguishable from an empty
 * one — "which id did you not find" is the whole of what there is to say.
 *
 * Not on the package's surface, like {@link Unreadable}: a consumer holding a
 * {@link NodeAnswer} narrows it with `"missing" in`, which needs no name. It
 * is exported the day something wants to say the arm out loud.
 */
const Missing = Schema.Struct({ missing: Schema.String })

/** What `outlines_read` says: the node, or the id it does not hold. */
export const NodeAnswer = Schema.Union([Detail, Missing])
export type NodeAnswer = typeof NodeAnswer.Type

/**
 * A WHOLE OUTLINE, walked — what `outlines_subtree` answers a `file` with.
 *
 * ROOTS AND NOT ONE TREE, because a file is not a node. An outline has as many
 * top-level nodes as somebody wrote, and a synthetic parent standing for the
 * file would be a record no id names, no op can edit and no page draws. So the
 * answer is the LIST, in the sibling order a reader sees them in, each root
 * walked exactly as an `id` walk walks the node it was handed — `truncated` and
 * all, per root, since one root can bottom out at a leaf while its neighbour is
 * cut at the depth.
 *
 * SIBLING ORDER, which is NOT `OutlineSummary`'s order and the difference is
 * worth knowing rather than hiding. A listing names a file's roots in the order
 * the FILE writes them, deliberately (`@olai/ops`' `outlines`, and the case
 * that pins it); this is the tree's own `ord`, which is what a page draws and
 * what every `children` list below is in. One is about the file and one is
 * about the tree, and they part company on a root that was reordered without
 * its line moving.
 *
 * A MIRROR AT THE TOP LEVEL IS NOT A ROOT, which is the walk's own rule read
 * one level up: `outlines_subtree` does not walk placements, and {@link
 * OutlineSummary}'s `roots` does not name one either. Placements UNDER a
 * node are named on its row ({@link Subtree.placed}); placements at the top
 * of a file are named here, on the answer, because a file is not a node and
 * `{file, roots}` is the row that can carry them. Still not a root — still
 * not walked. A file whose top level is all mirrors answers `roots: []`
 * with `placed` saying what is on it, which is the same silence-vs-naming
 * the node walk already makes.
 *
 * The `file` rides back for {@link DocumentBody}'s reason: an agent holding
 * several reads in flight needs each answer to say which file it is about, and
 * the caller's own argument is the only spelling that can.
 */
export const OutlineRoots = Schema.Struct({
  file: Schema.String,
  roots: Schema.Array(Subtree),
  /** Top-level placements of the file — named here because a file is not a
   *  node. Absent when the file holds none at its top level. */
  placed: Schema.optionalKey(Schema.Array(Placed)),
})
export type OutlineRoots = typeof OutlineRoots.Type

/** What `outlines_subtree` says: the node, the whole outline, or the id the set
 *  does not hold — each of the first two full or projected. A `file` that is
 *  not one is REFUSED rather than answered — a path is not an id, and the
 *  useful answer to a typo is the near miss, which is the split
 *  {@link DocumentBody} argues one read over.
 *
 *  THE FULL ARMS FIRST, for the same reason {@link Detail.children} puts
 *  `Found` ahead of `Projected`: a projected row is a subset of the full
 *  arm's shape, and the encoder takes the first arm that fits — the order
 *  IS the reading, and it is not decoration. */
export const SubtreeAnswer = Schema.Union([
  Subtree,
  OutlineRoots,
  ProjectedSubtree,
  ProjectedRoots,
  Missing,
])
export type SubtreeAnswer = typeof SubtreeAnswer.Type

// ── which ids the set declares ─────────────────────────────────────────

/**
 * WHICH OF THESE IDS THE SET DECLARES — a batch of {@link NodeRequest}, asked
 * about a handful of strings somebody has in front of them rather than about
 * one node they mean to read.
 *
 * The caller is the chat transcript (`@olai/web`'s `chat/refs.ts`): an agent
 * spells every id in BACKTICKS, so a message arrives holding a dozen code
 * spans of which some name nodes and the rest are flags, file names and words,
 * and the whole of what the panel needs is which is which. That used to be a
 * lookup in the browser's own copy of the set, which is the copy
 * `https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/vault-in-browser.md` is taking away.
 *
 * A BATCH, and that is the whole reason this is not the read next door: one
 * message is one question. A `outlines_read` per span would be a dozen round trips
 * to draw one paragraph, each carrying a node in full where the answer needed
 * is a yes with an id on it.
 *
 * IT IS NOT A SEARCH, either, and the distinction is what keeps it small: a
 * search reads a grammar over the words of a query and ranks what it finds,
 * where this asks about ids EXACTLY — the same lookup an edge target and a
 * `see` link already are ({@link nodeNamed}), spelled for many at once.
 */
export const NamedRequest = Schema.Struct({
  /** The ids to ask about, exactly as they are written. Nothing is trimmed or
   *  folded here: what an id looks like is the caller's fact (a code span's
   *  text is what somebody typed between two backticks), and a lookup that
   *  normalised on the way in would answer about an id the caller never asked
   *  about. */
  ids: Schema.Array(Schema.String),
})
export type NamedRequest = typeof NamedRequest.Type

/**
 * One id the set declares, and the NODE it names.
 *
 * The two are not always the same string, which is the reason this answers with
 * a pair rather than with a list of the ids that exist: an id may address a
 * MIRROR, and the node standing at that placement is what a reader can be shown
 * ({@link nodeNamed} follows the chain). A caller handed back only its own
 * spelling would point at a placement no row in the tree carries.
 *
 * Not on the package's surface, for {@link Missing}'s reason and by its
 * precedent: a consumer holds a {@link NamedAnswer} and reads its rows, which
 * needs no name. It is exported the day something wants to say the row out
 * loud.
 */
const NamedNode = Schema.Struct({
  /** The id as asked — the caller's own spelling, echoed so an answer can be
   *  looked up by the thing that was asked about. */
  asked: Schema.String,
  /** The node that id names: the record at the end of whatever mirror chain it
   *  addresses. */
  id: Schema.String,
  /**
   * ...and what that node is CALLED, right now.
   *
   * The transcript's marking does not read it — a code span is drawn as the
   * words the agent wrote — and it is here for the OTHER caller of this lookup:
   * the chat composer's strip of armed nodes, which draws a chip per node the
   * message is about and has nothing but the id to draw one from
   * (`@olai/web`'s `chat/Composer.tsx`). It was a lookup in the browser's own
   * copy of every record until PR 10 of
   * `https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/vault-in-browser.md`.
   *
   * ONE FIELD rather than a second member, because it is one more fact about
   * the node this row already names: a lookup that answered "which ids are
   * real" and a lookup that answered "and what is each called" would be two
   * calls over one `nodeNamed`.
   */
  title: Schema.String,
})

/**
 * The ones the set declares, and NOTHING about the rest.
 *
 * ABSENCE IS THE ANSWER for an id nothing declares, and for a placement whose
 * chain is dead — there is nothing to point at either way, which is exactly
 * what {@link nodeNamed} says by answering `undefined`. A per-id arm saying so
 * would be a list the length of every backtick an agent ever wrote, mostly
 * carrying the word "no".
 *
 * A LIST OF PAIRS rather than an object keyed by the asked id: a key of an
 * object is a name in a namespace that already has `constructor` and
 * `toString` in it, and a lookup built on one would answer about ids the set
 * never declared. The caller builds the map it wants, and can build a `Map`.
 *
 * At most one entry per id asked about, whatever the request repeated: this is
 * a lookup, and a lookup has one answer per key.
 */
export const NamedAnswer = Schema.Struct({
  named: Schema.Array(NamedNode),
})
export type NamedAnswer = typeof NamedAnswer.Type

/**
 * WHERE THESE IDS NOW LIVE, and WHICH OF THESE FILES the set has anything from
 * — one question, asked by a reader holding a memory of things it saw earlier.
 *
 * The caller is the browser's fold memory (`@olai/web`'s `fold/memory.ts`),
 * which remembers collapsed node ids grouped by the file each node is DEFINED
 * in, and has to keep that memory honest as the directory moves under it: a
 * node that was archived is the same node in another file and keeps its fold,
 * a node somebody deleted should stop being remembered, and a file that has
 * stopped parsing says nothing at all about its nodes. It answered all three
 * out of the whole id→file map of its own copy of the set, which is the copy
 * `https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/vault-in-browser.md` is taking away.
 *
 * TWO LISTS, ANSWERED INDEPENDENTLY, and that is the shape rather than an
 * accident: nothing here pairs an id with a file. Which of them was filed under
 * which is the caller's own bookkeeping, and a request that carried the pairing
 * would be asking this layer to hold an opinion about a browser's storage. What
 * is asked here is two facts about the SET — where a record with this id is,
 * and whether the set has this file LOADED at all.
 *
 * THEY TRAVEL TOGETHER BECAUSE THEY ARE READ TOGETHER, and that is the reason
 * rather than the other one that suggests itself: the second half is not a
 * secret — which files a directory serves, and which of them would not parse,
 * are already on the wire as a key set and an error list. It rides here because
 * an id's absence means "deleted" ONLY beside the fact that its file was read,
 * and asking the two separately would leave a window in which the halves are
 * about two different revisions.
 *
 * NOT {@link NamedRequest}, one door over, and the difference is exact:
 * {@link nodeNamed} FOLLOWS a mirror chain, because a backtick in a paragraph
 * means the node a reader would be shown. A fold is of a RECORD — including
 * the record of a mirror whose chain has died, which shows nothing and folds by
 * its own id — so this is the plain lookup in `Derived.byId` and no chain is
 * walked. Asked through `named`, a fold on a dangling placement would read as a
 * node that is gone while its record is sitting in the file.
 */
export const HomesRequest = Schema.Struct({
  /** The ids to place, exactly as the caller has them. */
  ids: Schema.Array(Schema.String),
  /** The files to ask about — for the caller above, the ones its memory is
   *  grouped by. Independent of {@link ids}: see the header. */
  files: Schema.Array(Schema.String),
})
export type HomesRequest = typeof HomesRequest.Type

/** One id, and the file the record carrying it is written in. */
const Home = Schema.Struct({
  id: Schema.String,
  /** Root-relative, `/`-spelled — every `file` in this vocabulary. */
  file: Schema.String,
})

/**
 * Where the set has them, and which of the asked files it has anything from.
 *
 * ABSENCE IS THE ANSWER for an id no record carries, exactly as it is for
 * {@link NamedAnswer}: a per-id arm saying "no" would be a list as long as
 * whatever the caller happened to remember, mostly carrying the word "no". What
 * absence MEANS is the caller's to decide, and it needs {@link loaded} to
 * decide it.
 *
 * A LIST OF PAIRS rather than an object keyed by id, for {@link NamedAnswer}'s
 * reason word for word: a key of an object is a name in a namespace that
 * already holds `constructor`, and a lookup built on one would answer about ids
 * the set never declared.
 *
 * At most one entry per id asked about, whatever the request repeated.
 */
export const HomesAnswer = Schema.Struct({
  /** The asked ids the set declares a record for, each with its file. */
  homes: Schema.Array(Home),
  /**
   * The asked files this directory SERVES AND HAS READ — served, and not among
   * the ones that would not parse.
   *
   * The other half of the decision, and the half that cannot be inferred from
   * {@link homes}: a file whose every remembered id has gone away is
   * indistinguishable, from the ids alone, from a file that stopped parsing —
   * and reading the second as the first is how a reader loses every fold in an
   * outline that has a typo in it for a minute.
   *
   * READ, and not "declares a record", which is the near miss worth naming: an
   * outline that is served, parses, and has had its last node deleted declares
   * nothing, and answering it as unreadable would keep a fold for every node
   * that was in it — for good, since nothing about that file would ever change
   * the answer again. What is being asked is whether the set KNOWS about the
   * file, which is what makes its silence about an id mean something.
   */
  loaded: Schema.Array(Schema.String),
})
export type HomesAnswer = typeof HomesAnswer.Type
