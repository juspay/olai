/**
 * THE LINKS INDEX ≡ THE WALK IT REPLACED — over generated corpora and over a
 * fixed-size sample of this repository's own `website/docs/`.
 *
 * Two claims, and they are separate:
 *
 *   1. **THE ANSWERS.** For every document at every revision, and for every
 *      heading, node and row over the stream (a fixed number of them per
 *      revision, the sample moving with the revision), `referencesOf` over the
 *      index is the very list the SCAN
 *      produced (`./pointing.testlib.ts`'s reference arm, which is that
 *      function as it was written before `perf-doc-backlinks-index`). Same
 *      referrers, same order, same attribution — a `.md` body's link coming
 *      back as the document's own and an outline's as the record that wrote it.
 *
 *   2. **THE MAINTENANCE.** At every revision, the index a reading CARRIED is
 *      the index a rebuild would have made — {@link pointingOf} over the set as
 *      it now stands. That is `../patch.test.ts`'s oracle, for the value one
 *      field over: the patch is an optimisation held to the definition, and
 *      what says the two are the same is a property test over corpora and over
 *      the edits that move a link.
 *
 * THE REVISIONS ARE DRIVEN THE WAY THE STORE DRIVES THEM. Each one assembles
 * the decoded files and calls `reading(set, { read: previous, delta })` — which
 * is the door `@olai/ops`' batch fold comes through and the same one `validate`
 * uses inside itself, so the index is carried exactly as production carries it.
 * The DECODE IS CACHED, like a probe's: a file nobody edited decodes to the
 * same object one revision later, which is what makes "an entry nothing touched
 * is carried by identity" a fact a case can check rather than a hope.
 *
 * WHAT IS NOT HERE is what the index MEANS. Which links count, what a `see` is,
 * whether a mirror can carry one, what the trash is left out of — those are
 * `./referring.test.ts`'s and `../document.test.ts`'s, against fixtures small
 * enough to write down. This file holds two implementations to one answer and
 * has no opinion about what the answer is.
 */
import { TEST_CLAIMS } from "@olai/format/testlib"
import { expect, test } from "bun:test"
import { Result } from "effect"

import { type Address, addressOf, printAddress } from "../address.ts"
import { referencesOf } from "./referring.ts"
import type { Document } from "../document.ts"
import { bodiedDocument } from "../read.ts"
import { type Verdict, verdictOf } from "../verdict.ts"
import { seeded } from "../fixtures.testlib.ts"
import { PARTS } from "./written.ts"
import { pointingOf, propertied } from "./pointing.ts"
import { referenceKeys } from "../typing.ts"
import {
  addressesIn,
  DOCS_BYTES,
  DOCS_ELEMENTS,
  DOCS_FILES,
  docsAddresses,
  docsCorpus,
  facesIn,
  linkyRevisions,
  linkyVault,
  type Revision,
  sampledAddresses,
  scannedReferrers,
} from "./pointing.testlib.ts"
import { decodedVault, vaultAt } from "../scope.testlib.ts"
import { assemble, nodesIn, type OutlineSet } from "../set.ts"
import { type Reading, reading } from "../validate.ts"
import { type Names, namesOf } from "../links/names.ts"

/** What one replay found. Equality on the two lists is the gate; every other
 *  field is a claim that the gate was asked anything at all. */
interface Report {
  /** The whole point: an address whose two arms disagreed, and where. */
  readonly divergences: ReadonlyArray<string>
  /** Revisions where the carried index was not the rebuilt one. */
  readonly stale: ReadonlyArray<string>
  readonly revisions: number
  /** Addresses asked, and how many of those found a referrer at all — a floor,
   *  because a corpus nothing points at anywhere compares two empty lists a
   *  thousand times and says nothing while doing it. */
  readonly asked: number
  readonly hits: number
  /** Revisions where the index was handed on UNCLONED, because no face moved —
   *  what "an edit costs what it touched" means for this value, and a floor and
   *  a ceiling both: none of them means every revision pays the corpus, all of
   *  them means the stream never moved a link. */
  readonly carried: number
  /** Keys the index ever held, at its widest — the other non-vacuity floor. */
  readonly keys: number
  /** Revisions that handed the NAME INDEX on as the very object the last one
   *  held — every one that brought no path in and took none away. */
  readonly named: number
  /** What the replay DID, counted rather than timed: a clock on a busy machine
   *  says how busy the machine was, and these say which work there is. */
  readonly work: Work
}

/** The work one replay does, as plain integers, by the step that does it. */
interface Work {
  /** Files handed to the decoder, and the bytes of their text. */
  filesDecoded: number
  bytesDecoded: number
  /** Revisions whose files were, byte for byte, the ones before — and how
   *  many of those the index was carried through, which they all should be. */
  identical: number
  identicalCarried: number
  /** Documents the rebuild check read, summed over revisions. */
  documentsRebuilt: number
  /** Index members compared with the rebuild, and the bytes stringified to
   *  compare them — each distinct face once, and the rest of each member. */
  entriesCompared: number
  indexBytes: number
  /** Name indexes built fresh (the check's and the walk's), and the bytes
   *  stringified to compare the check's. */
  namesBuilt: number
  namesBytes: number
  /** Addresses asked of both arms, by kind. */
  asked: Record<Address["kind"], number>
  /** What the walk read: each ask times the faces the directory holds, and
   *  times the links (written and named) those faces carry. */
  facesWalked: number
  linksRead: number
  /** Bytes stringified to compare the two arms' answers. */
  answerBytes: number
}

const noWork = (): Work => ({
  filesDecoded: 0,
  bytesDecoded: 0,
  identical: 0,
  identicalCarried: 0,
  documentsRebuilt: 0,
  entriesCompared: 0,
  indexBytes: 0,
  namesBuilt: 0,
  namesBytes: 0,
  asked: { document: 0, heading: 0, node: 0, row: 0 },
  facesWalked: 0,
  linksRead: 0,
  answerBytes: 0,
})

/**
 * Replay a stream of revisions, comparing both claims at each.
 *
 * `ask` is what a revision is asked about, given the revision's place in the
 * stream. Both cases ask every document and a FIXED NUMBER of the rest
 * ({@link sampledAddresses}): the walk arm is the very cost this node is about,
 * it grows with the directory, and asked about everything at every revision it
 * is that cost paid by the suite. The rebuild and the name-index checks stay
 * whole at every revision. `work` counts what each step did, so a change to
 * this file's cost is read off integers rather than off a clock.
 */
const replay = (
  revisions: Iterable<Revision>,
  ask: (set: OutlineSet, turn: number) => ReadonlyArray<Address>,
): Report => {
  const divergences: Array<string> = []
  const stale: Array<string> = []
  const decoded = new Map<string, Result.Result<Document, Verdict>>()
  let held: Revision = new Map()
  let previous: Reading | null = null
  let revisionsSeen = 0
  let asked = 0
  let hits = 0
  let carried = 0
  let keys = 0
  let named = 0
  const work = noWork()
  const faces = faceTexts(work)
  for (const revision of revisions) {
    revisionsSeen++
    const changed: Array<string> = []
    const removes: Array<string> = []
    for (const file of held.keys()) {
      if (!revision.has(file)) {
        decoded.delete(file)
        removes.push(file)
      }
    }
    const moved = new Map<string, string>()
    for (const [file, text] of revision) {
      if (held.get(file) !== text) moved.set(file, text)
    }
    if (revisionsSeen > 1 && moved.size === 0 && removes.length === 0) work.identical++
    work.filesDecoded += moved.size
    for (const text of moved.values()) work.bytesDecoded += Buffer.byteLength(text)
    for (const [file, one] of decodedVault(moved)) {
      decoded.set(file, one)
      changed.push(file)
    }
    held = revision
    const set = assemble(TEST_CLAIMS, decoded)
    const at: Reading = previous === null ? reading(TEST_CLAIMS, set) : reading(TEST_CLAIMS, set, {
      read: previous,
      delta: {
        upserts: changed.map((file) => [file, { nodes: nodesIn(decoded.get(file)) }] as const),
        removes,
      },
    })
    if (previous !== null && at.pointing === previous.pointing) {
      carried++
      if (moved.size === 0 && removes.length === 0) work.identicalCarried++
    }
    keys = Math.max(keys, PARTS.reduce((held, part) => held + at.pointing[part].size, 0))

    // (2) THE MAINTENANCE: what was carried is what a rebuild would have made,
    // in every part of the table — BOTH of its steps, in the order a
    // validation takes them, since the property entries are carried by the
    // same revision and have to be rebuilt by the same oracle.
    work.documentsRebuilt += set.documents.length
    const rebuilt = propertied(
      pointingOf(TEST_CLAIMS, set.documents),
      TEST_CLAIMS,
      referenceKeys(at.derived),
      set.documents,
    )
    for (const part of PARTS) {
      if (sameIndex(at.pointing[part], rebuilt[part], work, faces)) continue
      stale.push(`revision ${revisionsSeen}, ${part}: ${storyOf(at.pointing[part], rebuilt[part])}`)
    }

    // (3) THE NAME INDEX: handed on, the same object, exactly when no path
    // arrived or left, and holding what a fresh build of these paths holds.
    const paths = set.documents.map((one) => one.path)
    work.namesBuilt++
    if (!sameNames(at.names, namesOf(TEST_CLAIMS, paths), work)) {
      stale.push(`revision ${revisionsSeen}: the name index is not what a fresh build holds`)
    }
    if (previous !== null) {
      const was = previous.set.documents.map((one) => one.path)
      const same = was.length === paths.length && was.every((path, at) => path === paths[at])
      if (same !== (at.names === previous.names)) {
        stale.push(`revision ${revisionsSeen}: the name index was ${same ? "rebuilt though no path moved" : "handed on though a path moved"}`)
      }
      if (same) named++
    }

    // (1) THE ANSWERS: the index arm against the walk arm, per address — the
    // walk over a membership built fresh from this revision's paths, once.
    const walking = facesIn(set)
    const scanned = namesOf(TEST_CLAIMS, paths)
    work.namesBuilt++
    const links = walking.reduce((held, face) => held + face.links.length + (face.named?.length ?? 0), 0)
    for (const address of ask(set, revisionsSeen - 1)) {
      asked++
      work.asked[address.kind]++
      work.facesWalked += walking.length
      work.linksRead += links
      const found = referencesOf(at, address)
      const walked = scannedReferrers(address, walking, at.derived, scanned)
      if (found.length > 0) hits++
      if (!sameReferrers(found, walked, work)) {
        divergences.push(
          `revision ${revisionsSeen}, ${printAddress(address)}: ` +
            `index ${said(found)} vs scan ${said(walked)}`,
        )
      }
    }
    previous = at
  }
  return { divergences, stale, revisions: revisionsSeen, asked, hits, carried, keys, named, work }
}

/** Two answers, compared the way a page would tell them apart: which record or
 *  body, and with which ways, IN ORDER — the promise both arms make. */
const said = (found: ReadonlyArray<{ source: { node?: { id: string }; path?: string }; ways: ReadonlyArray<string> }>) =>
  found.map((one) =>
    `${"path" in one.source ? one.source.path : one.source.node?.id}${one.ways.join("+")}`
  ).join(",")

const sameReferrers = (
  found: ReadonlyArray<{ source: { node?: { id: string }; path?: string }; ways: ReadonlyArray<string> }>,
  walked: ReadonlyArray<{ source: { node?: { id: string }; path?: string }; ways: ReadonlyArray<string> }>,
  work: Work,
): boolean => {
  if (said(found) !== said(walked)) return false
  // …and the FACES themselves, not only which files they name: a referrer row
  // draws a title, and an index that carried the right paths with a stale face
  // on one of them would pass the line above.
  return found.every((one, at) => sameFaceValue(one.source, walked[at]?.source, work))
}

const sameFaceValue = (one: unknown, other: unknown, work: Work): boolean => {
  const mine = JSON.stringify(one)
  const theirs = JSON.stringify(other) ?? ""
  work.answerBytes += mine.length + theirs.length
  return mine === theirs
}

/** Two name indexes, compared for what they HOLD — every table, whole. */
const sameNames = (one: Names, other: Names, work: Work): boolean => {
  const said = (names: Names): string =>
    JSON.stringify([
      [...names.served].sort(),
      ...[names.documents, names.everything, names.stems, names.keys].map((table) =>
        [...table].sort(([a], [b]) => (a < b ? -1 : 1))
      ),
    ])
  const mine = said(one)
  const theirs = said(other)
  work.namesBytes += mine.length + theirs.length
  return one.claims === other.claims && mine === theirs
}

/**
 * The two indexes, compared for what they HOLD.
 *
 * BY SORTED KEY, and deliberately: this index promises its VALUES in path order
 * and nothing at all about its keys, which is exactly what lets the patch add
 * and drop them in place ({@link ./pointing.ts}). Comparing key order here would
 * be this test holding the patch to a promise the index does not make.
 *
 * A KEY LEFT HOLDING NOTHING IS A FAILURE, not a harmless one — `size` is
 * compared, so an emptied key left standing where a rebuild would have had none
 * is caught rather than hidden behind two equal answers.
 */
const sameIndex = (
  found: ReadonlyMap<string, ReadonlyArray<{ face: { path: string } }>>,
  rebuilt: ReadonlyMap<string, ReadonlyArray<{ face: { path: string } }>>,
  work: Work,
  faces: (face: object) => string,
): boolean => {
  if (found.size !== rebuilt.size) return false
  for (const [key, own] of found) {
    const other = rebuilt.get(key)
    if (other === undefined || own.length !== other.length) return false
    for (const [at, member] of own.entries()) {
      const theirs = other[at] as { face: { path: string } }
      work.entriesCompared++
      if (faces(member.face) !== faces(theirs.face)) return false
      const mine = JSON.stringify({ ...member, face: undefined })
      const rest = JSON.stringify({ ...theirs, face: undefined })
      work.indexBytes += mine.length + rest.length
      if (mine !== rest) return false
    }
  }
  return true
}

/**
 * EACH FACE WRITTEN OUT ONCE. A member carries its document's whole face, and
 * the index holds ONE face object per document, shared by every entry the
 * document files ({@link pointingOf}) and by the next revision when the file
 * did not move — so stringifying it per entry wrote the same object out once
 * per link the page holds, at every revision, which goes with the square of one
 * page's links. Kept per object for the replay, the text is the very one a
 * fresh `JSON.stringify` would make, and the comparison is the one it was.
 */
const faceTexts = (work: Work): ((face: object) => string) => {
  const held = new WeakMap<object, string>()
  return (face) => {
    const known = held.get(face)
    if (known !== undefined) return known
    const text = JSON.stringify(face)
    work.indexBytes += text.length
    held.set(face, text)
    return text
  }
}

/** …and when they differ, WHICH key did it, because a property test that says
 *  only "not equal" over generated input is a test nobody can act on. */
const storyOf = (
  found: ReadonlyMap<string, ReadonlyArray<{ face: { path: string } }>>,
  rebuilt: ReadonlyMap<string, ReadonlyArray<{ face: { path: string } }>>,
): string => {
  const keys = new Set([...found.keys(), ...rebuilt.keys()])
  const wrong: Array<string> = []
  for (const key of keys) {
    const own = found.get(key)
    const other = rebuilt.get(key)
    const one = own === undefined ? "absent" : own.map((source) => source.face.path).join(",")
    const two = other === undefined ? "absent" : other.map((source) => source.face.path).join(",")
    if (one !== two) wrong.push(`\`${key}\`: carried ${one} — rebuilt ${two}`)
  }
  return wrong.join("; ")
}

const REVISIONS = 300

/** How many element addresses each generated revision asks the walk about,
 *  beside every document. */
const LINKY_ELEMENTS = 12

test("the index answers what the scan answered, over generated corpora", () => {
  const random = seeded(20260825)
  const report = replay(
    linkyRevisions(linkyVault(), random, REVISIONS),
    (set, turn) => sampledAddresses(set, LINKY_ELEMENTS, turn),
  )
  expect(report.divergences).toEqual([])
  expect(report.stale).toEqual([])
  // The run was asked something. Floors rather than exact figures: the corpus
  // is a fixture and these are claims that it is not a directory of empty
  // files being compared with itself.
  expect(report.revisions).toBe(REVISIONS + 1)
  expect(report.asked).toBeGreaterThan(5_000)
  expect(report.hits).toBeGreaterThan(1_000)
  expect(report.keys).toBeGreaterThan(5)
  // …and it really was CARRIED rather than rebuilt: both bounds, because all
  // of them would mean the stream never moved a link and none of them would
  // mean every revision pays for the whole directory.
  expect(report.carried).toBeGreaterThan(15)
  expect(report.carried).toBeLessThan(REVISIONS)
  // …and so was the name index, on every revision whose paths stood still.
  expect(report.named).toBeGreaterThan(150)
  expect(report.named).toBeLessThan(REVISIONS)
  // …and the walk was asked a FIXED amount: ceilings beside the floors. All
  // 301 revisions stay — the renames, removals and returns pile up only deep in
  // the chain — and what is bounded is the asks per revision.
  expect(report.asked).toBeLessThanOrEqual(8_400)
  expect(report.work.facesWalked).toBeLessThanOrEqual(93_000)
  expect(report.work.linksRead).toBeLessThanOrEqual(440_000)
  // A busy CI box stretched 300 revisions of generated corpora past bun's 5s default; equivalence, not a speed budget.
}, 120_000)

/** The fixed slice of this repository's docs directory the differential reads:
 *  first 96 documents in `vaultAt`'s sorted walk (the tree currently has 89).
 *  `docsCorpus` still takes its fixed-size seeded sample from this slice, so
 *  neither the sample nor reading the directory grows with the repository. */
const DOCS_DIRECTORY = 96

/** Revisions of the real docs stream: a stated, named size beside the sample. */
const DOCS_REVISIONS = 60

test("…and over this repository's own website/docs/, edited", () => {
  const vault = vaultAt("website/docs", { documents: DOCS_DIRECTORY })
  const random = seeded(20260826)
  // A REAL directory, and the edits are the ones this stream can make to one:
  // its own files, renamed, removed and written back. Nothing is asserted about
  // what it CONTAINS — the vault changes, and a differential compares two
  // answers and holds no opinion about either. What is read is a fixed-size
  // seeded SAMPLE of it ({@link docsCorpus}), because the directory grows with
  // every change and this claim does not.
  const report = replay(linkyRevisions(docsCorpus(vault), random, DOCS_REVISIONS), docsAddresses)
  expect(report.divergences).toEqual([])
  expect(report.stale).toEqual([])
  expect(report.asked).toBeGreaterThan(500)
  expect(report.hits).toBeGreaterThan(50)
  expect(report.carried).toBeGreaterThan(3)
  // The slice still holds every address kind the differential asks about.
  expect(report.work.asked.document).toBeGreaterThan(0)
  expect(report.work.asked.heading).toBeGreaterThan(0)
  expect(report.work.asked.node).toBeGreaterThan(0)
  expectDocsCeilings(report)
  // A busy CI box stretched this real-directory leg past bun's 5s default; equivalence, not a speed budget.
}, 120_000)

/** The work the docs differential may do, whatever the directory grows to and
 *  whichever sample the budget takes from it: the bytes decoded, the index
 *  compared with its rebuild, and the walk. */
const expectDocsCeilings = (report: Report): void => {
  expect(report.work.bytesDecoded).toBeLessThanOrEqual(236_000)
  expect(report.work.indexBytes).toBeLessThanOrEqual(83_000_000)
  expect(report.work.facesWalked).toBeLessThanOrEqual(141_000)
  expect(report.work.linksRead).toBeLessThanOrEqual(1_500_000)
}

test("the docs ceilings hold for a sample at the edge of the budget", () => {
  // THE WORST SAMPLE THE BUDGET TAKES, built here: every file it allows, the
  // bytes it allows, and one page that is mostly links — the page whose
  // entries each carry its whole face, which is what made the compare go with
  // the square of one page's links rather than with the sample's bytes.
  const hub = `# Hub\n\n${Array.from({ length: 400 }, (_, at) => `[t](target${at}.md)`).join(" ")}\n`
  const each = Math.floor((DOCS_BYTES - Buffer.byteLength(hub)) / (DOCS_FILES - 1))
  const sample = new Map([["hub.md", hub]])
  for (let at = 1; at < DOCS_FILES; at++) {
    const head = `# Page ${at}\n\n## part\n\nsee [hub](hub.md) and [next](page${(at % (DOCS_FILES - 1)) + 1}.md)\n\n`
    sample.set(`page${at}.md`, `${head}${"words ".repeat(Math.floor((each - head.length - 1) / 6))}\n`)
  }
  // …and the budget takes all of it.
  expect([...docsCorpus(sample).keys()].sort()).toEqual([...sample.keys()].sort())
  // A few revisions of the docs stream: the compare is paid per revision.
  const report = replay(linkyRevisions(sample, seeded(20260826), 2), docsAddresses)
  expect(report.divergences).toEqual([])
  expect(report.stale).toEqual([])
  expectDocsCeilings(report)
})

test("the docs corpus is a fixed-size sample, however big the directory", () => {
  // A directory far past any budget, built here rather than read: three
  // hundred pages of about three kilobytes, each with six headings.
  const directory = new Map<string, string>()
  for (let at = 0; at < 300; at++) {
    const parts = Array.from({ length: 6 }, (_, part) => [
      `## part ${part}`,
      "",
      `see [page](page${(at * 7 + part) % 300}.md) ${"words ".repeat(80)}`,
      "",
    ])
    directory.set(`page${at}.md`, [`# Page ${at}`, "", ...parts.flat()].join("\n"))
  }
  const corpus = docsCorpus(directory)
  expect(corpus.size).toBeLessThanOrEqual(DOCS_FILES)
  expect([...corpus.values()].reduce((held, text) => held + Buffer.byteLength(text), 0))
    .toBeLessThanOrEqual(DOCS_BYTES)
  // The same directory, the same choice.
  expect([...docsCorpus(new Map(directory))]).toEqual([...corpus])

  const set = assemble(TEST_CLAIMS, decodedVault(corpus))
  const elements = addressesIn(set).filter((address) => address.kind !== "document").map(printAddress)
  const asked = new Set<string>()
  for (let turn = 0; turn < elements.length; turn++) {
    const these = docsAddresses(set, turn).map(printAddress)
    // Every document, one address the directory has not got, and a fixed
    // number of elements, at every revision.
    expect(these.length).toBeLessThanOrEqual(DOCS_FILES + 1 + DOCS_ELEMENTS)
    expect(docsAddresses(set, turn).map(printAddress)).toEqual(these)
    for (const one of these) asked.add(one)
  }
  // …and over the stream, each element is asked.
  expect(elements.filter((one) => !asked.has(one))).toEqual([])
})

// ── the rules the index keeps, written down ────────────────────────────

const readingOfVault = (files: Record<string, string>): Reading =>
  reading(TEST_CLAIMS, assemble(TEST_CLAIMS, decodedVault(new Map(Object.entries(files)))))

/** What points at one address, said as `path#record` — through the grammar's
 *  own constructor, so a case names a place the way every reader of this format
 *  names one. */
const pointedAt = (at: Reading, path: string, element: string | null = null): string => {
  const address = addressOf(TEST_CLAIMS, path === "" ? null : path, element)
  if (address === null) return ""
  return referencesOf(at, address)
    .map((one) => ("path" in one.source ? String(one.source.path) : `${one.source.file}#${one.source.node.id}`))
    .join(",")
}

// A heading link is a reference to the heading AND to the document it is in,
// which is the one place this index files a link under two keys. The reverse
// does not hold, and the second half of this case is what says so.
test("a link onto a heading is filed under the heading and under the document", () => {
  const at = readingOfVault({
    "a.olai": `{"id":"n","ord":"a0","title":"see [the scope](brief.md#scope)"}`,
    "brief.md": "# Brief\n\n## Scope\n\n## Risks\n",
  })
  expect(pointedAt(at, "brief.md")).toBe("a.olai#n")
  expect(pointedAt(at, "brief.md", "scope")).toBe("a.olai#n")
  // …and asking about the heading is asking about the heading.
  expect(pointedAt(at, "brief.md", "risks")).toBe("")
})

// A document that writes both spellings points at the document ONCE: what asks
// this wants to know which files to draw, and a file is one file however many
// ways it says the word.
test("a face writing a document and one of its headings is one referrer", () => {
  const at = readingOfVault({
    "notes.md": "# Notes\n\n[whole](brief.md) and [part](brief.md#scope)\n",
    "brief.md": "# Brief\n\n## Scope\n",
  })
  expect(pointedAt(at, "brief.md")).toBe("notes.md")
})

// The keys are the address WRITTEN, which is what lets the three arms of the
// grammar share one map: a path's `#` is escaped and an id's is not — and an id
// is a slug besides, so `#odd.md` names a FILE and `#odd` names a node, under
// two keys that no concatenation could have kept apart.
test("a path that starts with a `#` is filed apart from the node arm", () => {
  const at = readingOfVault({
    "a.olai": [
      `{"id":"points","ord":"a0","title":"at the file","desc":"[document](./%23odd.md)"}`,
      `{"id":"odd","ord":"a1","title":"a node called odd"}`,
      `{"id":"names","ord":"a2","title":"at the node","see":["odd"]}`,
    ].join("\n"),
    "#odd.md": "# Odd\n",
  })
  expect(pointedAt(at, "#odd.md")).toBe("a.olai#points")
  expect(pointedAt(at, "", "odd")).toBe("a.olai#names")
})

// The members are in PATH ORDER, which is the order the set holds its documents
// in — inherited from the walk on a rebuild and sorted for on a patch, and the
// two have to agree.
test("the referrers come back in path order, whichever way the index got there", () => {
  const body = "# Note\n\n[to](../target.md)\n"
  const target = "# Target\n"
  const first = readingOfVault({
    "b/two.md": body,
    "target.md": target,
    "a/one.md": body,
  })
  expect(pointedAt(first, "target.md")).toBe("a/one.md,b/two.md")
  // …and the same set reached by a PATCH that adds the file sorting FIRST,
  // which is where a re-file that appended rather than sorted would show.
  const before = readingOfVault({ "b/two.md": body, "target.md": target })
  const after = reading(TEST_CLAIMS,
    assemble(TEST_CLAIMS,
      decodedVault(
        new Map([["b/two.md", body], ["target.md", target], ["a/one.md", body]]),
      ),
    ),
    { read: before, delta: { upserts: [["a/one.md", { nodes: [] }]], removes: [] } },
  )
  expect(pointedAt(after, "target.md")).toBe("a/one.md,b/two.md")
})

// A `.md` whose BODY changed and whose FACE did not is a file whose name, links,
// tags and properties are where they were — so the index hands its entry on
// UNTOUCHED, which is what keeps the page that read it from being redrawn.
test("a body write that leaves the face alone carries the index by reference", () => {
  // THE DECODE CACHE, which is how the STORE reads a revision: a file whose
  // bytes did not change is handed back as the very object the last revision
  // held ({@link ./pointing.testlib.ts}'s replay drives the same way). Only
  // `brief.md` MOVES; `a.olai` MUST be the same record object on both sides.
  const decoded = decodedVault(
    new Map([
      ["a.olai", `{"id":"n","ord":"a0","title":"n","desc":"[document](brief.md)"}`],
      ["brief.md", "# Brief\n\nthe first draft\n"],
    ]),
  )
  const before = reading(TEST_CLAIMS, assemble(TEST_CLAIMS, decoded))
  // `brief.md` is REWRITTEN — a fresh decode, while `a.olai` stays the same
  // object the cache handed the first reading.
  decoded.set("brief.md", Result.succeed<Document>(bodiedDocument(TEST_CLAIMS, "brief.md", "# Brief\n\nthe second draft\n")))
  const after = reading(TEST_CLAIMS, assemble(TEST_CLAIMS, decoded), {
    read: before,
    delta: { upserts: [["brief.md", { nodes: [] }]], removes: [] },
  })
  // A DIFFERENT document object — the file really was re-decoded — and the same
  // index, by identity.
  expect(after.set.documents[1]).not.toBe(before.set.documents[1])
  expect(after.pointing).toBe(before.pointing)
  // …and the claim is not vacuous: the index has something in it to carry.
  expect(pointedAt(before, "brief.md")).toBe("a.olai#n")
})

// …and the other side of the same rule: a body write that MOVES a link moves
// the index, and the key it left goes away rather than standing empty.
test("a body write that moves a link re-files it, and an emptied key goes away", () => {
  const before = readingOfVault({
    "notes.md": "# Notes\n\n[to](one.md)\n",
    "one.md": "# One\n",
    "two.md": "# Two\n",
  })
  expect(pointedAt(before, "one.md")).toBe("notes.md")
  const files = decodedVault(
    new Map([
      ["notes.md", "# Notes\n\n[to](two.md)\n"],
      ["one.md", "# One\n"],
      ["two.md", "# Two\n"],
    ]),
  )
  const after = reading(TEST_CLAIMS, assemble(TEST_CLAIMS, files), {
    read: before,
    delta: { upserts: [["notes.md", { nodes: [] }]], removes: [] },
  })
  expect(pointedAt(after, "one.md")).toBe("")
  expect(pointedAt(after, "two.md")).toBe("notes.md")
  // The key is GONE rather than holding an empty list, which is what a rebuild
  // would have and is the line another copy of this gets wrong.
  expect(after.pointing.files.has("one.md")).toBe(false)
})

// A WIKILINK IS FILED BY ITS NAME, so a file arriving that no link writes
// moves nothing in the index — and still re-aims the link, because the reading
// resolves it against the revision's own membership.
test("a namesake arriving moves no key, and the link now finds the nearer file", () => {
  const before = readingOfVault({
    "rooms/Note.md": "# Rooms\n",
    "garden/beds.md": "# Beds\n\n[[Note]]\n",
  })
  expect(pointedAt(before, "rooms/Note.md")).toBe("garden/beds.md")
  const files = decodedVault(
    new Map([
      ["rooms/Note.md", "# Rooms\n"],
      ["garden/Note.md", "# Garden\n"],
      ["garden/beds.md", "# Beds\n\n[[Note]]\n"],
    ]),
  )
  const after = reading(TEST_CLAIMS, assemble(TEST_CLAIMS, files), {
    read: before,
    delta: { upserts: [], removes: [] },
  })
  expect(after.pointing).toBe(before.pointing)
  expect(pointedAt(after, "rooms/Note.md")).toBe("")
  expect(pointedAt(after, "garden/Note.md")).toBe("garden/beds.md")
})
