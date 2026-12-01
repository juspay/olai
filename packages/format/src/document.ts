/**
 * WHAT ONE FILE OF A SERVED DIRECTORY IS.
 *
 * The type this whole arc exists to make
 * (https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/first-class-documents.md, ruled 2026-08-19). Before it,
 * a served directory held two wildly unequal things: a `Node` — id, position,
 * title, marks, date, edges, props — and a document, which was `{file, text}`.
 * No id, no title, no edges. The root cause was one sentence: **a document had
 * no addressable identity below the file, so everything keyed on ids excluded
 * it by construction** — which is why graph view drew no `.md`, search walked
 * past every body, and each fix patched one feature while the next one started
 * node-only again.
 *
 * So the fix is not parity feature by feature. It is a type whose SHAPE makes
 * the node-only version unwritable:
 *
 * ```
 * data Document = Outline  Face [Node]
 *              | Markdown Face Text Bytes [Slug]
 *              | Unkept   Kind Holds Face
 * ```
 *
 * A sum of products, no nullable fields, no downcasting. Every arm carries the
 * same {@link Face} — a path, a title, the addresses it points at, the tags it
 * writes — and all of it is TOTAL. There is no `Maybe` to branch on, which is
 * exactly what makes "handle the nodes, skip the rest" stop being the shortest
 * way to write a feature.
 *
 * ## Nodes did not become documents
 *
 * They became the SUBSTRUCTURE OF ONE ARM. `Node` keeps every field it ever
 * had (`./node.ts`); what changed is its standing — part of an outline
 * document rather than a peer of documents. The set no longer serves a `nodes`
 * collection beside a `documents` one, so a feature has no node-only list to
 * import: the nodes are reachable, through the outline they are written in.
 *
 * ## Three arms, over the six kinds the registry claims
 *
 * Discriminated on `kind`, which is `./kinds.ts`'s own word for the file. A
 * kind added to that table is a compile error at every `Record` and every
 * exhaustive match in the tree, which is the enforcement this replaces a
 * review comment with.
 *
 * THE ARMS ARE SHAPES AND THE TAGS ARE KINDS, which is what the viewers made
 * visible: rows whose content is not kept share the {@link Unkept} arm.
 * The `kind` field is the claiming row's id. The structural discriminants
 * are `holds` and `kept`, so another row can hold nodes or text without any
 * consumer learning its name. Constructors take the Claims snapshot that
 * admitted the file and carry those facts onto the value.
 *
 * {@link Unkept} is the arm with nothing but a face, and its emptiness is a
 * decision recorded rather than a gap: those four are the files olai only ever
 * SHOWS, so the set keeps their paths and not their bytes (`./kinds.ts`'s
 * `kept`, which owns that argument). One points at nothing and tags nothing
 * because nothing here has read it — which is honest, and is not the same claim
 * as "it holds no links".
 *
 * ## The face is DERIVED, and this is where
 *
 * Nothing in the format changed on disk. A `.md` still has no record to write
 * a title on, so its title is the first line its reading reports
 * (`@olai/prose`'s `read.ts`); its links are where its `[…](…)` land, read by
 * {@link ./references/written.ts}'s `readAddresses`; its tags are the `#topic`
 * and `@person` in its prose, read by the same walk that reads a note's; its
 * elements are the slugs of its headings. Those were four derivations
 * scattered across two packages, called by whoever remembered them (the whole
 * of the browser's link rewriting was one, and the browser had a `preview.ts`
 * of its own). They are FIELDS now, which is the whole difference: a consumer
 * cannot forget to call a field.
 *
 * **...and one field that is not derived at all.** `props` is a `.md`'s YAML
 * frontmatter, read by {@link ./frontmatter.ts} — the document's own authored
 * record, and the half of the brainstorm's "later" this round took. It is
 * PROPERTIES and not a record: `prop:agent=claude-opus` selects a document the
 * way it selects a node, through one `propKeyOf`, while `is:done`, `has:date`
 * and `date:today` still select no document at all. There is nowhere on a
 * `.md` for a MARK or a DAY — a document with one would have to appear on the
 * day page, the agenda and the calendar, all three of which read a node — so
 * that half stays the honest nothing it was, and stays named rather than
 * quietly patched.
 *
 * ## Where the face is BUILT, and why it is not here
 *
 * Once per file per change, at the DECODE — `@olai/ops`' codec, which is the
 * one place a file's bytes become a value and the one place the store caches
 * by content stamp. Not at {@link ./set.ts}'s `assemble`, which runs over every
 * file of the directory on every revision: a face built there would re-walk the
 * whole corpus's prose for each keystroke, which is precisely the cost the
 * patched derivation was built to stop paying
 * (https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/model-indices.md). So the constructors below are what a decode calls, and
 * `assemble` only collects what they made.
 */

import { Schema } from "effect"

import type { Read } from "@olai/prose/read.ts"
import { Slug } from "@olai/prose/slug.ts"
import { Tag } from "@olai/prose/tags.ts"
import { Address, addressOf, DocumentPath, printAddress } from "./address.ts"
import { Custom } from "./custom.ts"
import { writtenTags } from "./derive.ts"
import { frontmatterIn, matterTags } from "./frontmatter.ts"
import { readAddresses, recordLinks, namedLinks } from "./references/written.ts"
import { keepBodyRead, recordRead } from "./kept.ts"
import { fileKind, type Claims, stemOf } from "./kinds.ts"
import { isMirror, Located } from "./node.ts"

/** A link the index files by the NAME it looks up, on the wire: a wikilink's
 *  target and its `#` parts, never joined into one string (`@olai/prose`'s
 *  `wikilink.ts`) — or a relative standard link's, its target the path it
 *  writes and `written` the address as written, which is looked up by that
 *  name when the path names no file (`./links/standard.ts`). */
export const NamedLink = Schema.Struct({
  target: Schema.String,
  fragments: Schema.Array(Schema.String),
  written: Schema.optionalKey(Schema.String),
})
export type NamedLink = typeof NamedLink.Type

/**
 * WHAT EVERY DOCUMENT HAS, whichever kind it is — the fields a feature is
 * handed when it asks the set for one.
 *
 * Total, all four of them, and that totality is the design rather than a
 * convenience: a feature that had to ask "does this kind have a title" would be
 * a feature with a node-shaped path and a document-shaped path, which is the
 * shape every parity hole in this app was.
 *
 * They are spread into each arm rather than nested under a `face` field. A
 * nested one would read better in this file and worse in all of the fifty that
 * consume it — `document.face.title` beside `document.nodes` puts a reader in
 * front of a question the model does not have, which is which half of a
 * document a fact is about.
 */
export const Face = Schema.Struct({
  /** Its identity: where it is, relative to the served root. The one thing
   *  every kind has had all along, and the only thing a shown file has. */
  path: DocumentPath,
  /** What it is CALLED. An outline is called by its filename; a markdown
   *  document by its first non-empty line, heading marks off, since that is the
   *  closest thing a `.md` has to a name — and by its filename when the body
   *  has nothing to say, so a title is never blank on screen. */
  title: Schema.String,
  /** Every address its content points at, in the order it writes them and never
   *  twice — a `see`, a link in a note, a link in a body.
   *  This is the forward half of the graph; a page that shows who points AT
   *  something reads it backwards (`./references/referring.ts`). */
  links: Schema.Array(Address),
  /** The tags it writes, as written — both sigils, `#topic` and `@person`,
   *  which are two namespaces over one alphabet (`./derive.ts`): its prose's,
   *  and for a Markdown document, those its `tags:` property names. */
  tags: Schema.Array(Tag),
  /** The links its prose writes that the reading looks up by NAME — each
   *  wikilink, and every relative standard link as the name its path spells,
   *  carrying the address it was written with ({@link NamedLink},
   *  `./references/written.ts`'s `namedLinks`) — never twice; absent when it
   *  writes none. Names rather than addresses, because which file a name
   *  finds moves with the directory (`./links/wikilink.ts`,
   *  `./links/standard.ts`); the reading resolves them when it reads. */
  named: Schema.optionalKey(Schema.Array(NamedLink)),
  /**
   * The named facts the file writes ABOUT ITSELF — a `.md`'s YAML frontmatter,
   * read by {@link ./frontmatter.ts} and answered by `prop:` in the query
   * grammar exactly as a record's `custom` map is.
   *
   * TOTAL like the other four, and empty for the five kinds that write none: an
   * outline's records carry their own properties (a file is not one of its
   * nodes), and the other four are the files olai only ever shows. Empty
   * because NOTHING WROTE ONE, which is the same honest sentence the unkept
   * arm's empty `links` and `tags` already say, and not a slot waiting to be
   * filled in.
   *
   * `Custom` and not a type of its own: a document's properties ARE a record's
   * properties — one open namespace, no key given a meaning by olai, text or a
   * list of it — so one `propKeyOf` answers both (`./filter.ts`) and one
   * drawer draws both. The FIELD is named for what a reader calls them, which
   * is what the operator is spelled; `custom` is the record's word for the one
   * open field beside its closed ones, and a `.md` has no closed fields for
   * these to be custom relative to.
   *
   * They are PROPERTIES and not a record. A `date:` here is a property named
   * "date" and not the journal's day, and a `done:` is a property and not a
   * mark. ONE KEY SAYS MORE: a `tags:` is a property AND the document's tags,
   * beside the ones its prose writes with a sign, because Obsidian files a
   * note's tags there (`./frontmatter.ts`'s `matterTags`). `./frontmatter.ts`'s
   * header argues both rulings; the short of the first is that a document
   * carrying a real date would have to appear on the day page, the agenda and
   * the calendar, all three of which read a NODE.
   */
  props: Custom,
})
export type Face = typeof Face.Type

/**
 * A document source's HEAD — its path and its title — the only two facts
 * about a referring document that the reference reading's consumers read
 * (`./references/referring.ts`'s `Reference`). The full {@link Face} travels on the
 * pointing index, which is a read-side structure; the WIRE carries this
 * projection so that a `Reference` cannot grow a consumer that reaches for a
 * body-only half of a face (`links`, `tags`, `props`) it was never sent.
 */
export interface FaceHead {
  readonly path: DocumentPath
  readonly title: string
}

/**
 * A document's face, on its own — what is known about a file once its CONTENT
 * is set aside.
 *
 * It exists for the WIRE, and for one reason that is worth stating rather than
 * inferring: a body does not travel with the set. A directory of thousands of
 * `.md` files publishes its bodies one key at a time, read by whoever is
 * showing one (`@olai/surface`), so a browser that had only the collection
 * would know a document's PATH and nothing else about it — which is exactly the
 * position every feature was in before this arc, one layer out. The face is the
 * cheap half: a title, the addresses it points at, the tags it writes, the
 * properties its frontmatter holds. It rides on the entries that already
 * travel per file, and it is what lets a palette row carry a name, a
 * document's page draw its record and say who points at it, without fetching a
 * word of prose.
 *
 * A PROJECTION and not a second type: every arm below IS one of these plus its
 * content, so what crosses the wire is a value this module made and not a shape
 * somebody assembled to match it.
 *
 * ONE FACE PER DOCUMENT, by identity, and that is a promise rather than a
 * cache: the references table files a file's entries in TWO passes — the
 * links, fields and tags, and then the property values, which cannot be read
 * until the declarations are ({@link ./references/pointing.ts}) — and an entry each pass
 * made would otherwise carry its own copy of one file's face. The table's
 * header says a document's every entry points at ONE face object; this is
 * where that is true. A `WeakMap` for the reason every other table keyed by a
 * value of this package is one: a document nobody kept takes its entry with
 * it, and a decode that hands the same bytes back as the same object
 * ({@link ./set.ts}) hands back the same face with them.
 */
const FACES = new WeakMap<Document, Face>()

export const faceOf = (document: Document): Face => {
  const held = FACES.get(document)
  if (held !== undefined) return held
  const { path, title, links, tags, props, named } = document
  const face: Face = {
    path,
    title,
    links,
    tags,
    props,
    ...(named === undefined ? {} : { named }),
  }
  FACES.set(document, face)
  return face
}

/**
 * A `.olai`: the records this app is about, and the face they add up to.
 *
 * `nodes` is the tree exactly as it always was — ids, positions, marks, dates,
 * edges, props, every field of {@link ./node.ts} — carried as {@link Located},
 * which is the record WITH the file and line it was read at. That the file is
 * on every record and again on this document is not a fact stored twice: the
 * records are the ones `assemble` collected, and the walks that read them
 * (`./derive.ts`, `./patch.ts`) are keyed on what the record says about itself.
 */
export const Outline = Schema.Struct({
  kind: Schema.String,
  holds: Schema.Literal("nodes"),
  ...Face.fields,
  nodes: Schema.Array(Located),
})
export type Outline = typeof Outline.Type

/**
 * A `.md`: prose, verbatim, and what can be read out of it.
 *
 * `body` is the text as it is on disk — markdown is interpreted at view time,
 * so nothing here has parsed it. It is IN the set for the reason a note's
 * `desc` is on the record: it is read by the same probe, cached against the
 * same stamp and published in the same revision as every outline, so an edit
 * reaches an open page through the machinery that was already there and there
 * is one answer to what the directory says right now.
 *
 * `bytes` is what the body WEIGHS as UTF-8 — remembered here at decode so a
 * listing does not re-encode every served `.md` to report a size
 * (`markdown_index`, `@olai/ops`' `query.ts`). {@link ./references/written.ts}'s
 * `bytesOf` is how it is measured; this is that answer given a field.
 *
 * `headings` is what makes a document ADDRESSABLE BELOW THE FILE, which is the
 * sentence the whole arc turns on: the slugs of its headings, in document
 * order, deduped the way the page that draws them dedupes (`./slug.ts`). They
 * are what `README.md#install` names.
 */
export const Markdown = Schema.Struct({
  kind: Schema.String,
  holds: Schema.Literal("text"),
  kept: Schema.Literal(true),
  /**
   * PRESENT ON A BODY NOTHING READS, and absent on prose — the claim's own
   * `opaque` ({@link ./kinds.ts}) carried onto the value, so a reader asks the
   * document in hand rather than the table that admitted it.
   *
   * It is ONE SPELLING (`true` or nothing) rather than a boolean, because
   * `false` and absent would be two ways to write "this is prose" on a value
   * fifty consumers narrow on — and the predicates below would then have to
   * agree about which of the two they meant.
   *
   * A document carrying it has the four derived fields of the face EMPTY and
   * its `title` is the filename: not because a plugin's half points nowhere,
   * but because nothing has read it for links, and that is the same honest
   * sentence {@link Unkept}'s emptiness says one arm down. What it does carry
   * is the half of this arm that is about storage — `body` and `bytes` — which
   * is exactly what `kept` always meant.
   */
  opaque: Schema.optionalKey(Schema.Literal(true)),
  ...Face.fields,
  body: Schema.String,
  /**
   * The body's size in UTF-8 bytes. Total, like the rest of the face: an empty
   * document weighs nothing, and a listing that had to re-derive this from
   * `body` would be the cost this field exists to stop paying.
   */
  bytes: Schema.Int,
  headings: Schema.Array(Slug),
})
export type Markdown = typeof Markdown.Type

/**
 * A file olai only ever SHOWS: a saved `.html`, a `.csv` table, a picture, a
 * `.pdf` — sitting in the vault with everything else.
 *
 * A FACE AND NOTHING ELSE, and the emptiness is `./kinds.ts`'s `kept: false`
 * showing through: nothing validates one, no op writes one, and a vault of
 * saved pages and pictures made their bodies the largest thing in the process.
 * So the set holds the path — which is all a declared `doc` property is checked
 * against — and the content is read, or fetched, when a reader opens it and
 * kept by nobody (`@olai/server`'s `bodies.ts` for the ones this process can
 * read, the media route for the ones the browser fetches itself).
 *
 * Its `links` and `tags` are therefore EMPTY BECAUSE NOTHING READ IT, not
 * because a saved page points nowhere. The distinction matters the day the
 * graph is drawn: a `.html` is a vertex with no edges out of it, and it is one
 * for a reason a reader can be told.
 *
 * IT IS NAMED FOR `kept` AND NOT FOR "SHOWN", which is the reader's word for
 * these four and the word this docstring spends: `Shown` is taken, one package
 * layer up, for what one PAGE shows (`./page.ts`), and one word for two things
 * in one repository is the ambiguity the registry already refused for
 * "hypertext". The storage fact is the honest second name — this arm is exactly
 * the bodied files `unkept` answers `true` for — and it is the fact the arm's
 * emptiness comes from.
 *
 * ONE ARM FOR UNKEPT CONTENT. `kind` carries the registered row id and
 * `holds` distinguishes text from bytes. This schema checks structure only;
 * `unkept(claims, path)` in `kinds.ts` asks the current table whether a path
 * belongs here. A new unkept row needs no member added to this schema.
 */
export const Unkept = Schema.Struct({
  kind: Schema.String,
  holds: Schema.Literals(["text", "bytes"]),
  kept: Schema.Literal(false),
  ...Face.fields,
})
export type Unkept = typeof Unkept.Type

/** The three content shapes, independent of the registered kind ids. */
export const Document = Schema.Union([Outline, Markdown, Unkept])
export type Document = typeof Document.Type

/**
 * The document a parsed outline amounts to — {@link ./parse.ts}'s answer, once
 * its records are in hand.
 *
 * ONE WALK of the records for the whole face, and it is the only walk of the
 * corpus's prose this arc adds: a decode already read every line of the file to
 * get here, and this reads what those lines SAY. The nodes are handed straight
 * through.
 *
 * EVERY RECORD MUST ALREADY BE READ (`./kept.ts`): this is a fold over what
 * the texts say, not a reading of them, so it imports no parser and a browser
 * may carry it. The door that reads a file's records and then folds them is
 * `./read.ts`'s `readOutline`, which is what the store's decode calls; the
 * only caller that reaches this one directly is the empty outline an
 * unreadable file leaves behind (`./set.ts`), which has no records at all.
 */
export const outlineDocument = (
  claims: Claims,
  file: string,
  nodes: ReadonlyArray<Located>,
): Outline => {
  const links: Array<Address> = []
  const tags: Array<Tag> = []
  const seen = new Set<string>()
  const written = new Set<string>()
  // Written and compared, because a canonical spelling is what the grammar
  // promises and re-deriving a key here would be a second answer to it.
  const add = (address: Address | null): void => {
    if (address === null) return
    const key = printAddress(address)
    if (seen.has(key)) return
    seen.add(key)
    links.push(address)
  }
  const reads: Array<Read> = []
  for (const located of nodes) {
    for (const address of recordLinks(claims, located)) add(address)
    if (isMirror(located.node)) continue
    for (const tag of writtenTags(located.node)) {
      if (written.has(tag)) continue
      written.add(tag)
      tags.push(tag)
    }
    const said = recordRead(located.node)
    reads.push(said.title)
    if (said.desc !== null) reads.push(said.desc)
  }
  const named = namedLinks(reads)
  return {
    kind: fileKind(claims, file) ?? (() => { throw new Error(`unclaimed outline: ${file}`) })(),
    holds: "nodes",
    path: pathOf(file),
    // The FILENAME, which is what an outline has always been called: every
    // sidebar entry, every breadcrumb and every commit subject already spells
    // the stem, and this is that answer given a field rather than re-derived
    // per drawing.
    title: stemOf(claims, file),
    links,
    tags,
    ...(named.length === 0 ? {} : { named }),
    // A FILE writes no properties of its own here: an outline's named facts
    // are on its records, where `outlines_prop` puts them, and a `.olai` has no
    // frontmatter to read. Empty because nothing wrote one, which is the same
    // sentence the unkept arm's empty `links` says.
    props: {},
    nodes,
  }
}

/** One encoder for the process, because `bytesOf` is the definition of a
 *  document's weight and constructing one per call is the only avoidable cost
 *  here. Paid at decode ({@link bodiedDocument}), not per
 *  listing. */
const UTF8 = new TextEncoder()

/**
 * What a document's text WEIGHS, in bytes, as UTF-8 on disk.
 *
 * Counted where the face's `title` is taken ({@link bodiedFace}) because it is
 * the same kind of fact — what a listing can say about a document without
 * handing its text over, and what a caller decides from whether to ask for the
 * whole of it.
 *
 * BYTES rather than `text.length`, which is UTF-16 units and would report a
 * different number than every other tool a person has for the same file. This
 * was fifteen lines of code-unit arithmetic — the same count without the
 * transient buffer — and the buffer is the better trade: a surrogate-pair
 * branch and a lone-surrogate rule are exactly the kind of thing that is
 * subtly wrong for years, and `TextEncoder` is the runtime's own answer.
 * `Buffer.byteLength` is the other one-liner and is not available to this
 * package, which runs in a browser as readily as in a server.
 *
 * IT MEASURES THE TEXT, not the file, and those part company for a `.md`
 * that is not valid UTF-8: the store decodes leniently, so bytes it could not
 * read are already replacement characters by the time this counts them, and
 * the answer can exceed the file's size on disk. That is the RIGHT number for
 * what this field is for — it matches the text `markdown_read` hands over and
 * the text `markdown_write`'s `was` is compared against.
 *
 * PAID AT DECODE. {@link bodiedDocument} remembers the
 * answer on the document, so a listing is O(documents) rather than O(the bytes
 * of every served `.md`). This function stays the definition of the number —
 * the listing's test holds the remembered field to a recompute from the body,
 * including over multi-byte UTF-8, which is the case a UTF-16-unit count would
 * silently get wrong.
 */
export const bytesOf = (text: string): number => UTF8.encode(text).length

/**
 * The document a BODIED file amounts to — a `.md` with its text, or a `.html`
 * with only its path.
 *
 * WHICH ARM is the registry's answer and not the caller's: a caller that picked
 * would be a second reading of `./kinds.ts`'s table, free to disagree with the
 * one that decided the file was bodied in the first place. `text` for an
 * UNKEPT file is therefore DROPPED rather than refused — the set does not keep that
 * body, and a caller holding one is a caller who read a file this arm has
 * nothing to store it in.
 *
 * `null` is what a decode that keeps no body hands over, and an unreadable
 * file arrives as an empty one ({@link ./set.ts}'s `assemble` says why): a
 * document the set holds a place for and no content.
 *
 * HOW THE PROSE IS READ IS THE CALLER'S, and that is what keeps this module
 * parser-free. `prose` is asked for the reading of the one arm that has one —
 * so a `.ts` half, whose body is code, is never read at all, and the empty
 * place an unreadable file leaves needs no parser to make. `./read.ts`'s
 * `bodiedDocument` is the arm that passes the real one, and it is the name
 * every caller outside this package uses.
 */
export const bodiedFace = (
  claims: Claims,
  file: string,
  text: string | null,
  prose: (body: string) => Read,
): Markdown | Unkept => {
  const path = pathOf(file)
  const kind = fileKind(claims, file)
  const claim = kind === null ? undefined : claims.byKind.get(kind)
  if (claim === undefined || claim.holds === "nodes") throw new Error(`not a claimed body: ${file}`)
  if (!claim.kept) {
    return { kind: claim.kind, holds: claim.holds, kept: false, path, title: stemOf(claims, file), links: [], tags: [], props: {} }
  }
  if (claim.holds !== "text") throw new Error(`cannot retain binary content: ${file}`)
  const body = text ?? ""
  // A BODY NOTHING READS — the claim's `opaque` ({@link ./kinds.ts}), which is
  // the one row in the table whose text is code. It is an ARM and not four
  // fields left empty afterwards, for the reason the unkept arm above is one:
  // the walks are what cost, and the honest answer here is that none of them
  // was run. A plugin's half carries the half of this arm that `kept` always
  // meant — the bytes, so a write gate may refuse to overwrite what it has not
  // seen and a page may draw the source — and a face whose `title` is the
  // filename the sidebar and the Commit panel already draw it by.
  if (claim.opaque === true) {
    return {
      kind: claim.kind,
      holds: "text",
      kept: true,
      opaque: true,
      path,
      title: stemOf(claims, file),
      links: [],
      tags: [],
      props: {},
      body,
      bytes: bytesOf(body),
      headings: [],
    }
  }
  // THE PROSE, READ ONCE — the body with any frontmatter taken off, through
  // the one parser, and the reading kept beside the document (`./kept.ts`). Every
  // field of the face below that comes from the prose is read off it, and so
  // is everything a later reader asks of the body — its dead links, its
  // references.
  const said = prose(body)
  const props = frontmatterIn(body)
  const named = namedLinks([said])
  return keepBodyRead({
    kind: claim.kind,
    holds: "text",
    kept: true,
    path,
    // The first line's words, and the FILENAME when there are none — an empty
    // document and one that opens with a picture both have a name on screen,
    // and the name they have is the one the sidebar already draws.
    title: said.firstLine || stemOf(claims, file),
    links: readAddresses(claims, file, said),
    // The tags its `tags:` property names, then the ones its prose writes,
    // each once (`./frontmatter.ts`'s `matterTags`).
    tags: taggedBy(props, said.tags),
    ...(named.length === 0 ? {} : { named }),
    // The record a document is allowed to write about itself, and the one
    // field of this face that is not derived from prose at all.
    props,
    body,
    // THE WEIGHT, ONCE — `bytesOf` is the definition of the number a listing
    // reports, and calling it here (cached with the decode) is what makes a
    // listing O(documents) rather than O(the bytes of every served `.md`).
    bytes: bytesOf(body),
    headings: said.headings.flatMap((heading) => heading.slug === null ? [] : [heading.slug]),
  } satisfies Markdown, said)
}

/** A document's tags: the ones its `tags:` property names, then the ones its
 *  prose writes, each once. */
const taggedBy = (props: Custom, written: ReadonlyArray<Tag>): ReadonlyArray<Tag> => {
  const named = matterTags(props)
  if (named.length === 0) return written
  const seen = new Set(named.map(String))
  return [...named, ...written.filter((tag) => !seen.has(String(tag)))]
}

/**
 * The body of a document, or `null` for a kind that keeps none.
 *
 * The one question the wire asks of this sum — a published entry carries a
 * document's text, and `null` means "served, and its body is not here"
 * (`@olai/surface`'s `projection.ts`, which has the argument). It is a function
 * rather than a field so that the arms stay honest: an unkept file has no
 * `body` to be `null`, it has no body.
 *
 * IT ASKS THE STORAGE QUESTION ({@link isKeptText}) and not the prose one: a
 * plugin's half is a body this revision carries, so a wire that answered
 * `null` for it would be publishing a file the set holds the text of and
 * telling every reader it holds nothing.
 */
export const bodyOf = (document: Document): string | null =>
  isKeptText(document) ? document.body : null

/** Whether a document is an outline — the narrowing every reader of the nodes
 *  goes through, named once rather than spelled as a `kind` test wherever it is
 *  wanted (`isMirror`, `./node.ts`, is the same move one level down). */
export const isOutline = (document: Document): document is Outline =>
  document.holds === "nodes"

/** ...and its complement, which is the other half of the same narrowing: every
 *  file the set keeps a body SLOT for, whether or not it keeps the bytes. Named
 *  beside {@link isOutline} rather than spelled as an inline `kind` test at each
 *  of its two askers — the LIST of them ({@link ./set.ts}'s `bodiedIn`) and the
 *  ONE-FILE question a projection asks of a path it was handed (`@olai/server`'s
 *  `@olai/surface`'s `projection.ts`) — because a list and a membership test that came to disagree
 *  would be a collection whose keys and whose deltas were about different files. */
export const isBodied = (document: Document): document is Markdown | Unkept =>
  document.holds !== "nodes"

/**
 * ...and the SECOND of the two body questions: a file whose TEXT THIS SET
 * KEEPS — a `.md`, a plugin's half, never a `.html` and never a picture.
 *
 * It is the storage question, asked of a path somebody already holds: has this
 * revision got the bytes. Every door that is about the bytes asks it — what a
 * write gate may overwrite and what an undo may put back ({@link ./set.ts}'s
 * `markdownAt`), what the wire publishes as a body ({@link bodyOf}), what a
 * folder reader reads its own source out of (`@olai/vault-plugins`).
 *
 * {@link isMarkdown} below is the OTHER half of what `kept` used to answer
 * alone, and the two are deliberately not one function any more: `kept` says
 * the body travelled and says nothing about what is in it.
 */
export const isKeptText = (document: Document): document is Markdown =>
  document.holds === "text" && document.kept

/**
 * ...and the NARROWEST: PROSE — a body this app reads, with a first line for a
 * title, `#topic`s for tags, links and frontmatter.
 *
 * What a declared `doc` property may point at, what `markdown_index` lists,
 * what the search grammar folds a body for and what a tag vocabulary is drawn
 * from. A kept body is not enough to be one ({@link isKeptText}): a plugin's
 * half is TypeScript, and reading an import line as a title put two documents
 * per plugin into every list a person can reach. The claim says which
 * ({@link ./kinds.ts}'s `opaque`), carried onto the value by
 * {@link bodiedDocument}, so this is a field test and not a second reading of
 * the table.
 *
 * TWO ASKERS, and they have to agree: the LIST of them ({@link ./set.ts}'s
 * `markdownIn`, which {@link ./rules.ts}'s `markdownPaths` is the fence over)
 * and the incremental validator's door, which holds the paths it carried
 * against the ones the set actually holds ({@link ./incremental.ts}) — a LIST
 * and a MEMBERSHIP TEST that came to disagree would be a carry checked against
 * a different question from the one it answers, which is {@link isBodied}'s
 * own reason for existing.
 */
export const isMarkdown = (document: Document): document is Markdown =>
  document.holds === "text" && document.kept && document.opaque !== true

/** ...and the complement of that last clause on its own, for the one reader
 *  that needs to SKIP a body rather than narrow to one: the search's document
 *  matcher walks every bodied file the set holds — a `.html` and a `.csv`
 *  answer by their path and their title — and a half must be out of that walk
 *  entirely rather than merely folding to nothing, since its path and its stem
 *  would still match a word somebody typed ({@link ./filter.ts}). */
export const isOpaque = (document: Document): boolean =>
  document.holds === "text" && document.kept && document.opaque === true

/** The path, BRANDED — a value this module has judged by the one thing that
 *  makes a path nameable, which is the registry claiming its suffix. Every
 *  caller here got its `file` from a directory walk that matched on exactly
 *  that (`@olai/ops`' codec's `match`), so this is the verdict already reached
 *  said in the type. */
const pathOf = (file: string): DocumentPath => file as DocumentPath

/**
 * WHETHER TWO REVISIONS OF ONE FILE SAY THE SAME THING ABOUT IT — the face's
 * own equivalence, derived from the schema rather than written out.
 *
 * Derived, so a field added to {@link Face} is compared without anybody
 * remembering to compare it — `samePageReading`'s reason (`./page.ts`), one
 * layer down and for a value the wire carries per served file.
 *
 * TWO CALLERS, and they ask it of the same pair for the same reason. The tape
 * holds two revisions' served files to it, so that a `.md` whose BODY changed
 * and whose face did not is not a reason to redraw every open page
 * (`./tape.ts`); and the links index carries a file's entries across a revision
 * exactly when this answers `true` (`./references/pointing.ts`). A second spelling would
 * be two answers to "did this file move" inside one revision — one deciding
 * whether an answer stands and the other deciding what it would say.
 */
export const sameFace: (a: Face, b: Face) => boolean = Schema.toEquivalence(Face)
