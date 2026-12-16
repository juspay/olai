/**
 * THE LINKS INDEX, HELD TO THE WALK IT REPLACED — the reference arm, the
 * corpora that move links, and the addresses to ask about.
 *
 * `./pointing.ts` is an INDEX where the reverse reading was a scan, and the
 * claim it makes is an equivalence: the same referrers, in the same order, for
 * every address, at every revision. So what holds it is a differential and not
 * a table of expectations, which is the arrangement `../patch.ts` has with
 * `derive` one value over.
 *
 * TWO ARMS AND ONE COPY OF EACH. The reference arm below is the walk as it
 * STOOD before `perf-doc-backlinks-index`, written out once and read by the
 * differential (`./pointing.test.ts`) and by the benchmark
 * (`./pointing.bench.ts`) alike — `../fixtures.testlib.ts`'s own argument for
 * keeping the deleted day walks in one place, and it matters more here: two
 * reconstructions of one deleted scan could disagree, and then the ratio the
 * bench printed would be about the difference between them while the property
 * test went on passing against the other one.
 *
 * IT IS AN ORACLE AND NOT LEGACY, which is the line the no-legacy law draws:
 * nothing that ships calls any of it, and nothing here is in the package's
 * exports.
 *
 * WHAT THE CORPORA ARE FOR is the other half. `../corpora.testlib.ts` writes the
 * awkward sets the patcher is held to and writes no LINK at all — no `[…](…)`
 * in a title or a note, no markdown body with anything in it — because
 * the derivation it is about reads none of them. This index reads nothing else,
 * so it needs corpora of its own, and they are grown against the write shapes
 * that MOVE a link: a title that carries one, a note that carries one, a `see`,
 * a document body rewritten, a file RENAMED that other
 * files' links name, and a file deleted.
 *
 * Nothing here has tests of its own — it is a helper module, not a suite, and
 * `bun test` collects only `*.test.ts`.
 */
import { TEST_CLAIMS } from "@olai/format/testlib"
import { type Address, addressOf } from "../address.ts"
import type { Reference, Way } from "./referring.ts"
import type { Derived } from "../derive.ts"
import { type Document, type Face, faceOf, type FaceHead } from "../document.ts"
import { readAddresses, recordLinks, recordNamedLinks } from "./written.ts"
import { recordRead } from "../kept.ts"
import { seeded } from "../fixtures.testlib.ts"
import { fileKind, stemOf } from "../kinds.ts"
import { isMirror, isPutAway, isRegular, type Located } from "../node.ts"
import type { OutlineSet } from "../set.ts"
import type { Names } from "../links/names.ts"
import { nameAddress } from "../links/landing.ts"
import type { NamedLink } from "../document.ts"

// ── the reading as it STOOD, before the links index ────────────────────

/**
 * WHO POINTS AT AN ADDRESS, by WALKING every face of the directory — the
 * {@link Reference} reading of `packages/format/src/references/referring.ts` as it is
 * defined here, verified by hand against the index at every revision.
 *
 * The node arm asks EVERY way the node is named — the `@` prose half and the
 * `#` half of the index — so the scan has to read the body's own tags and
 * links, and each record's `see`, links and `@` tags, exactly as
 * `contributionsOf` files them; and a reference to a PLACEMENT of the node is
 * a reference to the node ({@link referencesOf}'s mirrors rule), so the scan
 * asks the node AND every placement standing for it. The document, heading
 * and row arms ask only about links, which is what the index files under
 * those keys.
 *
 * WIKILINKS ARE RESOLVED HERE TOO, by the one rule (`../links/wikilink.ts`)
 * against the revision's membership: every name every file writes, walked.
 * A link to a ROW (`house.olai#kitchen`, either way it is written) is a
 * reference to the node in it, at the file that holds the node.
 *
 * THIS IS THE COST the roadmap node named: every link of every file, tested
 * per revision, per tab sitting on any page with a body. It is kept because
 * the index's answer is defined as being this one.
 */
export const scannedReferrers = (
  address: Address,
  faces: ReadonlyArray<Face>,
  derived: Pick<Derived, "byFile">,
  names: Names,
): ReadonlyArray<Reference> => {
  const wikis = (from: string, written: ReadonlyArray<NamedLink>): ReadonlyArray<Address> =>
    written.flatMap((link) => nameAddress(names, TEST_CLAIMS, from, link) ?? [])
  /** Ways merged per source, in the reading's own order. */
  const found = new Map<object, { source: Reference["source"]; ways: Set<Way> }>()
  const add = (source: Reference["source"], ...ways: ReadonlyArray<Way>): void => {
    const key: object = source
    const held = found.get(key)
    if (held === undefined) found.set(key, { source, ways: new Set(ways) })
    else for (const way of ways) held.ways.add(way)
  }
  if (address.kind === "node") {
    // THE MIRRORS RULE: a reference to a placement of this node is a
    // reference to this node.
    const mirrors = mirrorsOf(address.id, faces, derived)
    const asked = new Set([address.id, ...mirrors])
    const holders = holdersOf(faces, derived)
    /** The files that draw a row for an asked id: the one holding it, and —
     *  for the node itself — each one holding a placement of it, since a page
     *  lands on the first row that shows the id, mirror or not. */
    const drawers = (id: string): ReadonlyArray<string | undefined> =>
      id === address.id ? [holders.get(id), ...mirrors.map((one) => holders.get(one))] : [holders.get(id)]
    /** Whether a link names one of the asked ids: bare, or as a row in a file
     *  that draws it. */
    const naming = (link: Address): boolean =>
      (link.kind === "node" && asked.has(link.id)) ||
      (link.kind === "row" && asked.has(link.id) && drawers(link.id).includes(link.path))
    for (const face of faces) {
      if (isPutAway(TEST_CLAIMS, face.path)) continue
      const records = derived.byFile.get(face.path)
      if (records === undefined) {
        // A BODY: its prose names the node with a link or an `@`.
        const ways = bodyWays(face, asked, naming, wikis(face.path, face.named ?? []))
        if (ways.length > 0) add(headOf(face), ...ways)
        continue
      }
      for (const located of records) {
        if (!isRegular(located) || located.node.id === address.id) continue
        const ways = recordWays(located, asked, naming, wikis(located.file, recordNamedLinks(located)))
        if (ways.length > 0) add(located, ...ways)
      }
    }
  } else {
    const here = address.path
    const points = (link: Address): boolean => {
      if (link.kind === "node" || link.path !== here) return false
      if (address.kind === "heading") return link.kind === "heading" && link.slug === address.slug
      if (address.kind === "row") return link.kind === "row" && link.id === address.id
      return true
    }
    for (const face of faces) {
      if (face.path === here || isPutAway(TEST_CLAIMS, face.path)) continue
      // The face is every link its file writes, so a file whose face names
      // nothing here holds no record that does.
      if (!face.links.some(points) && !wikis(face.path, face.named ?? []).some(points)) continue
      const records = derived.byFile.get(face.path)
      if (records === undefined) {
        add(headOf(face), "link")
        continue
      }
      for (const located of records) {
        if (!isRegular(located)) continue
        if (!recordLinks(TEST_CLAIMS, located).some(points) && !wikis(located.file, recordNamedLinks(located)).some(points)) continue
        add(located, "link")
      }
    }
  }
  return [...found.values()].map(({ source, ways }) => ({
    source,
    ways: ["see", "mention", "link"].filter((way) => ways.has(way as Way)) as ReadonlyArray<Way>,
  }))
}

/** Which file holds each id — the first record to claim it, in path order,
 *  which is the claim the derivation keeps. */
const holdersOf = (faces: ReadonlyArray<Face>, derived: Pick<Derived, "byFile">): ReadonlyMap<string, string> => {
  const holders = new Map<string, string>()
  for (const face of faces) {
    for (const located of derived.byFile.get(face.path) ?? []) {
      if (!holders.has(located.node.id)) holders.set(located.node.id, face.path)
    }
  }
  return holders
}

const mirrorsOf = (
  id: string,
  faces: ReadonlyArray<Face>,
  derived: Pick<Derived, "byFile">,
): ReadonlyArray<string> => {
  // WALK for the placements standing for this node, resolving chains the same
  // way `derive.ts`'s `mirrorsOf` does (that map is not handed to the scan —
  // the scan is the OTHER arm, so it may use nothing the reading's own arm
  // uses; what it sees is the directory).
  const asked: Array<string> = []
  const seen = new Set([id])
  let grew = true
  while (grew) {
    grew = false
    for (const face of faces) {
      for (const located of derived.byFile.get(face.path) ?? []) {
        if (isMirror(located.node) && seen.has(located.node.mirror) && !seen.has(located.node.id)) {
          seen.add(located.node.id)
          asked.push(located.node.id)
          grew = true
        }
      }
    }
  }
  return asked
}

const bodyWays = (
  face: Face,
  asked: ReadonlySet<string>,
  names: (link: Address) => boolean,
  wikilinked: ReadonlyArray<Address>,
): ReadonlyArray<Way> => {
  const ways = new Set<Way>()
  for (const link of [...face.links, ...wikilinked]) {
    if (names(link)) ways.add("link")
  }
  for (const tag of face.tags) {
    if (tag.charAt(0) === "@" && asked.has(tag.slice(1))) ways.add("mention")
  }
  return [...ways] as ReadonlyArray<Way>
}

const recordWays = (
  located: Located,
  asked: ReadonlySet<string>,
  names: (link: Address) => boolean,
  wikilinked: ReadonlyArray<Address>,
): ReadonlyArray<Way> => {
  if (!isRegular(located)) return []
  const node = located.node
  const said = recordRead(node)
  const texts = said.desc === null ? [said.title] : [said.title, said.desc]
  const ways = new Set<Way>()
  for (const id of node.see ?? []) {
    if (asked.has(id)) ways.add("see")
  }
  for (const text of texts) {
    for (const address of readAddresses(TEST_CLAIMS, located.file, text)) {
      if (names(address)) ways.add("link")
    }
  }
  if (wikilinked.some(names)) ways.add("link")
  for (const text of texts) {
    for (const tag of text.tags) {
      if (tag.charAt(0) === "@" && asked.has(tag.slice(1))) ways.add("mention")
    }
  }
  return [...ways] as ReadonlyArray<Way>
}

/** The set's faces, as the walk above takes them — the projection the index
 *  files, so the two arms are compared over one shape rather than over a face
 *  on one side and a whole document on the other. */
export const facesIn = (set: OutlineSet): ReadonlyArray<Face> => set.documents.map(faceOf)

/** A body source's head — the wire's reference shape (referring.ts). */
const headOf = (face: Face): FaceHead => ({ path: face.path, title: face.title })

// ── what to ask about ──────────────────────────────────────────────────

/**
 * EVERY ADDRESS THIS DIRECTORY CAN BE ASKED ABOUT, and a few it cannot answer.
 *
 * The four arms of the grammar, each drawn from the set itself: every served
 * file as a document, every heading of every `.md` as a heading, every id any
 * record claims as a node — and as a ROW of the outline it lives in, which
 * nothing in this app asks about yet and the differential must be able to ask
 * anyway, since an unqueryable answerer's arms are exactly the ones that
 * drift. Then the negatives, which are the half a
 * differential over a corpus would otherwise never reach — a path the directory
 * does not serve, a heading nothing spells, an id nobody claims — because
 * "nothing points here" is an answer an index can get wrong in exactly the same
 * way it can get a hit wrong.
 */
export const addressesIn = (set: OutlineSet): ReadonlyArray<Address> => {
  const found: Array<Address> = []
  const add = (address: Address | null): void => {
    if (address !== null) found.push(address)
  }
  for (const document of set.documents) {
    add(addressOf(TEST_CLAIMS, document.path, null))
    if (document.holds === "text" && document.kept) {
      for (const slug of document.headings) add(addressOf(TEST_CLAIMS, document.path, slug))
    }
    if (document.holds === "nodes") {
      for (const located of document.nodes) {
        add(addressOf(TEST_CLAIMS, "", located.node.id))
        add(addressOf(TEST_CLAIMS, document.path, located.node.id))
      }
    }
  }
  add(addressOf(TEST_CLAIMS, "nowhere.md", null))
  add(addressOf(TEST_CLAIMS, "nowhere.md", "gone"))
  add(addressOf(TEST_CLAIMS, "", "nobody-claims-this"))
  return found
}

/** …and the same list with its ELEMENTS capped at a fixed number per revision:
 *  asking the WALK about every heading, node and row at every revision is the
 *  cost this whole node is about, paid by the test rather than by the app, and
 *  it grows with the directory. Every DOCUMENT path is kept whichever way — it
 *  is the arm a page asks — and `elements` of the rest are taken evenly, so
 *  the sample is a fixture rather than the first `n` of a directory walk. The
 *  STARTING POINT MOVES with `turn`, the revision's place in its stream, so
 *  over any run of revisions as long as the stride every element is asked. */
export const sampledAddresses = (
  set: OutlineSet,
  elements: number,
  turn: number,
): ReadonlyArray<Address> => {
  const all = addressesIn(set)
  const rest = all.filter((address) => address.kind !== "document")
  if (rest.length <= elements) return all
  const stride = rest.length / elements
  const start = turn % Math.ceil(stride)
  return [
    ...all.filter((address) => address.kind === "document"),
    ...Array.from({ length: elements }, (_, at) => rest[(start + Math.floor(at * stride)) % rest.length] as Address),
  ]
}

/** How many files and bytes of a directory the docs differential reads, and
 *  how many element addresses it asks about per revision. Both sizes, because
 *  the decode and the rebuild cost by the byte and the walk by the file. */
export const DOCS_FILES = 24
export const DOCS_BYTES = 120_000
export const DOCS_ELEMENTS = 8

/** The seed of the docs sample — apart from the stream's, so a change to how
 *  many edits the stream makes does not change which files it edits. */
const DOCS_SEED = 20260827

/**
 * THE DOCS DIRECTORY, AS THE DIFFERENTIAL READS IT: a fixed-size seeded sample.
 *
 * The directory is this repository's own and grows with every change that
 * documents something, so a differential over all of it pays more each month
 * for the same claim. The paths are SORTED and put in a SEEDED ORDER, and files
 * are taken in that order while there are fewer than {@link DOCS_FILES} of
 * them; a file that would take the text past {@link DOCS_BYTES} is passed over
 * rather than ending the sample, so one long page does not decide how few the
 * rest are. The same directory gives the same sample.
 */
export const docsCorpus = (directory: Revision): Revision => {
  const random = seeded(DOCS_SEED)
  const order = [...directory.keys()].sort()
  for (let at = order.length - 1; at > 0; at--) {
    const other = Math.floor(random() * (at + 1))
    ;[order[at], order[other]] = [order[other] as string, order[at] as string]
  }
  const taken: Array<string> = []
  let bytes = 0
  for (const path of order) {
    if (taken.length === DOCS_FILES) break
    const size = Buffer.byteLength(directory.get(path) as string)
    if (bytes + size > DOCS_BYTES) continue
    taken.push(path)
    bytes += size
  }
  return new Map(taken.sort().map((path) => [path, directory.get(path) as string]))
}

/** What a revision of the docs directory is asked about: every document and
 *  {@link DOCS_ELEMENTS} of the rest. */
export const docsAddresses = (set: OutlineSet, turn: number): ReadonlyArray<Address> =>
  sampledAddresses(set, DOCS_ELEMENTS, turn)

/** Which files a corpus holds as OUTLINES — the half a rename has to keep
 *  spelled the way the registry spells it. */
export const outlinesAmong = (paths: Iterable<string>): ReadonlyArray<string> =>
  [...paths].filter((path) => TEST_CLAIMS.byKind.get(fileKind(TEST_CLAIMS, path) ?? "")?.holds === "nodes")

/** …and its complement over the kinds that hold a body. */
export const documentsAmong = (paths: Iterable<string>): ReadonlyArray<string> =>
  [...paths].filter((path) => fileKind(TEST_CLAIMS, path) === "markdown")


// ── the corpora, and the edits that move a link ────────────────────────

/**
 * One revision of the served directory: every path it holds and the bytes at
 * it — `../incremental.testlib.ts`'s own shape, so a generated corpus and a real
 * one are the same value here.
 */
export type Revision = ReadonlyMap<string, string>

/**
 * WHERE THE GENERATED OUTLINES GO.
 *
 * Mostly flat, and deliberately not entirely: two of every seven sit in a
 * directory, and one in seven in a directory NAMED after a file beside it —
 * the pair the two readings of path order used to disagree about, which is a
 * corner this index inherits because its members are in path order.
 */
const pathOf = (which: number): string => {
  const at = which % 7
  if (at === 6) return `wing/held${which}.olai`
  if (at === 5) return `deep/held${which}.olai`
  return `held${which}.olai`
}

/** …and the one FILE the directory called `wing/` also holds a file named
 *  after, so the separator-sorts-first rule has something to decide. */
const WING = "wing.olai"

/** The archive, whose referrers are left out at the READ — a rule only a corpus
 *  that has one can test. */
const TRASH = "_olai/Trash.olai"

/** The one file the set keeps the PATH of and not the bytes: its `links` are
 *  empty because nothing read it rather than because it points nowhere, so it
 *  is a face that files no key at all. */
const SHOWN = "page.html"

/** The headings the bodies write, which are what a `#slug` link lands on. */
const HEADINGS = ["scope", "risks"] as const

/**
 * HOW A FILE SPELLS A LINK to a target at the ROOT.
 *
 * Every generated target sits at the top of the directory and every link is
 * written from wherever its file is, so a nested file writes `../` for each
 * segment above it — which is what a person writes and what the format resolves
 * ({@link ./written.ts}'s `resolveRelative`). Written rather than assumed:
 * a generator that spelled the bare path from a nested file would be writing
 * links that resolve into a directory nothing serves, and the whole corpus
 * would answer "nothing points anywhere" while passing.
 */
const spelled = (from: string, to: string): string =>
  `${"../".repeat(from.split("/").length - 1)}${to}`

/** The addresses a corpus's links draw from: every body it holds, both as the
 *  document and as one of its headings, plus a `.md` the directory has NOT got
 *  and a node id — because a link that names nothing is a link all the same,
 *  and the reader who asks about that path later has to be told about it. */
const targetsIn = (bodies: ReadonlyArray<string>): ReadonlyArray<string> => [
  ...bodies,
  ...bodies.map((body) => `${body}#${HEADINGS[0]}`),
  ...bodies.map((body) => `${body}#${HEADINGS[1]}`),
  "gone.md",
  SHOWN,
  "#n0",
  "#nobody",
]

const pick = <T>(random: () => number, from: ReadonlyArray<T>): T =>
  from[Math.floor(random() * from.length)] as T

/** A link, written the way prose writes one, from the file that holds it — a
 *  markdown link, or a WIKILINK by the name of the same target `share` of the
 *  time, since a vault written in Obsidian names its files that way and the
 *  index files those under the name rather than the path. A share of `0` asks
 *  nothing of `random` for it, so a corpus with no wikilinks is the very
 *  corpus the generator wrote before it could write one. */
const linked = (
  random: () => number,
  from: string,
  targets: ReadonlyArray<string>,
  share: number,
): string => {
  const target = pick(random, targets)
  return share > 0 && random() < share ? wikilinked(target) : `[see](${spelled(from, target)})`
}

/** How often a generated link is a wikilink, unless a caller says. */
export const WIKILINK_SHARE = 0.35

/** The wikilink that names a target by name: a document without its suffix,
 *  a heading after a `#`, and a node as the row of the outline every corpus
 *  holds ({@link WING}), whose first record is `n0x0`. */
const wikilinked = (target: string): string => {
  if (target.startsWith("#")) return `[[${WING}#${target.slice(1)}x0]]`
  const [path, heading] = target.split("#") as [string, string | undefined]
  const name = fileKind(TEST_CLAIMS, path) === "markdown" ? stemOf(TEST_CLAIMS, path) : path.slice(path.lastIndexOf("/") + 1)
  return `[[${name}${heading === undefined ? "" : `#${heading}`}]]`
}

/** One outline with `see` edges, title links and note links: all three
 *  sources read by `recordLinks`, including document links without fragments. */
const outlineWritten = (
  random: () => number,
  file: string,
  ids: ReadonlyArray<string>,
  targets: ReadonlyArray<string>,
  share: number,
): string =>
  ids
    .map((id, at) => {
      // A PLACEMENT now and then: it carries no prose and no `see`, so it files
      // nothing here — which is a claim the record half of the answer makes
      // (`isRegular`) and one only a corpus with mirrors in it can break.
      if (at > 0 && random() < 0.1) {
        return JSON.stringify({ id, ord: `a${at}`, mirror: ids[0] })
      }
      const record: Record<string, unknown> = {
        id,
        ord: `a${at}`,
        title: random() < 0.3 ? `row ${id} ${linked(random, file, targets, share)}` : `row ${id}`,
      }
      if (random() < 0.25) {
        record["title"] = String(record["title"]) + " [document](" + (spelled(file, pick(random, targets).split("#")[0] as string)) + ")"
      }
      if (random() < 0.2) record["see"] = [pick(random, ids)]
      if (random() < 0.25) record["desc"] = `a note ${linked(random, file, targets, share)}`
      return JSON.stringify(record)
    })
    .join("\n")

/** One `.md` body: a title line, the headings a `#slug` lands on, and prose
 *  with links in it — the arm of the answer that has no record to attribute a
 *  link to and comes back as the document's own. */
const bodyOf = (
  random: () => number,
  file: string,
  headings: ReadonlyArray<string>,
  targets: ReadonlyArray<string>,
  share: number,
): string =>
  [
    `# ${file}`,
    "",
    ...headings.flatMap((heading) => [
      `## ${heading}`,
      "",
      `prose ${linked(random, file, targets, share)}`,
      "",
    ]),
    `and ${linked(random, file, targets, share)} at the end`,
    "",
  ].join("\n")

/** The ids one file claims — spelled from its own position, so a file nobody
 *  edited is written byte for byte the same every revision and its records are
 *  the same objects one decode later. */
const idsFor = (which: number, many: number): ReadonlyArray<string> =>
  Array.from({ length: many }, (_, at) => `n${which}x${at}`)

/**
 * A GENERATED DIRECTORY with links in every shape the format has — the first
 * revision of the stream below, and the benchmark's corpus.
 *
 * SEEDED, so the corpus is a fixture rather than a lottery, and the seed is a
 * parameter so a caller that wants a second, different vault of the same shape
 * can have one. `wikilinks` is the share of links written as wikilinks; at `0`
 * the corpus is byte for byte the one written before wikilinks existed.
 */
export const linkyVault = (
  { outlines = 4, bodies = 4, records = 6, seed = 20260825, wikilinks = WIKILINK_SHARE }: {
    readonly outlines?: number
    readonly bodies?: number
    readonly records?: number
    readonly seed?: number
    readonly wikilinks?: number
  } = {},
): Revision => {
  const random = seeded(seed)
  // The bodies' PATHS first, because every link in the directory is drawn from
  // them: a corpus whose targets were minted as it went would point mostly at
  // files written after the pointer, and the first revision would be a
  // directory of links that name nothing.
  const bodyPaths = Array.from({ length: bodies }, (_, at) => `note${at}.md`)
  const targets = targetsIn(bodyPaths)
  const vault = new Map<string, string>()
  for (let at = 0; at < outlines; at++) {
    const file = at === 0 ? WING : at === 1 ? TRASH : pathOf(at)
    vault.set(file, outlineWritten(random, file, idsFor(at, records), targets, wikilinks))
  }
  for (const file of bodyPaths) vault.set(file, bodyOf(random, file, HEADINGS, targets, wikilinks))
  // A file the set holds the path of and not the bytes.
  vault.set(SHOWN, "")
  return vault
}

/**
 * THE EDITS THAT MOVE A LINK, one revision at a time.
 *
 * Every arm here is a write shape a person or an agent really makes, and each
 * of them moves this index in a different way — which is the whole point of the
 * list being written out rather than "rewrite a random file":
 *
 *   - a plain KEYSTROKE: a title rewritten with no link in it at all, which is
 *     most of what anybody types and which must move this index NOT AT ALL —
 *     the arm that makes "an edit costs what it touched" a thing a run can
 *     count rather than a sentence;
 *   - a TITLE rewritten with a different link in it, which is what `outlines_title`
 *     does to a row somebody wrote a `[…](…)` into;
 *   - a NOTE rewritten, which is `outlines_desc` and is the edit a reference somebody
 *     adds in prose actually is;
 *   - a document link added to a title, re-pointed or taken away;
 *   - a `see` EDGE moved, which is the format's own free cross-reference;
 *   - a DOCUMENT BODY written, which moves links this index holds and which the
 *     delta the wire carries names no records for at all;
 *   - a HEADING added or taken away, which moves the heading half of a key and
 *     must leave the document half exactly where it was;
 *   - a FILE RENAMED — gone from one path and written at another, byte for
 *     byte — which is the edit that moves an entry between two keys AND leaves
 *     every link that named the old path pointing at nothing;
 *   - a FILE DELETED and one ARRIVING BACK, which are the two ends of a key's
 *     life;
 *   - a NAMESAKE arriving in a folder — a file by a name another file already
 *     has, with nothing in it, which is a revision where only the MEMBERSHIP
 *     moves: every wikilink by that name is read again by the reading, and the
 *     index must not move at all. Only in a stream that writes wikilinks: with
 *     `wikilinks` at `0` the arms are the ones the stream had before them, so
 *     the two corpora a bench compares are one corpus.
 *
 * A REVISION IS THE WHOLE DIRECTORY, and a file the edit did not name is handed
 * on with the very bytes the last one held — which is what lets the caller's
 * decode cache hand the same objects back, and therefore what makes "nothing
 * moved, nothing cloned" a claim a case can check rather than a hope.
 */
export const linkyRevisions = (
  first: Revision,
  random: () => number,
  many: number,
  wikilinks = WIKILINK_SHARE,
): ReadonlyArray<Revision> => {
  let held = new Map(first)
  const stream: Array<Revision> = [held]
  /** Where a file that left was taken from, so one can come back and the
   *  directory does not drain. */
  const away = new Map<string, string>()
  const targets = targetsIn(documentsAmong(first.keys()))
  for (let at = 0; at < many; at++) {
    const next = new Map(held)
    const roll = random()
    if (roll < 0.5) editedRecord(random, next, at, targets, wikilinks)
    else if (roll < 0.72) editedBody(random, next, at, targets, wikilinks)
    else if (wikilinks === 0) {
      if (roll < 0.84) renamed(random, next, away)
      else if (roll < 0.92) removed(random, next, away)
      else restored(random, next, away)
    } else if (roll < 0.8) renamed(random, next, away)
    else if (roll < 0.86) namesake(random, next)
    else if (roll < 0.93) removed(random, next, away)
    else restored(random, next, away)
    held = next
    stream.push(held)
  }
  return stream
}

/** A file by the NAME of a served body, written into a folder, holding no
 *  link — so the revision moves the membership and nothing else. */
const namesake = (random: () => number, vault: Map<string, string>): void => {
  const bodies = documentsAmong(vault.keys()).filter((file) => !file.includes("/"))
  if (bodies.length === 0) return
  const to = `deep/${pick(random, bodies)}`
  if (!vault.has(to)) vault.set(to, "# namesake\n")
}

/** One record of one outline, rewritten in one of the four fields that can hold
 *  a link — the first four arms of {@link linkyRevisions}' list. */
const editedRecord = (
  random: () => number,
  vault: Map<string, string>,
  at: number,
  targets: ReadonlyArray<string>,
  share: number,
): void => {
  const files = outlinesAmong(vault.keys()).filter((file) => (vault.get(file) ?? "") !== "")
  if (files.length === 0) return
  const file = pick(random, files)
  const lines = (vault.get(file) as string).split("\n").filter((line) => line !== "")
  if (lines.length === 0) return
  const which = Math.floor(random() * lines.length)
  const record = JSON.parse(lines[which] as string) as Record<string, unknown>
  // A PLACEMENT carries none of these fields, so an edit that gave it one would
  // be writing a record the format does not have.
  if ("mirror" in record) return
  const roll = random()
  if (roll < 0.3) record["title"] = `row ${at} plainly retitled`
  else if (roll < 0.42) record["title"] = `row ${at} ${linked(random, file, targets, share)}`
  else if (roll < 0.55) {
    if (random() < 0.8) record["desc"] = `a note ${linked(random, file, targets, share)}`
    else delete record["desc"]
  } else if (roll < 0.82) {
    if (random() < 0.75) {
      record["title"] = String(record["title"]) + " [document](" + (spelled(file, pick(random, targets).split("#")[0] as string)) + ")"
    } else record["title"] = `row ${at}`
  } else {
    const ids = lines.map((line) => String((JSON.parse(line) as { id: string }).id))
    if (random() < 0.75) record["see"] = [pick(random, ids)]
    else delete record["see"]
  }
  lines[which] = JSON.stringify(record)
  vault.set(file, lines.join("\n"))
}

/** One `.md` body, rewritten — with its headings sometimes moved, which is the
 *  edit that takes a heading key away while the document key it shares stays
 *  exactly where it was. */
const editedBody = (
  random: () => number,
  vault: Map<string, string>,
  at: number,
  targets: ReadonlyArray<string>,
  share: number,
): void => {
  const files = documentsAmong(vault.keys())
  if (files.length === 0) return
  const roll = random()
  const headings = roll < 0.3
    ? HEADINGS.slice(0, 1)
    : roll < 0.5
    ? [...HEADINGS, `extra${at % 3}`]
    : HEADINGS
  const file = pick(random, files)
  vault.set(file, bodyOf(random, file, headings, targets, share))
}

/** A file RENAMED: taken from one path and written at another, byte for byte.
 *  Both kinds, because the two halves of the answer part company here — an
 *  outline's entries are attributed to its records and a body's are the
 *  document's own. */
const renamed = (
  random: () => number,
  vault: Map<string, string>,
  away: Map<string, string>,
): void => {
  const there = [...vault.keys()].filter((file) => !isPutAway(TEST_CLAIMS, file))
  if (there.length === 0) return
  const from = pick(random, there)
  const to = TEST_CLAIMS.byKind.get(fileKind(TEST_CLAIMS, from) ?? "")?.holds === "nodes"
    ? `renamed${away.size}.olai`
    : `renamed${away.size}.md`
  if (vault.has(to)) return
  const text = vault.get(from) as string
  vault.set(to, text)
  away.set(from, text)
  vault.delete(from)
}

/** A file GONE — the end of every key its links held it under. */
const removed = (
  random: () => number,
  vault: Map<string, string>,
  away: Map<string, string>,
): void => {
  const there = [...vault.keys()]
  if (there.length <= 2) return
  const file = pick(random, there)
  away.set(file, vault.get(file) as string)
  vault.delete(file)
}

/** …and one ARRIVING BACK, which is a key being minted and, for a path
 *  something already links to, a run of links that stopped naming nothing. */
const restored = (
  random: () => number,
  vault: Map<string, string>,
  away: Map<string, string>,
): void => {
  const gone = [...away.keys()]
  if (gone.length === 0) return
  const file = pick(random, gone)
  vault.set(file, away.get(file) as string)
  away.delete(file)
}
