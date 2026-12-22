/**
 * A BY-NAME ANSWER CARRIED ACROSS REVISIONS, held to the walk it replaces.
 *
 * `./conventions.ts` makes one claim, so this file has two kinds of assertion
 * in it:
 *
 * - THE ANSWER IS THE SAME ANSWER. At every revision of a scripted sequence
 *   the carried convention equals the one the plain walk gives — the REFERENCE
 *   ARM being `./node.ts`'s own `inboxIn` over the outline list each reader
 *   used to build for itself — and so does the READING above it, `inboxHeldIn`
 *   held against `inboxHeldOf`.
 * - AND IT REALLY WAS CARRIED. The walk runs once per PATH-SET CHANGE and not
 *   once per revision, counted over the same sequence against an oracle
 *   computed from the corpus rather than from the thing under test.
 *
 * The count is read off IDENTITY, which is the carrier's own contract rather
 * than an instrument bolted onto it: a convention that is carried is handed
 * back as the same object, so `next !== held` is exactly "the walk ran".
 *
 * THE REVISIONS ARE BUILT THE WAY THE STORE BUILDS THEM (`@olai/ops`'
 * `codec.ts`): the set is `assemble`d from the files, the view is PATCHED from
 * the one before it, and the carrier is handed the same two lists the store
 * publishes beside a snapshot.
 */
import { TEST_CLAIMS } from "@olai/format/testlib"
import { expect, test } from "bun:test"
import { Result } from "effect"

import {
  type Convention,
  conventionServed,
  type PathSet,
  type PathsMoved,
} from "./conventions.ts"
import type { Document } from "./document.ts"
import { bodiedDocument } from "./read.ts"
import { bodyKind } from "./kinds.ts"
import { type Verdict } from "./verdict.ts"
import { EQUIVALENCE_LIMIT_MS, nodesOf, outlineOf, seeded } from "./fixtures.testlib.ts"
import { inboxHeldIn, inboxHeldOf } from "./inbox.ts"
import { inboxIn } from "./node.ts"
import type { SetDelta } from "./patch.ts"
import { assemble, documentAt, type OutlineSet, outlinePaths } from "./set.ts"
import { type Reading, validate } from "./validate.ts"

// ── the corpus, and the revisions it is read in ────────────────────────

/** A corpus as the fixtures spell one: path → the file's JSONL. */
type Corpus = Record<string, string>

/** One capture, so an inbox file has something in it to count. A todo, which
 *  is what `inboxHeldOf` counts, so a step that moves WHICH file the inbox is
 *  moves the NUMBER as well — a carried answer gone stale shows up in the
 *  reading and not only in the path. */
const capture = (which: string): string =>
  `{"id":"c-${which}","ord":"a0","title":"the ${which} capture","todo":true}`

const GARDEN = [
  `{"id":"herbs","ord":"a0","title":"the herb bed"}`,
  `{"id":"kitchen","ord":"a1","title":"the kitchen"}`,
].join("\n")

const START: Corpus = {
  "garden.olai": GARDEN,
  "_olai/Inbox.olai": [capture("first"), capture("second")].join("\n"),
}

const decoded = (
  files: Corpus,
): Map<string, Result.Result<Document, Verdict>> =>
  new Map(
    Object.entries(files).map(([path, text]) => [
      path,
      Result.succeed<Document>(
        bodyKind(TEST_CLAIMS, path) !== null ? bodiedDocument(TEST_CLAIMS, path, text) : outlineOf(text, path),
      ),
    ]),
  )

/** …and what moved between two of them, in the patcher's own vocabulary. */
const deltaOf = (before: Corpus, after: Corpus): SetDelta => ({
  upserts: Object.entries(after)
    .filter(([file, text]) => before[file] !== text)
    .map(([file, text]) =>
      [file, { nodes: bodyKind(TEST_CLAIMS, file) === null ? nodesOf(text, file) : [] }] as const
    ),
  removes: Object.keys(before).filter((file) => !(file in after)),
})

interface Revision {
  readonly read: Reading
  readonly moved: PathsMoved
}

const movedOf = (before: Corpus, after: Corpus): PathsMoved => ({
  changed: Object.keys(after).filter((file) => before[file] !== after[file]),
  removed: Object.keys(before).filter((file) => !(file in after)),
})

const revised = (files: Corpus, before?: readonly [Corpus, Reading]): Revision => {
  const outcome = validate(TEST_CLAIMS,
    assemble(TEST_CLAIMS, decoded(files)),
    before === undefined ? undefined : { read: before[1], delta: deltaOf(before[0], files) },
  )
  if (Result.isFailure(outcome)) {
    throw new Error(
      `the script published a set nobody could serve: ${
        outcome.failure.findings.map((error) => `${error.file}:${error.line} ${error.message}`)
          .join("; ")
      }`,
    )
  }
  return {
    read: outcome.success,
    moved: before === undefined
      ? { changed: Object.keys(files), removed: [] }
      : movedOf(before[0], files),
  }
}

const without = (files: Corpus, file: string): Corpus => {
  const rest = { ...files }
  delete rest[file]
  return rest
}

// ── the arms ───────────────────────────────────────────────────────────

/** THE REFERENCE ARM — the walk the reader ran for itself before there was
 *  anything to carry, kept verbatim. */
const walkedInbox = (set: OutlineSet): string | undefined => inboxIn(TEST_CLAIMS, outlinePaths(set))

/** A carrier, as this harness drives one — the real ones and the broken ones
 *  wear the same shape, so nothing here knows which it is holding. */
type Carrier = (
  set: OutlineSet,
  moved: PathsMoved,
  held: Convention | undefined,
) => Convention

const CARRIED: Carrier = (set, moved, held) => conventionServed(TEST_CLAIMS, inboxIn, set, moved, held)

// ── the script ─────────────────────────────────────────────────────────

interface Step {
  readonly what: string
  readonly to: (files: Corpus) => Corpus
}

const SCRIPT: ReadonlyArray<Step> = [
  {
    what: "a title edited — no path moves (the hot case)",
    to: (files) => ({ ...files, "garden.olai": GARDEN.replace("herb bed", "herb patch") }),
  },
  {
    what: "a record added to the inbox — no path moves",
    to: (files) => ({
      ...files,
      "_olai/Inbox.olai": `${files["_olai/Inbox.olai"]}\n${capture("third")}`,
    }),
  },
  {
    what: "an ordinary file added",
    to: (files) => ({ ...files, "shed.olai": `{"id":"shed","ord":"a0","title":"the shed"}` }),
  },
  {
    what: "a SHALLOWER inbox added — the answer moves with the path set",
    to: (files) => ({ ...files, "_olai/inbox.olai": capture("root") }),
  },
  {
    what: "an unrelated file removed",
    to: (files) => without(files, "shed.olai"),
  },
  {
    what: "the shallow inbox RENAMED to a name no convention reads",
    to: (files) => ({ ...without(files, "_olai/inbox.olai"), "kept.olai": capture("root") }),
  },
  {
    what: "a CASE-ONLY rename of the inbox — Inbox.olai → INBOX.olai",
    to: (files) => ({ ...without(files, "_olai/Inbox.olai"), "_olai/INBOX.olai": capture("root") }),
  },
  {
    what: "another title edited — no path moves",
    to: (files) => ({ ...files, "garden.olai": GARDEN.replace("kitchen", "scullery") }),
  },
  {
    what: "the inbox file EMPTIED — served still, holding nothing",
    to: (files) => ({ ...files, "_olai/Inbox.olai": "" }),
  },
  {
    what: "…and filled again",
    to: (files) => ({ ...files, "_olai/Inbox.olai": capture("root") }),
  },
  {
    what: "the inbox removed — there is none, and undefined is the answer",
    to: (files) => without(files, "_olai/Inbox.olai"),
  },
  {
    what: "an inbox minted where olai mints one",
    to: (files) => ({ ...files, "_olai/InBoX.olai": capture("minted") }),
  },
  {
    what: "every capture marked done — the count moves, the path set does not",
    to: (files) => ({
      ...files,
      "_olai/InBoX.olai": (files["_olai/InBoX.olai"] as string)
        .replaceAll(`"todo":true`, `"done":true`),
    }),
  },
]

// ── the run ────────────────────────────────────────────────────────────

interface Round {
  readonly what: string
  /** The walk ran — read off identity, which is the carrier's contract. */
  readonly walked: boolean
  /** THE ORACLE, computed from the revision rather than from the carrier. */
  readonly moved: boolean
  readonly wrong: ReadonlyArray<string>
}

const sameMembers = (
  before: ReadonlySet<string>,
  after: ReadonlySet<string>,
): boolean => before.size === after.size && [...after].every((path) => before.has(path))

const servedIn = (read: Reading): ReadonlySet<string> =>
  new Set(read.set.documents.map((document) => document.path))

const run = (carrier: Carrier): ReadonlyArray<Round> => {
  let files = START
  let revision = revised(files)
  let held = carrier(revision.read.set, revision.moved, undefined)
  let paths = servedIn(revision.read)
  const rounds: Array<Round> = []

  for (const step of SCRIPT) {
    const next = step.to(files)
    const after = revised(next, [files, revision.read])
    files = next
    revision = after
    const { read, moved } = after

    const nextHeld = carrier(read.set, moved, held)
    const walked = nextHeld !== held
    const now = servedIn(read)
    const movedPaths = !sameMembers(paths, now)
    held = nextHeld
    paths = now

    const wrong: Array<string> = []
    const walkedFile = walkedInbox(read.set)
    if (held.file !== walkedFile) {
      wrong.push(`inbox file: carried ${held.file} against walked ${walkedFile}`)
    }
    if (!Bun.deepEquals(inboxHeldIn(read.derived, held.file), inboxHeldOf(read.set, read.derived))) {
      wrong.push(`the inbox count`)
    }
    rounds.push({ what: step.what, walked, moved: movedPaths, wrong })
  }
  return rounds
}

// ── the differential ───────────────────────────────────────────────────

const CARRIED_ROUNDS = run(CARRIED)

test("the carried answer is the walked answer, at every step of the script", () => {
  expect(CARRIED_ROUNDS.filter((round) => round.wrong.length > 0)).toEqual([])
})

test("the walk runs once per path-set change, and never per revision", () => {
  expect(CARRIED_ROUNDS.map((round) => [round.what, round.walked]))
    .toEqual(CARRIED_ROUNDS.map((round) => [round.what, round.moved]))
})

test("the hot case is covered, and the script really does move the path set", () => {
  expect(CARRIED_ROUNDS.filter((round) => !round.moved).length).toBeGreaterThanOrEqual(4)
  expect(CARRIED_ROUNDS.filter((round) => round.moved).length).toBeGreaterThanOrEqual(5)
})

// ── the departure the store did not name ───────────────────────────────

test("a departure the delta never names is caught by the count", () => {
  const files: Corpus = { ...START, "_olai/inbox.olai": capture("root") }
  const first = revised(files)
  const held = conventionServed(TEST_CLAIMS, inboxIn, first.read.set, first.moved, undefined)
  expect(held.file).toBeUndefined()

  const after = revised(without(files, "_olai/inbox.olai"))
  const SILENT: PathsMoved = { changed: [], removed: [] }
  const next = conventionServed(TEST_CLAIMS, inboxIn, after.read.set, SILENT, held)
  expect(next).not.toBe(held)
  expect(next.file).toBe("_olai/Inbox.olai")
})

// ── the mutation proof ─────────────────────────────────────────────────

const NEVER: Carrier = (set, moved, held) =>
  held ?? conventionServed(TEST_CLAIMS, inboxIn, set, moved, undefined)

const namedMoved = (
  held: PathSet,
  moved: PathsMoved,
  serves: (path: string) => boolean,
): boolean => {
  for (const path of moved.removed) if (held.has(path)) return true
  for (const path of moved.changed) if (serves(path) !== held.has(path)) return true
  return false
}

const DELTA_ONLY: Carrier = (set, moved, held) => {
  if (held !== undefined && !namedMoved(held.paths, moved, (path) => documentAt(set, path) !== undefined)) {
    return held
  }
  return conventionServed(TEST_CLAIMS, inboxIn, set, moved, undefined)
}

const COUNT_ONLY: Carrier = (set, moved, held) =>
  held !== undefined && held.paths.size === set.documents.length
    ? held
    : conventionServed(TEST_CLAIMS, inboxIn, set, moved, undefined)

const ALWAYS: Carrier = (set, moved) => conventionServed(TEST_CLAIMS, inboxIn, set, moved, undefined)

test("a carrier that never re-walks is caught by the answers", () => {
  expect(run(NEVER).filter((round) => round.wrong.length > 0).length).toBeGreaterThan(0)
})

test("a carrier that skips the count is caught by the unnamed departure", () => {
  const files: Corpus = { ...START, "_olai/inbox.olai": capture("root") }
  const first = revised(files)
  const held = DELTA_ONLY(first.read.set, first.moved, undefined)
  const after = revised(without(files, "_olai/inbox.olai"))
  const next = DELTA_ONLY(after.read.set, { changed: [], removed: [] }, held)
  expect(next).toBe(held)
  expect(next.file).not.toBe(walkedInbox(after.read.set))
})

test("a carrier that skips the delta is caught by a rename", () => {
  const wrong = run(COUNT_ONLY).filter((round) => round.wrong.length > 0)
  expect(wrong.length).toBeGreaterThan(0)
  expect(wrong.some((round) => round.what.includes("RENAMED"))).toBe(true)
})

test("a carrier that re-walks every revision answers correctly and fails the count", () => {
  const rounds = run(ALWAYS)
  expect(rounds.filter((round) => round.wrong.length > 0)).toEqual([])
  expect(rounds.every((round) => round.walked)).toBe(true)
  expect(rounds.some((round) => !round.moved)).toBe(true)
})

// ── the same claim over generated sequences ────────────────────────────

const POOL = [
  "a.olai",
  "b.olai",
  "wing/a.olai",
  "wing.olai",
  "notes.md",
  "_olai/inbox.olai",
  "_olai/INBOX.olai",
  "wing/Inbox.olai",
  "_olai/InBoX.olai",
  "deep/down/Inbox.olai",
] as const

const holding = (at: number, revision: number): string =>
  bodyKind(TEST_CLAIMS, POOL[at] as string) !== null
    ? `a note, revised ${revision}`
    : `{"id":"g${at}","ord":"a0","title":"file ${at} at ${revision}","todo":true}`

const sequenceOf = (seed: number, steps: number): ReadonlyArray<Corpus> => {
  const random = seeded(seed)
  const corpora: Array<Corpus> = []
  let files: Corpus = { "a.olai": holding(0, 0) }
  for (let revision = 1; revision <= steps; revision++) {
    const at = Math.floor(random() * POOL.length)
    const path = POOL[at] as string
    const roll = random()
    const next = { ...files }
    if (!(path in next)) next[path] = holding(at, revision)
    else if (roll < 0.3) delete next[path]
    else if (roll < 0.5) next[path] = ""
    else next[path] = holding(at, revision)
    files = Object.keys(next).length === 0 ? files : next
    corpora.push(files)
  }
  return corpora
}

test("over generated sequences: same answers, and the walks are the path-set changes", () => {
  let revisions = 0
  let walked = 0
  let quiet = 0
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    let files: Corpus = { "a.olai": holding(0, 0) }
    let revision = revised(files)
    let held = conventionServed(TEST_CLAIMS, inboxIn, revision.read.set, revision.moved, undefined)
    let paths = servedIn(revision.read)

    for (const next of sequenceOf(seed, 60)) {
      const after = revised(next, [files, revision.read])
      files = next
      revision = after
      const { read, moved } = after
      revisions++

      const nextHeld = conventionServed(TEST_CLAIMS, inboxIn, read.set, moved, held)
      const walkedNow = nextHeld !== held
      held = nextHeld

      const now = servedIn(read)
      const movedPaths = !sameMembers(paths, now)
      paths = now

      expect(walkedNow).toBe(movedPaths)
      expect(held.file).toBe(walkedInbox(read.set))
      expect(inboxHeldIn(read.derived, held.file)).toEqual(inboxHeldOf(read.set, read.derived))

      walked += walkedNow ? 1 : 0
      if (!movedPaths) quiet++
    }
  }
  expect(revisions).toBe(480)
  expect(quiet).toBeGreaterThan(revisions / 4)
  expect(walked).toBeLessThan(revisions)
}, EQUIVALENCE_LIMIT_MS)
