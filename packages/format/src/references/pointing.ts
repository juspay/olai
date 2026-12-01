/**
 * WHICH DOCUMENTS POINT WHERE — every source's forward references, filed
 * backwards and kept that way. THE ONE TABLE: a record's fields and a
 * document's links are one answer to "who points at this", in four parts.
 *
 * A note link, a `see`, an `after`, a placement, a link in a body and a tag
 * written in prose all point ONE WAY on disk. "What is talking about this
 * node?" and "what is talking about this document?" are that reading run
 * backwards, and until this module they were WALKS: {@link ./referring.ts}'s
 * two readers tested every link of every face in the directory, per revision,
 * per tab sitting on any page with a body. The roadmap node is
 * `perf-doc-backlinks-index`.
 *
 * ## The four parts, and why they are four
 *
 * BY WHAT IS POINTED AT ({@link ./written.ts}'s `PARTS`), each part keyed in
 * the plainest spelling of that thing:
 *
 *   - `rows` — a row's own id (`herbs`): the fields `mirror`, `after`,
 *     `blocks` and `see`, every link that lands on a row, and every declared
 *     `ref` or `node` property value that names one;
 *   - `files` — a path (`brief.md`), or a path and an element
 *     (`brief.md#scope`, `house.olai#kitchen`), written by {@link printAddress},
 *     and the file a declared `doc` property value resolves to;
 *   - `names` — a wikilink's folded key, which the reading resolves against
 *     the revision's own membership when it reads;
 *   - `tags` — a tag AS WRITTEN, both sigils (`#herbs`, `@herbs`).
 *
 * FOUR MAPS AND NOT ONE OF STRINGS, because a row PRINTS as `#herbs`
 * ({@link printAddress}) and a topic is WRITTEN `#herbs`: in one map those are
 * one key holding two unrelated things, and no spelling rule can tell them
 * apart — the words are the same words. The parts do it instead, so the
 * question decides the map before a key is ever looked up and no reader has to
 * know what the other three hold.
 *
 * WITHIN A PART THE KEY IS INJECTIVE, which is what lets `files` hold the
 * three path-rooted arms of the grammar together: a path prints its segments
 * percent-encoded, so a file literally called `#notes.md` prints `%23notes.md`,
 * and a heading's `#` is the only unescaped one in `README.md#install`,
 * because the slug beside it is encoded too.
 *
 * A LINK ONTO A HEADING IS FILED TWICE, and that is this table's whole shape
 * decision. `[the scope](brief.md#scope)` is a reference to the heading AND a
 * reference to `brief.md` — the reader who opens that file is who wants to know
 * ({@link ./referring.ts} rules it, and the reverse does not hold: asking about
 * the heading is asking about the heading). A reader that had to collect the
 * document's answer out of its headings' keys would have to know every heading
 * anybody had ever written, so the FOLD pays it instead: one extra key per
 * heading link, written once where the link is read, and the question a page
 * asks is one lookup.
 *
 * EACH READER NAMES THE WAYS IT COUNTS. The table files every way a document
 * can point at something ({@link ./written.ts}'s `FILED_WAYS`) and holds no
 * opinion about which of them a question is about: **Referenced by** counts
 * `see`, the mention half of `tags`, `link` and `property`, and says so in its
 * own words ({@link ./referring.ts}'s `WAYS`); a refusal that asks "does
 * anything still name this record" counts the field ways and `property`. A
 * table that filed only what one reader counts would send the others back to
 * walking the corpus.
 *
 * ## It is filed in TWO STEPS, and the order is forced
 *
 * A property value is a reference only because the VAULT says its key is one
 * ({@link ../typing.ts}'s declarations), the declarations are read off the
 * DERIVATION, and the derivation's own carry is handed this table
 * ({@link ../patch.ts}'s `Tables`: who mirrors a row, who orders one). That is
 * a cycle unless the table is filed in two passes, so it is:
 *
 *   1. the fields, the prose and the tags ({@link pointingOf}, {@link repointed});
 *   2. the derivation, then the declared kinds, then the property entries
 *      ({@link propertied}, {@link repropertied}).
 *
 * The second step is re-filed for the files that MOVED, and for the whole
 * directory on the one revision that moves a DECLARATION — where every value
 * in the vault means something else than it did.
 *
 * ## What it holds
 *
 * FOR EACH KEY, THE SOURCES THAT POINT AT IT, once per source, with the ways
 * each one says it — computed at the FOLD, in {@link ./written.ts}, where a
 * record's prose is read once and the face already exists
 * ({@link ../document.ts}'s {@link faceOf}). A source is a record of an
 * outline, or the BODY itself when the file holds no records.
 *
 * THE FACE IS HELD, ONE SHARED OBJECT PER FILE — the very object the document
 * carries, so an outline whose twenty records point at one target files
 * twenty small `Source`s that all point at one `Face`, and the reading draws
 * the referrer's title from it without opening a body it would have to fetch
 * anyway. What is never held is the BODY: a `.md`'s prose is the largest
 * thing in a served directory, and it enters this index spent.
 *
 * IN PATH ORDER per key, which is {@link ../set.ts}'s `assemble` promise read
 * straight through: the build walks the documents in the order the set holds
 * them, and the patch below sorts what it re-files by {@link byPath}. Paths are
 * unique across a set, so that order is TOTAL and the two sides of a re-file can
 * never tie — which is the tie question `perf-key-resort` made every client of
 * the patcher's SPLICE declare ({@link ../patch.ts}'s `refiled`, at its `filing.order`
 * option: an arriving member is placed after every member it compares equal to,
 * so an order that CAN tie the two sides reorders silently). It is asked and
 * answered here rather than registered there, because this index is not one of
 * that function's clients: `Listed` is `Derived`'s own list-valued indexes and
 * this is keyed on DOCUMENTS rather than on records, so it carries itself with
 * the fold below and `../splice.test.ts` has nothing to cover for it.
 *
 * NOTHING READS THE KEYS IN ORDER, in any of the four parts: every reader of
 * this table asks it by key. That is what lets the
 * carry add and drop keys in place rather than rebuilding a map to keep an
 * order nobody promised.
 *
 * WHAT IS PUT AWAY IS IN IT, like every index of this format, and is left out
 * at the READ ({@link ./referring.ts} says it in its own words): a table that
 * knew about `_olai/Trash.olai` would be the format's storage rule wired into a
 * fold that is about what a file points at.
 *
 * ## Where it lives, and why it is not on `Derived`
 *
 * It travels on the {@link Reading} — beside the set and the derivation, for
 * the reason those two travel together ({@link ../derive.ts}): a table of one
 * revision's documents handed to a reader holding another's is a plausible
 * answer about the wrong directory.
 *
 * It is NOT a thirteenth index on {@link Derived}, and the reason is
 * structural rather than tidy. `derive` is the derivation of the RECORDS — it
 * is handed a flat list of them and nothing else — and `patch` answers a
 * {@link SetDelta}, which carries a file's records and no face at all. A table
 * inside that value would need every served file's face in both
 * places: in `derive`, which has never been shown a document; in the delta,
 * which the wire already speaks; and in `patch`'s own fallback, which rebuilds
 * from the delta applied to the previous grouping and therefore could not
 * reach the faces of the files the delta does NOT name. What this table needs
 * instead is exactly what {@link ../validate.ts} has in hand at the one place a
 * `Reading` is made: the set, and the reading this one follows.
 *
 * ## What it costs
 *
 * A REBUILD is one walk of every reference of every file — the walks the
 * reverse readings used to make per read — and it happens where
 * a derivation is rebuilt: a first load, or a validation with nothing behind it.
 *
 * A CARRY costs the files that MOVED. The two sets are both in path order, so
 * finding them is one step through the pair ({@link moved}), and a file whose
 * face and records are the ones it had is stepped over — which is nearly every
 * file of nearly every revision. An edit that moves no file at all hands back
 * the table that stood, uncloned, and an edit that moves one hands on the
 * parts it did not write, exactly as {@link ../patch.ts}'s re-filings do.
 *
 * THE SETS ARE COMPARED, NOT THE DELTA, and that is deliberate. A delta names
 * the files a probe re-decoded; the sets say what those files ARE. Two things
 * fall out of reading the sets: a `.md` written inside a batch is carried (the
 * ops layer's fold does not put a document write in the delta at all — its
 * upserts are the outlines it planned), and a file re-decoded to a face that
 * says the same thing costs nothing, because {@link sameFace} answers before
 * anything is re-filed. The comparison is one step per served file, which is
 * what `assemble` already spends building the list.
 */

import { type Address, printAddress } from "../address.ts"
import { type Document, type Face, faceOf, sameFace, isOutline } from "../document.ts"
import { type Editable, overlay } from "../overlay.ts"
import { byPath } from "../paths.ts"
import { type Located, TARGET_FIELDS, type TargetField } from "../node.ts"
import { type Contribution, contributionsOf, type Part, PARTS, propertiesOf, type Way } from "./written.ts"
import { byCorpus } from "../derive.ts"
import { type Claims } from "../kinds.ts"
import { type PropDeclarations, sameTyping } from "../typing.ts"
import type { NamedLink } from "../document.ts"

/**
 * ONE SOURCE UNDER ONE KEY — a record of an outline, or the BODY itself when
 * the file holds no records, and the ways that source says the target.
 *
 * A body's source carries `at: undefined`: a `.md` has no finer grain than
 * itself, and the file IS the referrer. An outline's record is regular except
 * under one way: a PLACEMENT is a source with the way `mirror`, and nothing
 * else — it carries no prose, no edge and no link of its own.
 *
 * The {@link Face} is the file's own, shared: a document's every entry under
 * every key points at one object, so the row a reader draws needs no fetch and
 * the table holds nothing a serving document does not already.
 *
 * A SUM, BY WHAT MAKES THE ENTRY COUNT UNDER ITS KEY, for
 * {@link ../address.ts}'s reason: an entry is filed OUTRIGHT, or it is a link
 * whose landing the reading has to find — and each arm carries what that
 * reading needs and carries nothing else, so no reader learns which arm it
 * holds by finding a field missing. The three are kept apart under one key as
 * well as in the type, so a stale link cannot lend its way to the rest
 * ({@link fileAt}).
 */
export type Source = Outright | RowLink | ByName

/** What every source says: who points, and how it says the target. */
interface Referrer {
  /** The record, for an outline; `undefined` for a body. */
  readonly at: Located | undefined
  /** The document the source lives in — its name, its path, and where it
   *  points. One object per file, shared across the file's entries. */
  readonly face: Face
  /** The ways it says the target, in the order the fold filed them. */
  readonly ways: ReadonlyArray<Way>
}

/** AN ENTRY THAT COUNTS BY BEING FILED HERE — a field, a tag, a mention, a
 *  link under the key it lands on, a declared value. A source that said
 *  several of those is ONE of these, carrying each way it said. */
export interface Outright extends Referrer {
  readonly counts: "outright"
  /** The declared property KEYS this record writes the target under, as it
   *  spelled them — the `property` way's other half, and what a refusal in
   *  `@olai/ops` names when it says which word to re-point
   *  ({@link ./written.ts}'s `propertiesOf`). */
  readonly props: ReadonlyArray<string>
}

/** A STANDARD LINK ONTO A ROW, filed under the row's own id with the PATHS
 *  those links name — `[x](house.olai#kitchen)` is filed under `kitchen` with
 *  `house.olai`. It counts where the path it names is one that draws the row
 *  ({@link ./referring.ts}). */
export interface RowLink extends Referrer {
  readonly counts: "row link"
  readonly paths: ReadonlyArray<string>
}

/** A LINK BY NAME — a wikilink, or a relative standard link the index files
 *  by the name its path spells — with the names this source writes under the
 *  key: in the NAMES part, which the reading resolves against the revision's
 *  own membership; in the ROWS part, the names that find a ROW of that id. It
 *  counts where the name finds a file that draws what the key names
 *  ({@link ./referring.ts}). */
export interface ByName extends Referrer {
  readonly counts: "by name"
  readonly written: ReadonlyArray<NamedLink>
}

/** The declared keys of a source that wrote the target under none, which is
 *  nearly every entry: ONE list, shared. */
const NO_PROPS: ReadonlyArray<string> = []

/** Whether an entry holds the declared property KEYS a source wrote its
 *  target under — the half {@link propertyNamersOf} answers with and
 *  {@link unpropertied} takes out, asked in one place because `property` is
 *  the one way a source can lose while staying a referrer. */
const declaring = (source: Source): source is Outright =>
  source.counts === "outright" && source.props.length !== 0

/**
 * THE TABLE: four maps, by what is pointed at, each from a key to the sources
 * that write one there, in path order.
 *
 * A struct of maps and nothing more — the parts are the type, so a reader asks
 * the part its question is about and a key cannot be looked up in a map it does
 * not belong to (the header's four-maps argument).
 */
export type Pointing = { readonly [K in Part]: ReadonlyMap<string, ReadonlyArray<Source>> }

/** The table while it is still being filled — the same four parts, writable,
 *  which is what the fold and both sides of the carry hand about. */
type Filling = { readonly [K in Part]: Map<string, Array<Source>> }

const filling = (): Filling => ({
  rows: new Map(),
  files: new Map(),
  names: new Map(),
  tags: new Map(),
})

/** The answer for a key nothing points at, which is most of them: ONE
 *  list, shared, for {@link ./referring.ts}'s reason — a page asks this per
 *  frame. */
const NOTHING_POINTS: ReadonlyArray<Source> = []

/**
 * WHO POINTS AT AN ADDRESS — the two parts an address can land in, and one
 * lookup.
 *
 * A bare node address is a ROW, by its id; everything else is path-rooted and
 * is a FILE, by the address WRITTEN — the same spellings the fold files under,
 * so the two cannot come to disagree about what naming a place looks like. The
 * other two parts are not addressable at all: a wikilink's name is resolved by
 * the reading and a tag is a word, so each is asked for by its own reader
 * ({@link ./referring.ts}).
 */
export const pointingAt = (pointing: Pointing, address: Address): ReadonlyArray<Source> =>
  (address.kind === "node"
    ? pointing.rows.get(address.id)
    : pointing.files.get(printAddress(address))) ?? NOTHING_POINTS

/**
 * A RECORD THAT NAMES A ROW WITH A FIELD, and the fields it names it with —
 * {@link targetsOf} read backwards, out of the table's ROWS.
 *
 * One entry per RECORD rather than per field: a node that writes `after` and
 * `see` on one id is one namer carrying both, in {@link TARGET_FIELDS} order,
 * which is the order {@link targetsOf} answers in and the order a report says
 * two findings at one site in.
 *
 * It is the shape the readings that are about RELATIONS want — the refusals in
 * `@olai/ops`, the ids-nothing-declares report ({@link ../rules.ts}) — where the
 * table's own shape is about every way a document points at something. The
 * difference is one filter, spelled here once.
 */
export interface Naming {
  readonly at: Located
  readonly fields: ReadonlyArray<TargetField>
}

/** The answer for an id no record names, which is most of them: ONE list,
 *  shared. */
const NOTHING_NAMES: ReadonlyArray<Naming> = []

/** What is filed under one ROW — every way anything points at it, which is
 *  more than the fields ({@link namersOf} is the field half). */
export const rowsAt = (pointing: Pointing, id: string): ReadonlyArray<Source> =>
  pointing.rows.get(id) ?? NOTHING_POINTS

/**
 * Whether this source is a RECORD naming the row with this FIELD — the one
 * test the hot readers spend ({@link ../patch.ts}'s dirty set and its ordering
 * graph), so they walk the key's sources and allocate nothing.
 *
 * A BODY NEVER NAMES ONE: a `.md` writes links and prose, and a field is a
 * record's. The predicate says so in the type, which is what lets a caller read
 * `source.at` without a second check.
 */
export const namesWith = (
  source: Source,
  field: TargetField,
): source is Source & { readonly at: Located } =>
  source.at !== undefined && source.ways.includes(field)

/**
 * Whether ANY record names this row with a field OR with a declared property —
 * `trash_empty`'s and the archive tidy's question, which is about relations
 * rather than about links: a row somebody merely links to is not a row
 * something declares about, and a row a lane's `agent` names is.
 *
 * THE ONE READER OF THIS TABLE THAT COUNTS BOTH, and the asymmetry with
 * {@link namersOf} beside it is the point: this one is asked before a row is
 * TAKEN AWAY, so every way of naming it that would be left pointing at nothing
 * counts; that one answers the ids-nothing-declares report, which is about the
 * format's four relations and about nothing a vault declares.
 */
export const isNamed = (pointing: Pointing, id: string): boolean => {
  for (const source of rowsAt(pointing, id)) {
    if (source.at !== undefined && declaring(source)) return true
    for (const field of TARGET_FIELDS) if (namesWith(source, field)) return true
  }
  return false
}

/**
 * Every record that names this place through a DECLARED PROPERTY, each with
 * the keys it wrote it under — {@link namersOf} for the way that lives inside
 * `custom`, where the format gives no key a meaning and the VAULT does
 * ({@link ../typing.ts}).
 *
 * ONE ADDRESS, both parts: a `ref` or a `node` value names a ROW and a `doc`
 * value names a FILE, so the question is asked the way every other question
 * about a place is ({@link pointingAt}), and a caller that holds an address
 * holds the whole of it.
 *
 * RAW, like the rest of this table: what is put away is in it and a refusal
 * that is about to delete something wants it there — a trashed record whose
 * `agent` still names a row would otherwise be a value left pointing at
 * nothing. The rulings belong to the reading that draws a page
 * ({@link ./referring.ts}).
 */
export const propertyNamersOf = (
  pointing: Pointing,
  address: Address,
): ReadonlyArray<Keyed> => {
  let found: Array<Keyed> | undefined
  for (const source of pointingAt(pointing, address)) {
    const at = source.at
    if (at === undefined || !declaring(source)) continue
    ;(found ??= []).push({ at, props: source.props })
  }
  return found ?? NOTHING_KEYED
}

/** A record that names a place through a declared property, and the keys it
 *  names it under — AS THE RECORD SPELLED THEM, because a refusal names the
 *  word to re-point and `Agent` is what the reader would have to go and find.
 *  {@link Naming}'s shape for the way that is a vault's rather than the
 *  format's. */
export interface Keyed {
  readonly at: Located
  readonly props: ReadonlyArray<string>
}

const NOTHING_KEYED: ReadonlyArray<Keyed> = []

/**
 * Every record that names this row with a field, each with its fields — the
 * table's rows part read as the relations half of what it holds.
 *
 * IN PATH ORDER, which is the order the part itself promises, and therefore in
 * CORPUS ORDER over the records: the first namer of an id is the first entry,
 * which is what the ids-nothing-declares report sorts its findings by.
 *
 * A ROW NOTHING NAMES ALLOCATES NOTHING, which is nearly every row this is
 * asked about: the shared empty list, for {@link targetsOf}'s own reason one
 * level down.
 */
export const namersOf = (pointing: Pointing, id: string): ReadonlyArray<Naming> => {
  let found: Array<Naming> | undefined
  for (const source of rowsAt(pointing, id)) {
    // A BODY NAMES NOTHING WITH A FIELD, asked once here rather than per field
    // ({@link namesWith} is the same rule, spelled for the readers that hold
    // one source and one field).
    const at = source.at
    if (at === undefined) continue
    let fields: Array<TargetField> | undefined
    for (const field of TARGET_FIELDS) if (source.ways.includes(field)) (fields ??= []).push(field)
    if (fields === undefined) continue
    ;(found ??= []).push({ at, fields })
  }
  return found ?? NOTHING_NAMES
}

/** The records whose own prose writes this tag, in path order — the `tag` way
 *  of the TAGS part, which is a record's title and note and never a body's
 *  ({@link ./written.ts}). The tag list counts these ({@link ../vocabulary.ts});
 *  a body's `@` mention is filed beside them and is the reading's
 *  ({@link ./referring.ts}). */
export const taggersOf = (pointing: Pointing, written: string): ReadonlyArray<Located> => {
  let found: Array<Located> | undefined
  for (const source of pointing.tags.get(written) ?? NOTHING_POINTS) {
    if (source.at === undefined || !source.ways.includes("tag")) continue
    ;(found ??= []).push(source.at)
  }
  return found ?? NOTHING_RECORDS
}

const NOTHING_RECORDS: ReadonlyArray<Located> = []

/**
 * ONE DOCUMENT FILED — the whole of how this table is built, in one place, for
 * `../derive.ts`'s `nameInto` reason: the carry below runs this same fold over
 * the documents one revision brought in, and a second spelling of the heading
 * rule would be free to drift from this one. It is not exported, because unlike
 * the derivation's four folds both of its callers are in this file — the
 * rebuild and the carry are one module here, where there the patcher is a
 * module of its own.
 */
const pointInto = (
  into: Filling,
  claims: Claims,
  document: Document,
  records: ReadonlyArray<Located> | undefined = recordsIn(document),
): void => {
  const face = faceOf(document)
  fileEach(into, face, contributionsOf(claims, face, records))
}

/** A document's records, or `undefined` for a body — read once per document
 *  per fold, and handed to each fold that needs them, since a carry asks a
 *  departing file for its links and its declared values both. */
const recordsIn = (document: Document): ReadonlyArray<Located> | undefined =>
  document.holds === "nodes" ? document.nodes : undefined

/**
 * WHAT ONE FOLD SAID, FILED — one entry per contribution, under the key its
 * own part holds it by, plus the one extra key the heading rule asks for.
 *
 * ONE SPELLING OF THE FILING, asked of both folds: the fields, the prose and
 * the links ({@link pointInto}), and the declared values
 * ({@link propertyInto}) — which differ in what they read a document for and
 * in nothing about where the answer lands.
 */
const fileEach = (into: Filling, face: Face, contributions: ReadonlyArray<Contribution>): void => {
  for (const contribution of contributions) {
    const { at, way } = contribution
    const source: Source = contribution.writes === "name"
      ? { counts: "by name", at, face, ways: [way], written: [contribution.link] }
      : {
        counts: "outright",
        at,
        face,
        ways: [way],
        props: contribution.writes === "property" ? [contribution.prop] : NO_PROPS,
      }
    fileAt(into[contribution.part], contribution.key, source)
    if (contribution.writes !== "link") continue
    // A LINK ONTO A HEADING OR A ROW POINTS AT THE DOCUMENT AS WELL — one
    // extra key per heading link, the shape decision the module header
    // argues. The reverse is false: asking about a document does not make a
    // heading of it answer. A BARE NODE LINK (`[x](#herbs)`) files under the
    // row alone — it is a reference to the id, not to the file the link was
    // written in.
    const address = contribution.address
    if (address.kind !== "node" && address.kind !== "document") {
      fileAt(into.files, printAddress({ kind: "document", path: address.path }), source)
    }
    // ...and a link onto a ROW points at the row in it: filed under the row's
    // own id with the file it names, which the row arm checks draws it.
    if (address.kind === "row") {
      fileAt(into.rows, address.id, { counts: "row link", at, face, ways: [way], paths: [address.path] })
    }
  }
}


/**
 * THE TABLE, BUILT — every served file's references filed under everything it
 * points at, in the part that thing belongs to.
 *
 * The face is taken here ({@link faceOf}) rather than the document, so nothing
 * this table holds onto is a body (the module header says why). It is one
 * projection per served file per rebuild, against a walk of every reference of
 * every record and body of the directory, which is the walk this replaces one
 * read of.
 */
export const pointingOf = (claims: Claims, documents: ReadonlyArray<Document>): Pointing => {
  const into = filling()
  // IN PATH ORDER, which is the order `assemble` puts the set in and the order
  // this table promises its members in — inherited from the walk rather than
  // sorted for, exactly as `derive`'s reverse indexes inherit corpus order from
  // the list they are handed.
  for (const document of documents) pointInto(into, claims, document)
  return into
}

/**
 * THE TABLE, CARRIED ACROSS A REVISION — what the last one held, plus what the
 * files that moved did to it. ONE CARRY for all four parts: the documents that
 * moved are found once, and each part is re-filed from the same two sides.
 *
 * Held to {@link pointingOf} by a differential over generated corpora and over
 * this repository's own `docs/` (`./pointing.test.ts`), which is the
 * arrangement `../patch.ts` has with `derive`: this is an optimisation, that is
 * the definition, and nothing here is allowed to be a second reading of what a
 * document points at — {@link pointInto} is asked of both sides of the change.
 *
 * NOTHING MOVED, NOTHING CLONED. A revision whose faces all say what they said
 * hands back the very table it was given, so a keystroke in an outline that
 * writes no reference pays nothing for this table at all — {@link ../patch.ts}'s
 * own economy, applied to a value it does not hold. A part no moved file wrote
 * a key in is handed on as the very map it was: a revision that moves one link
 * leaves the tags, the names and the rows where they were, by identity, which
 * is what lets a reader of one part be told nothing happened.
 *
 * A LAYER and not a clone ({@link ../overlay.ts}): this table is read BY KEY,
 * once per page per revision, and never walked.
 *
 * THE DECLARATIONS IT IS HANDED ARE THE ONES THE TABLE WAS FILED WITH — the
 * revision this one follows, read through {@link ../typing.ts}'s
 * `referenceKeys`. They are the DEPARTING side's: a file that moved takes
 * every entry it had out of the table, and its property entries are under keys
 * only the declarations it was filed under can name. What ARRIVES is filed by
 * {@link repropertied}, after the derivation and the declared kinds, which is
 * the ordering the module header argues.
 */
export const repointed = (
  before: Pointing,
  claims: Claims,
  declared: PropDeclarations,
  was: ReadonlyArray<Document>,
  now: ReadonlyArray<Document>,
): Carried => {
  const { touched, departing, arriving } = moved(was, claims, declared, now)
  if (touched.size === 0) return { pointing: before, touched }
  const parts: Partial<Record<Part, ReadonlyMap<string, ReadonlyArray<Source>>>> = {}
  let changed = false
  for (const part of PARTS) {
    const keys = new Set(arriving[part].keys())
    for (const key of departing[part].keys()) keys.add(key)
    if (keys.size === 0) {
      parts[part] = before[part]
      continue
    }
    changed = true
    const held = before[part]
    const map: Editable<string, ReadonlyArray<Source>> = overlay(held, "by key")
    for (const key of keys) {
      // WHAT IS LEFT OF THE KEY plus WHAT ARRIVED — `refiled`'s rule, spelled
      // here because this table is re-filed by FILE rather than by record and
      // therefore cannot be one of that function's clients. A key left holding
      // nothing GOES AWAY rather than standing empty where a rebuild would have
      // had no key at all: the differential compares what the table HOLDS and
      // not only what it answers.
      const own = [
        ...(held.get(key) ?? []).filter((source) => !touched.has(source.face.path)),
        ...(arriving[part].get(key) ?? []),
      ].sort(bySource)
      if (own.length === 0) map.delete(key)
      else map.set(key, own)
    }
    parts[part] = map.sealed()
  }
  // A FILE WHOSE DOCUMENT CONTRIBUTES NOTHING can still be touched — an empty
  // outline, a `.md` with no links — so the table itself is handed back
  // uncloned here rather than only at the step above.
  return { pointing: changed ? (parts as Pointing) : before, touched }
}

/** THE CARRY'S FIRST STEP AND WHAT THE SECOND ONE NEEDS: the table with every
 *  way but `property` filed, and the files whose entries it re-filed — which
 *  are exactly the files whose property entries {@link repropertied} has to
 *  file again ({@link moved} found them once, and finding them twice would be
 *  two answers to "what moved"). */
export interface Carried {
  readonly pointing: Pointing
  readonly touched: ReadonlySet<string>
}

/**
 * THE PROPERTY ENTRIES, FILED — the table's SECOND step, over the documents
 * whose values have to be read again.
 *
 * WHY A SECOND STEP AT ALL: which keys hold references is what the vault
 * DECLARES, the declarations are read off the derivation, and the derivation's
 * own carry is handed the table the first step made ({@link ../patch.ts}'s
 * `Tables`). So the order inside one revision is the fields, the prose and the
 * tags; then the derivation; then the declared kinds; then this — and this is
 * the half that could not have been filed any earlier.
 *
 * EACH KEY IT TOUCHES IS SORTED, and that is the one thing this has to do that
 * the first step does not: the first step inherits path order from the walk,
 * where a property entry arrives at a key whose entries are already there and
 * would otherwise land after a file that sorts before it. The promise is the
 * part's, not the pass's.
 *
 * A SOURCE THAT ALREADY SAID IT ANOTHER WAY GAINS A WAY rather than a second
 * entry: a record that links `brief.md` and names it in a declared `doc`
 * property is ONE referrer with two ways, which is what every reader of this
 * table expects of one record under one key.
 *
 * A VAULT THAT DECLARES NO REFERENCE KEY PAYS NOTHING — the table it was
 * handed, by identity, with no walk of anybody's properties.
 */
export const propertied = (
  before: Pointing,
  claims: Claims,
  declared: PropDeclarations,
  documents: ReadonlyArray<Document>,
  only?: ReadonlySet<string>,
): Pointing => {
  if (declared.size === 0) return before
  const into = filling()
  for (const document of documents) {
    if (only !== undefined && !only.has(document.path)) continue
    propertyInto(into, claims, declared, document)
  }
  const parts: Partial<Record<Part, ReadonlyMap<string, ReadonlyArray<Source>>>> = {}
  let changed = false
  for (const part of PARTS) {
    const arriving = into[part]
    if (arriving.size === 0) {
      parts[part] = before[part]
      continue
    }
    changed = true
    const held = before[part]
    const map: Editable<string, ReadonlyArray<Source>> = overlay(held, "by key")
    for (const [key, entries] of arriving) {
      const own = [...(held.get(key) ?? [])]
      for (const entry of entries) merged(own, entry)
      map.set(key, own.sort(bySource))
    }
    parts[part] = map.sealed()
  }
  return changed ? (parts as Pointing) : before
}

/**
 * THE PROPERTY ENTRIES, CARRIED — the second step over a table the first one
 * carried, which is {@link propertied} plus the one question a carry has to
 * ask: did the DECLARATIONS move?
 *
 * THEY USUALLY DID NOT, and then the entries to file are the ones belonging to
 * the files that moved: every other file's are in the table already, under the
 * keys they were under, carried by identity with everything else that file
 * said.
 *
 * WHEN THEY DID, every value in the directory means something else — a key
 * that was `text` is a `doc`, a `ref` resolves from the root rather than from
 * its file — so the property entries come OUT of the table whole
 * ({@link unpropertied}) and are filed again from every document. A
 * declaration edit is one record in one file, and it is the one revision that
 * pays the corpus here; every other revision pays what it touched.
 */
export const repropertied = (
  carried: Carried,
  claims: Claims,
  was: PropDeclarations,
  now: PropDeclarations,
  documents: ReadonlyArray<Document>,
): Pointing =>
  sameTyping(was, now)
    ? propertied(carried.pointing, claims, now, documents, carried.touched)
    : propertied(unpropertied(carried.pointing), claims, now, documents)

/**
 * THE TABLE WITH ITS PROPERTY ENTRIES TAKEN OUT — what a revision that moved
 * the declarations starts the second step from.
 *
 * A SOURCE LOSES THE WAY, not necessarily the entry: a record that links a
 * file and named it in a property is still a referrer by its link, and an
 * entry left holding no way at all goes, like a key left holding no entry.
 *
 * TWO PARTS, because those are the two a property value can name ({@link
 * ./written.ts}'s `propertiesOf`): the names and the tags are handed on as the
 * maps they were.
 */
const unpropertied = (before: Pointing): Pointing => {
  const parts: Partial<Record<Part, ReadonlyMap<string, ReadonlyArray<Source>>>> = {
    names: before.names,
    tags: before.tags,
  }
  let changed = false
  for (const part of ["rows", "files"] as const) {
    const held = before[part]
    let map: Editable<string, ReadonlyArray<Source>> | undefined
    for (const [key, entries] of held) {
      if (!entries.some(declaring)) continue
      changed = true
      const own: Array<Source> = []
      for (const source of entries) {
        if (!declaring(source)) {
          own.push(source)
          continue
        }
        const ways = source.ways.filter((way) => way !== "property")
        if (ways.length === 0) continue
        // THE KEYS GO WITH THE WAY, and the entry is written out rather than
        // spread: what is left of a source that named the target no other way
        // is exactly a record and the ways it still says.
        own.push({ counts: "outright", at: source.at, face: source.face, ways, props: NO_PROPS })
      }
      map ??= overlay(held, "by key")
      if (own.length === 0) map.delete(key)
      else map.set(key, own)
    }
    parts[part] = map === undefined ? held : map.sealed()
  }
  return changed ? (parts as Pointing) : before
}

/** ONE DOCUMENT'S PROPERTY ENTRIES, filed — {@link pointInto}'s sibling for
 *  the second step: the other fold, filed by {@link fileEach} exactly as the
 *  first one is, so the rebuild, both sides of a carry and a revision that
 *  moved a declaration all file what they read the same way. A BODY
 *  CONTRIBUTES NONE ({@link propertiesOf} says why), so a directory of
 *  documents never reaches the fold at all. */
const propertyInto = (
  into: Filling,
  claims: Claims,
  declared: PropDeclarations,
  document: Document,
  records: ReadonlyArray<Located> | undefined = recordsIn(document),
): void => {
  if (records === undefined) return
  fileEach(into, faceOf(document), propertiesOf(claims, declared, records))
}

/** One property entry into a key's entries, as they already stand — the merge
 *  {@link fileAt} makes while a part is being BUILT, made where the table is
 *  already a table and the source's other entry can be anywhere in the list.
 *  Same rule: one entry per source per arm, the ways and the keys joined.
 *
 *  IT JOINS THE OUTRIGHT ENTRY, because that is the arm a declared value is
 *  filed in ({@link ./written.ts}'s `propertiesOf` writes no link and no
 *  name): a record that linked the target and named it in a declared value is
 *  ONE referrer saying both. */
const merged = (own: Array<Source>, entry: Source): void => {
  if (entry.counts === "outright") {
    for (let at = 0; at < own.length; at++) {
      const held = own[at] as Source
      if (held.counts !== "outright" || held.at !== entry.at || held.face !== entry.face) continue
      const props = joined(held.props, entry.props, samePath)
      if (held.ways.includes("property") && props === held.props) return
      own[at] = {
        counts: "outright",
        at: held.at,
        face: held.face,
        ways: withWay(held.ways, "property"),
        props,
      }
      return
    }
  }
  own.push(entry)
}

/**
 * One source under one key.
 *
 * A RECORD APPEARS ONCE PER KEY, however many of its links land there, and a
 * BODY appears once per key too: a record whose prose writes both `brief.md`
 * and `brief.md#scope` points at `brief.md` twice and files once (both links
 * are one way), and the same record writing a `see` beside a link files ONCE
 * with both ways. The entry to leave alone is the LAST one — a document's
 * contributions are filed together, in record order, so an entry already filed
 * by the source in hand can only be the one on the end, which is
 * {@link tagInto}'s own trick and for its reason.
 *
 * TWO RECORDS OF ONE FILE are two sources and file as such, however close
 * together they sit: {@link bySource} sorts the key by their corpus order,
 * which is the order the records were walked in.
 */
const fileAt = (into: Map<string, Array<Source>>, key: string, entry: Source): void => {
  const held = into.get(key)
  if (held === undefined) {
    into.set(key, [entry])
    return
  }
  // THE SAME SOURCE — the same record, by identity, or the same body file,
  // which is the ONE source a body's file can contribute per key: every
  // contribution of one document comes from one `fileEach` call, so two
  // entries with the same record object (or two body entries, which always
  // carry the same `undefined` record) are the same source. A different
  // record of the same file is a different object and files separately.
  //
  // ONE ENTRY PER SOURCE PER ARM: a node's key holds what counts by being
  // there, and — apart, so a stale one cannot lend its way to the rest — the
  // standard row links and the row wikilinks the reading checks
  // ({@link Source}). A source's entries sit together at the end.
  for (let at = held.length - 1; at >= 0; at--) {
    const last = held[at] as Source
    if (last.at !== entry.at || last.face !== entry.face) break
    const grown = grownBy(last, entry)
    // ANOTHER ARM of the same source: its own entry, further back.
    if (grown === undefined) continue
    if (grown !== last) held[at] = grown
    return
  }
  held.push(entry)
}

/**
 * The entry as it stands, GROWN BY what an arriving one adds — the very same
 * object when it adds nothing, and `undefined` when the two are different arms
 * and do not join at all.
 *
 * The ways arrive one at a time from the fold; a second way for a source
 * already filed is merged in, keeping {@link Way} order. A second thing
 * written under one key (`[[Note]]` and `[[Note#Part]]`, two rows' files, or
 * two declared property keys naming one target) joins the first, so the
 * reading checks each and a refusal can name all of them.
 */
const grownBy = (held: Source, entry: Source): Source | undefined => {
  const way = entry.ways[0] as Way
  if (held.counts === "outright" && entry.counts === "outright") {
    const ways = withWay(held.ways, way)
    const props = joined(held.props, entry.props, samePath)
    return ways === held.ways && props === held.props
      ? held
      : { counts: "outright", at: held.at, face: held.face, ways, props }
  }
  if (held.counts === "row link" && entry.counts === "row link") {
    const ways = withWay(held.ways, way)
    const paths = joined(held.paths, entry.paths, samePath)
    return ways === held.ways && paths === held.paths
      ? held
      : { counts: "row link", at: held.at, face: held.face, ways, paths }
  }
  if (held.counts === "by name" && entry.counts === "by name") {
    const ways = withWay(held.ways, way)
    const written = joined(held.written, entry.written, sameName)
    return ways === held.ways && written === held.written
      ? held
      : { counts: "by name", at: held.at, face: held.face, ways, written }
  }
  return undefined
}

/** The ways a source says its target, plus one more — the list itself when it
 *  already says that way, which is how an entry that gained nothing is told
 *  from one that did. */
const withWay = (ways: ReadonlyArray<Way>, way: Way): ReadonlyArray<Way> =>
  ways.includes(way) ? ways : [...ways, way]

/** Two lists of things written, as one, keeping the first when the second
 *  adds nothing. `same` says when two of them are one. */
const joined = <T>(
  held: ReadonlyArray<T>,
  more: ReadonlyArray<T>,
  same: (one: T, other: T) => boolean,
): ReadonlyArray<T> => {
  const added = more.filter((one) => !held.some((other) => same(one, other)))
  return added.length === 0 ? held : [...held, ...added]
}

/** Two names name one thing when their targets, their `#` parts and the
 *  address a standard link was written with do. */
const sameName = (one: NamedLink, other: NamedLink): boolean =>
  one.target === other.target && one.written === other.written && one.fragments.length === other.fragments.length &&
  one.fragments.every((part, at) => part === other.fragments[at])

const samePath = (one: string, other: string): boolean => one === other

/** Path order over two sources: by file, and by CORPUS ORDER within a file —
 *  the promise {@link byCorpus} makes, which the module header claimed in
 *  path words. One record of an outline writing two keys files under each,
 *  and a BODY files at the file itself, ordered ahead of the file's records:
 *  the body IS the file, so its entry is the FILE's. */
const bySource = (one: Source, other: Source): number => {
  const side = byPath(one.face.path, other.face.path)
  if (side !== 0) return side
  if (one.at === undefined && other.at === undefined) return 0
  if (one.at === undefined) return -1
  if (other.at === undefined) return 1
  return byCorpus(one.at, other.at)
}

/**
 * WHICH FILES MOVED, and what their documents put in this index on each side.
 *
 * ONE STEP THROUGH THE PAIR, because both lists are in path order — `assemble`
 * sorts for itself rather than trusting whoever built the map it read
 * ({@link ../set.ts}), so this is a merge and not a lookup per file.
 *
 * A FILE WHOSE FACE SAYS THE SAME THING HAS NOT MOVED, whatever happened to its
 * bytes. That is {@link sameFace}, the equivalence the tape holds two revisions
 * of the served files to ({@link ../tape.ts}), asked here for the same reason it
 * is asked there: a `.md` whose BODY changed and whose face did not is a file
 * whose name, links, tags and properties are where they were, and no answer
 * this index feeds is a function of the bytes underneath. Stepping over it is
 * what keeps the entry — and therefore the ARRAY holding it — carried by
 * identity across a document write.
 *
 * A file whose face is unchanged, and whose RECORDS are the very objects they
 * were, has also contributed the SAME record-granular sources to the SAME keys
 * with the SAME ways — the face carries a body's links, tags and wikilinks,
 * and the records array carries every field and every text the fold reads off
 * a record — which is the assumption the identity carry rests on.
 *
 * THE DEPARTING SIDE IS FOLDED TWICE, with the PROPERTY entries included and
 * read under the declarations the table was filed with: a file whose only
 * entry under some key was a declared value has to have that key visited, or
 * the entry it left behind would stand there with the file gone. The arriving
 * side files no property entry at all — that is the second step's
 * ({@link repropertied}), which is the whole ordering problem this table has.
 */
const moved = (
  was: ReadonlyArray<Document>,
  claims: Claims,
  declared: PropDeclarations,
  now: ReadonlyArray<Document>,
): {
  /** The paths whose entries have to come out of the keys they were under. */
  readonly touched: ReadonlySet<string>
  /** What those files pointed at BEFORE — for its KEYS, since the entries
   *  themselves are the ones being taken away. */
  readonly departing: Filling
  readonly arriving: Filling
} => {
  const touched = new Set<string>()
  const departing = filling()
  const arriving = filling()
  let here = 0
  let there = 0
  // THE PROJECTION on BOTH sides, though only this one's KEYS are ever read:
  // a `Document` is a `Face` plus its content, so handing the document itself
  // in would put a `.md`'s whole body in a map for the length of one carry —
  // which is the retention this index takes the face to avoid, and a departing
  // side that grew a second reader tomorrow would grow it silently.
  const left = (document: Document, records = recordsIn(document)): void => {
    touched.add(document.path)
    pointInto(departing, claims, document, records)
    propertyInto(departing, claims, declared, document, records)
  }
  const joined = (document: Document, records = recordsIn(document)): void => {
    touched.add(document.path)
    pointInto(arriving, claims, document, records)
  }
  while (here < was.length && there < now.length) {
    const one = was[here] as Document
    const other = now[there] as Document
    const side = byPath(one.path, other.path)
    if (side < 0) {
      left(one)
      here++
    } else if (side > 0) {
      joined(other)
      there++
    } else if (one === other) {
      // THE VERY SAME DOCUMENT OBJECT on both sides — the set carried it
      // across by identity ({@link ../set.ts}'s `withDocuments`), which is the
      // commonest shape a revision takes. Nothing to compare: it filed what it
      // filed, and asking even the face would be paying for a sentence the
      // carry already said.
      here++
      there++
    } else {
      // THE SAME PATH, DIFFERENT OBJECTS. The face decides for a BODY — a
      // `.md` whose prose changed and whose face did not is not a file whose
      // references moved (its links and tags ARE the face). An OUTLINE is
      // different: the index files its RECORDS, and the face is the records'
      // links DEDUPED PER ADDRESS — so a record gaining a `see` an existing
      // face already lists, or the same-title duplicate case, changes the
      // index's entries without changing the face at all. The decode cache
      // hands INCOMPUTED bytes back as the very same record objects, so the
      // two revisions' `nodes` arrays differ by identity exactly when a record
      // changed, at no comparison cost; only a plain equality would be a walk.
      // Each side's records are read ONCE here and handed to the folds below.
      const faces = sameFace(one, other)
      const before = recordsIn(one)
      const after = recordsIn(other)
      const records = before !== undefined && after !== undefined && before !== after
      if (!faces || records) {
        left(one, before)
        joined(other, after)
      }
      here++
      there++
    }
  }
  for (; here < was.length; here++) left(was[here] as Document)
  for (; there < now.length; there++) joined(now[there] as Document)
  return { touched, departing, arriving }
}