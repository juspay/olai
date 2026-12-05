/**
 * TYPED PROPERTIES, at the floor: what a vault declares, what a value has to
 * be, and the two spellings that get normalised into one.
 *
 * The doors are tested where they are (`@olai/ops`' `plan.test.ts` for the five
 * that write a property, `./validate.test.ts` for the file that lands broken);
 * this file is the RULE they all reach, asked once per kind and once per
 * accepted spelling. Which is the split the sentence itself has: it is written
 * once in `./typing.ts` and worn twice, so it is proved once here rather than
 * twice at the doors.
 */
import { TEST_CLAIMS } from "@olai/format/testlib"
import { expect, test } from "bun:test"

import { derive } from "./derive.ts"
import { nodesOfFiles } from "./fixtures.testlib.ts"
import {
  BOOTSTRAP,
  type ContributedKind,
  canonicalDate,
  type Declared,
  declarationsOf,
  declaringOf,
  isDigitRun,
  isPathShaped,
  isReference,
  type KindVocabulary,
  NO_KINDS,
  NO_TYPING,
  offsetIn,
  PATH_BASES,
  PROP_KINDS,
  type PropType,
  referenceKeys,
  RETIRED_KINDS,
  sameTyping,
  storedValue,
  type Typed,
  unfitHeld,
  variantsOf,
  withClaims,
  wrongDeclaration,
  wrongValue,
} from "./typing.ts"
import { Result } from "effect"

/**
 * A vault that declares one of every kind, with the rosters the reference kinds
 * point at — the corpus nearly every case below is asked of.
 *
 * The keys are the live board's own (`https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/typed-properties.md`
 * audited them), because a fixture that invented its vocabulary would be
 * proving something about a vault nobody has.
 */
const FILES = {
  "_olai/Properties.olai": [
    `{"id":"prop-merge","ord":"a0","title":"merge","custom":{"type":"ref"}}`,
    `{"id":"auto","parent":"prop-merge","ord":"a0","title":"automatic"}`,
    `{"id":"human","parent":"prop-merge","ord":"a1","title":"the human merges"}`,
    `{"id":"prop-dispatched","ord":"a1","title":"dispatched","custom":{"type":"date"}}`,
    `{"id":"prop-pr","ord":"a2","title":"pr","custom":{"type":"int"}}`,
    `{"id":"prop-worktree","ord":"a3","title":"worktree","custom":{"type":"path"}}`,
    `{"id":"prop-brief","ord":"a4","title":"brief","custom":{"type":"doc"}}`,
    `{"id":"prop-agent","ord":"a5","title":"agent","custom":{"type":"ref","under":"agents-roster"}}`,
    `{"id":"prop-item","ord":"a6","title":"item","custom":{"type":"node"}}`,
    `{"id":"prop-from","ord":"a7","title":"from","custom":{"type":"text"}}`,
  ].join("\n"),
  "orchestrator/agents.olai": [
    `{"id":"agents-roster","ord":"a0","title":"the agents"}`,
    `{"id":"claude","parent":"agents-roster","ord":"a0","title":"Claude"}`,
    `{"id":"grok","parent":"agents-roster","ord":"a1","title":"Grok"}`,
    `{"id":"pi","parent":"agents-roster","ord":"a2","title":"pi"}`,
    `{"id":"a-mirror","parent":"agents-roster","ord":"a3","mirror":"lane"}`,
  ].join("\n"),
  "orchestrator/lanes.olai": [
    `{"id":"lane","ord":"a0","title":"the doc-backlinks lane"}`,
  ].join("\n"),
}

const derived = derive(TEST_CLAIMS, nodesOfFiles(FILES))

/** The `.md` files this directory serves — what a `doc` value may resolve to.
 *  Written as a set rather than assembled through `setOf`, because the check
 *  reads exactly this and a fixture that built a whole `OutlineSet` for it
 *  would be proving something about the assembly. */
const DOCUMENTS: ReadonlySet<string> = new Set(["briefs/pdb.md", "docs/format.md"])

const typed: Typed = {
  declarations: declarationsOf(derived, NO_KINDS),
  derived,
  documents: DOCUMENTS,
  kinds: NO_KINDS,
}

/** What is wrong with a value on a record of `orchestrator/lanes.olai` — the
 *  file the live board's lanes are in, so a relative `doc` is resolved from one
 *  directory in, exactly as it is on the real one. */
const wrong = (key: string, value: string): string | undefined =>
  wrongValue(typed, "orchestrator/lanes.olai", key, value)

/** An instant with a known offset, so the normaliser's one impure input is a
 *  constant here rather than the machine's zone. */
const NOW = "2026-08-25T10:06:00-04:00"

/** What a door would STORE, or the sentence it refuses with. */
const stored = (key: string, value: string): string =>
  Result.match(storedValue(typed, "orchestrator/lanes.olai", key, value, NOW), {
    onSuccess: (held) => held,
    onFailure: (said) => `REFUSED: ${said}`,
  })

// ── what a vault declares ──────────────────────────────────────────────

test("a directory with no Properties.olai declares nothing, and every key is text", () => {
  const bare = derive(TEST_CLAIMS, nodesOfFiles({ "a.olai": `{"id":"one","ord":"a0","title":"one"}` }))
  expect(declarationsOf(bare, NO_KINDS)).toEqual(NO_TYPING)
  expect(
    wrongValue(
      { declarations: declarationsOf(bare, NO_KINDS), derived: bare, documents: new Set(), kinds: NO_KINDS },
      "a.olai",
      "dispatched",
      "2026-08-25 10:06 (sweep queue #5)",
    ),
  ).toBeUndefined()
})

test("the declarations are the file's TOP LEVEL, one per key, and the variants are children", () => {
  expect([...typed.declarations.keys()]).toEqual([
    "merge",
    "dispatched",
    "pr",
    "worktree",
    "brief",
    "agent",
    "item",
    "from",
  ])
  // A variant is not a key: `auto` hangs under `merge` and declares nothing.
  expect(typed.declarations.has("automatic")).toBe(false)
})

test("a ref with no `under` takes its variants from the declaration's own children", () => {
  const merge = typed.declarations.get("merge")
  expect(merge?.type).toEqual({ kind: "ref" })
  expect(variantsOf(derived, merge!)).toEqual(["auto", "human"])
})

test("a ref WITH `under` takes them from that node, and a mirror filed there is not one", () => {
  const agent = typed.declarations.get("agent")
  expect(agent?.type).toEqual({ kind: "ref", under: "agents-roster" })
  // `a-mirror` sits under the roster and is a placement — a second view of
  // something, never a variant.
  expect(variantsOf(derived, agent!)).toEqual(["claude", "grok", "pi"])
})

test("the variants are IDS, and a title is not one", () => {
  // `auto` is the id; `automatic` is the title. The value is the id, which is
  // the pin and mirror rule: names rename, ids don't. Nothing resolves the id
  // to the title for display yet — the id is what a chip draws.
  expect(wrong("merge", "auto")).toBeUndefined()
  expect(wrong("merge", "automatic")).toBeDefined()
})

test("two readings of one vault DECLARE the same thing, and a moved declaration does not", () => {
  expect(sameTyping(typed.declarations, declarationsOf(derive(TEST_CLAIMS, nodesOfFiles(FILES)), NO_KINDS))).toBe(true)
  const moved = derive(TEST_CLAIMS, nodesOfFiles({
    ...FILES,
    "_olai/Properties.olai": FILES["_olai/Properties.olai"]
      .replace(`"type":"date"`, `"type":"int"`),
  }))
  expect(sameTyping(typed.declarations, declarationsOf(moved, NO_KINDS))).toBe(false)
})

// WHICH KEYS THE REFERENCES TABLE READS — the vault's own declarations,
// narrowed to the three kinds that name something. It is a reading of its own
// because the table is built where no vocabulary is in hand, and because what
// it answers decides when the property entries are re-filed.
test("the reference keys are the `doc`, `ref` and `node` ones, and nothing else", () => {
  expect([...referenceKeys(derived).keys()]).toEqual(["merge", "brief", "agent", "item"])
  // …and every one of them is the declaration the vault made, where it made it.
  expect(referenceKeys(derived).get("agent")).toEqual({
    type: { kind: "ref", under: "agents-roster" },
    at: "prop-agent",
  })
  expect(isReference(typed.declarations.get("pr"))).toBe(false)
  expect(isReference(typed.declarations.get("worktree"))).toBe(false)
  expect(isReference(undefined)).toBe(false)
})

test("a vault with no declarations file declares no reference key", () => {
  const bare = derive(TEST_CLAIMS, nodesOfFiles({ "a.olai": `{"id":"one","ord":"a0","title":"one"}` }))
  expect(referenceKeys(bare)).toEqual(NO_TYPING)
})

// THE VOCABULARY CANNOT MOVE IT, which is what lets the table be filed with
// no kinds in hand: a plugin's claim declares its own contributed kind and
// nothing else, so it can neither add a reference key nor take one away.
test("a plugin's claimed key is no reference key, whatever it claims", () => {
  const claiming: ContributedKind = {
    kind: "widget-claiming",
    takes: "`widget-claiming`",
    admits: () => true,
    claims: "lane",
  }
  const kinds: KindVocabulary = {
    built: new Map([[claiming.kind, claiming]]),
    enabled: new Map([[claiming.kind, claiming]]),
  }
  expect(declarationsOf(derived, kinds).get("lane")?.type)
    .toEqual({ kind: "contributed", word: "widget-claiming" })
  expect([...referenceKeys(derived).keys()]).toEqual(["merge", "brief", "agent", "item"])
  // …and the fold is still the fold: asking for the claims back does not
  // disturb what the table read.
  expect(declarationsOf(derived, NO_KINDS).has("lane")).toBe(false)
})

// ── the seven kinds ────────────────────────────────────────────────────

test("text takes anything, which is what DECLARING it is for", () => {
  // `from` is provenance — a sentence by nature — and the declaration is the
  // durable blessing rather than an absence somebody could tidy away.
  expect(wrong("from", "the human, over lunch on the 19th")).toBeUndefined()
})

test("a date refuses a date with a story stapled on, and names the two shapes", () => {
  expect(wrong("dispatched", "2026-08-25T10:06:00-04:00")).toBeUndefined()
  expect(wrong("dispatched", "2026-08-25")).toBeUndefined()
  const said = wrong("dispatched", "2026-08-25 10:06 (sweep queue #5)")
  expect(said).toContain("`dispatched` is a date")
  expect(said).toContain("the story goes in the note")
})

test("an int is a digit run, and the refusal says which digits are not allowed", () => {
  expect(wrong("pr", "193")).toBeUndefined()
  expect(wrong("pr", "0")).toBeUndefined()
  const said = wrong("pr", "https://github.com/juspay/olai/pull/193")
  expect(said).toContain("`pr` is a whole number")
  expect(said).toContain("no leading zeros")
  expect(wrong("pr", "0193")).toBeDefined()
  expect(wrong("pr", "+193")).toBeDefined()
  expect(wrong("pr", "1_000")).toBeDefined()
  expect(wrong("pr", "193 (merged)")).toBeDefined()
})

test("a path is one run with no spaces in it, and the remark is refused", () => {
  expect(wrong("worktree", ".worktrees/doc-backlinks-index")).toBeUndefined()
  expect(wrong("worktree", "/home/srid/code/olai")).toBeUndefined()
  expect(wrong("worktree", ".worktrees/doc-backlinks-index (resumed)")).toContain(
    "no spaces in it",
  )
})

test("a doc resolves against the naming outline's own directory", () => {
  // Written on a record of `orchestrator/lanes.olai`, so `../briefs/pdb.md` is
  // the served document and a bare `briefs/pdb.md` is not.
  expect(wrong("brief", "../briefs/pdb.md")).toBeUndefined()
  const said = wrong("brief", "briefs/pdb.md")
  expect(said).toContain("orchestrator/briefs/pdb.md")
  expect(said).toContain("no such `.md` file is served")
})

test("a ref with no `under` reads as a sum, and one with it names the place", () => {
  expect(wrong("merge", "auto")).toBeUndefined()
  expect(wrong("merge", "AUTO: grok review folded + CI green")).toContain(
    "`merge` is `auto` | `human`",
  )
  expect(wrong("agent", "claude")).toBeUndefined()
  const said = wrong("agent", "claude-opus (the #336 author session, resumed)")
  expect(said).toContain("names a node under `agents-roster`")
  expect(said).toContain("`claude`, `grok`, `pi`")
})

test("a ref value close enough to be a typo of a variant is offered it", () => {
  expect(wrong("agent", "clade")).toContain("did you mean `claude`?")
})

test("a node value is any node in the set, and a mirror is not one", () => {
  expect(wrong("item", "lane")).toBeUndefined()
  expect(wrong("item", "a-mirror")).toContain("is a mirror")
  expect(wrong("item", "no-such-node")).toContain("is not one this set declares")
})

test("a DANGLING ref value is flagged the way a dangling edge is — with a did-you-mean", () => {
  // The roster node is deleted while a lane still names it. The value goes
  // stale exactly as an `after` edge does, and the sentence offers the nearest
  // thing that still exists.
  const without = derive(TEST_CLAIMS, nodesOfFiles({
    ...FILES,
    "orchestrator/agents.olai": FILES["orchestrator/agents.olai"]
      .split("\n")
      .filter((line) => !line.includes(`"id":"grok"`))
      .join("\n"),
  }))
  const after: Typed = {
    declarations: declarationsOf(without, NO_KINDS),
    derived: without,
    documents: DOCUMENTS,
    kinds: NO_KINDS,
  }
  expect(wrongValue(after, "orchestrator/lanes.olai", "agent", "grok")).toContain(
    "names a node under `agents-roster`",
  )
})

test("a LIST is checked member by member, and the sentence quotes the bad one", () => {
  // No door writes one — `outlines_prop` and `outlines_add`'s map are text — so this arm
  // is reached by a hand-edited file alone, and it still has to answer.
  expect(wrong("pr", "190")).toBeUndefined()
  expect(wrongValue(typed, "orchestrator/lanes.olai", "pr", ["190", "191"])).toBeUndefined()
  expect(wrongValue(typed, "orchestrator/lanes.olai", "pr", ["190", "#191"]))
    .toContain(`"#191"`)
})

// ── the two normalisation tables ───────────────────────────────────────

/** ACCEPTED SPELLINGS → THE ONE STORED SPELLING. Each row is a thing somebody
 *  reasonably types and the single form the vault ends up holding — "one name,
 *  one spelling", which is the divergence sweep's lesson applied to a value. */
const NORMALISED: ReadonlyArray<readonly [string, string]> = [
  ["2026-08-25", "2026-08-25"],
  ["  2026-08-25  ", "2026-08-25"],
  ["2026-8-5", "2026-08-05"],
  // The day page's own leniency: a space where ISO writes `T`.
  ["2026-08-25 10:06", "2026-08-25T10:06:00-04:00"],
  ["2026-08-25T10:06", "2026-08-25T10:06:00-04:00"],
  ["2026-08-25T10:06:07", "2026-08-25T10:06:07-04:00"],
  // A value that already carries an offset keeps it — it names ONE instant, and
  // re-stamping it with the writer's zone would move it.
  ["2026-08-25T10:06:00-07:00", "2026-08-25T10:06:00-07:00"],
  ["2026-08-25T10:06Z", "2026-08-25T10:06:00+00:00"],
  // `Z` AND `+00:00` ARE ONE OFFSET AND TWO SPELLINGS: the numeric one is what
  // `outlines_done` writes for every offset including zero, so it is the one this
  // format holds — and UTC does not get to be the single zone in which two
  // files meaning the same thing differ byte for byte.
  ["2026-08-25T10:06:00Z", "2026-08-25T10:06:00+00:00"],
  // Seconds and no further (`./stamp.ts`'s rule), so a fraction is dropped
  // rather than carried into a spelling nothing else writes.
  ["2026-08-25T10:06:07.482-04:00", "2026-08-25T10:06:07-04:00"],
]

test("a date's accepted spellings all store the ONE spelling outlines_done writes", () => {
  for (const [written, held] of NORMALISED) {
    expect(stored("dispatched", written)).toBe(held)
  }
})

/** REFUSED SHAPES. Every one of them is a date somebody could believe in and
 *  none of them is a value this vault will hold. */
const REFUSED: ReadonlyArray<string> = [
  "2026-08-25 10:06 (sweep queue #5)",
  "yesterday",
  "25/08/2026",
  "Aug 25 2026",
  "2026-02-30",
  "2026-08-25T25:06:00-04:00",
  "2026-08-25T10:70:00-04:00",
  "",
  "soon",
]

test("a date's refused shapes are refused, each of them", () => {
  for (const written of REFUSED) {
    expect(stored("dispatched", written)).toStartWith("REFUSED:")
  }
})

test("the stored spelling is what the VALIDATOR accepts, which is what makes one rule", () => {
  // The door normalises and then checks with the same function the validator
  // reports through, so a value a door writes can never be one the validator
  // is about to refuse. Asked of every accepted spelling rather than argued.
  for (const [written] of NORMALISED) {
    expect(wrong("dispatched", stored("dispatched", written))).toBeUndefined()
  }
})

test("a date with a clock face and NO offset is not canonical on disk", () => {
  // The door supplies the offset from the clock the write is stamped with; a
  // hand edit has no such door, so `2026-08-25T10:06:00` is a broken file
  // naming the key rather than a value the validator quietly accepts.
  expect(canonicalDate("2026-08-25T10:06:00", null)).toBeUndefined()
  expect(canonicalDate("2026-08-25T10:06:00", "-04:00")).toBe("2026-08-25T10:06:00-04:00")
  expect(wrong("dispatched", "2026-08-25T10:06:00")).toContain("write the offset too")
})

test("the offset comes from the clock the write is stamped with", () => {
  expect(offsetIn(NOW)).toBe("-04:00")
  expect(offsetIn("2026-08-25T14:06:00Z")).toBe("Z")
  expect(offsetIn("2026-08-25")).toBeUndefined()
})

test("a typed value is trimmed and a text one is not", () => {
  expect(stored("pr", "  193  ")).toBe("193")
  expect(stored("agent", " claude ")).toBe("claude")
  // Somebody's text, and a sentence that ends in a space is still that sentence.
  expect(stored("from", "  the human, over lunch  ")).toBe("  the human, over lunch  ")
})

test("an int and a path have one shape each, asked directly", () => {
  expect(isDigitRun("0")).toBe(true)
  expect(isDigitRun("193")).toBe(true)
  expect(isDigitRun("0193")).toBe(false)
  expect(isDigitRun("-1")).toBe(false)
  expect(isDigitRun("")).toBe(false)
  expect(isPathShaped(".worktrees/x")).toBe(true)
  expect(isPathShaped("a b")).toBe(false)
  expect(isPathShaped("")).toBe(false)
})

// ── where the recursion grounds ────────────────────────────────────────

test("the bootstrap table is the words a declaration says about itself", () => {
  expect([...BOOTSTRAP.keys()]).toEqual(["type", "under", "base"])
  // `type` is a closed word list — the seven kinds, and the union above is what
  // that list is checked against, so an eighth kind cannot be added to one
  // without the other.
  expect(PROP_KINDS).toEqual(["text", "date", "int", "path", "doc", "ref", "node"])
  // ...and so is `base`, for the same reason one word over: the two bases are a
  // fact about this format, so a vault cannot add a third by writing a node.
  expect(PATH_BASES).toEqual(["root", "file"])
})

test("a bad type is refused naming the legal kinds and each one's shape", () => {
  const bent = derive(TEST_CLAIMS, nodesOfFiles({
    "_olai/Properties.olai": `{"id":"p","ord":"a0","title":"took","custom":{"type":"took"}}`,
  }))
  const said = wrongDeclaration(bent, bent.byId.get("p")!, new Set(), NO_KINDS)?.said
  expect(said).toContain("`type` is `took`, which is not a property type")
  expect(said).toContain("`text` (anything)")
  expect(said).toContain("`date` (an ISO day or instant)")
  expect(said).toContain("`int` (a digit run)")
  expect(said).toContain("`path` (no whitespace; optional `base`)")
  expect(said).toContain("`doc` (a served `.md`; optional `base`)")
  expect(said).toContain("`ref` (a child's id; `under` names the parent)")
  expect(said).toContain("`node` (any node id).")
  expect(said?.endsWith(".")).toBe(true)
})

test("a RETIRED kind is still a legal declaration, and types its key as plain text", () => {
  // `chat-opens` was a kind chat taught the vault while a note could say where
  // its chat opened. The feature left; the files that declare it did not, and
  // `website/docs/format.md` told people to write exactly this row. A release
  // that turned somebody's `_olai/Properties.olai` red is the same defect as a
  // verdict that moves with a flag the file cannot see.
  const bent = derive(TEST_CLAIMS, nodesOfFiles({
    "_olai/Properties.olai":
      `{"id":"p","ord":"a0","title":"opens","custom":{"type":"chat-opens"}}`,
    "lanes.olai": `{"id":"a","ord":"a0","title":"first","custom":{"opens":"beside"}}`,
  }))
  expect(RETIRED_KINDS).toEqual(["chat-opens"])
  expect(wrongDeclaration(bent, bent.byId.get("p")!, new Set(), NO_KINDS)).toBeUndefined()
  // The key IS declared — the word is kept, so a retype still moves every
  // value of it — and nobody answers for the word, so the value is plain text.
  const declarations = declarationsOf(bent, NO_KINDS)
  expect(declarations.get("opens")?.type).toEqual({ kind: "contributed", word: "chat-opens" })
  expect(
    wrongValue(
      { declarations, derived: bent, documents: new Set(), kinds: NO_KINDS },
      "lanes.olai",
      "opens",
      "anything at all",
    ),
  ).toBeUndefined()
  // ...and it is NOT offered to somebody mistyping a word today: a refusal that
  // named it would be this format advertising a kind it cannot mean.
  const near = derive(TEST_CLAIMS, nodesOfFiles({
    "_olai/Properties.olai":
      `{"id":"p","ord":"a0","title":"opens","custom":{"type":"chat-opened"}}`,
  }))
  const said = wrongDeclaration(near, near.byId.get("p")!, new Set(), NO_KINDS)?.said
  expect(said).toContain("is not a property type")
  expect(said).not.toContain("chat-opens")
})

test("unfitHeld names every existing value that would not fit a newly declared key", () => {
  const derived = derive(TEST_CLAIMS, nodesOfFiles({
    "_olai/Properties.olai":
      `{"id":"prop-brief","ord":"a0","title":"brainstorm","custom":{"type":"doc"}}`,
    "lanes.olai": [
      `{"id":"a","ord":"a0","title":"first","custom":{"brainstorm":"not a path"}}`,
      `{"id":"b","ord":"a1","title":"second","custom":{"brainstorm":"also prose"}}`,
      `{"id":"c","ord":"a2","title":"third","custom":{"brainstorm":"briefs/pdb.md"}}`,
    ].join("\n"),
  }))
  const typed: Typed = {
    declarations: declarationsOf(derived, NO_KINDS),
    derived,
    documents: new Set(["briefs/pdb.md"]),
    kinds: NO_KINDS,
  }
  const unfit = unfitHeld(typed, "brainstorm")
  expect(unfit.map((one) => one.id)).toEqual(["a", "b"])
  expect(unfit[0]).toMatchObject({
    file: "lanes.olai",
    id: "a",
    title: "first",
    value: "not a path",
    members: ["not a path"],
  })
  expect(unfit[0]?.wrong).toContain("names a document")
  const at = derived.byId.get("prop-brief")
  expect(at !== undefined && !("mirror" in at.node)
    ? declaringOf(derived, at.node)?.key
    : undefined).toBe("brainstorm")
})

test("unfitHeld keeps a list's members beside the joined display string", () => {
  const derived = derive(TEST_CLAIMS, nodesOfFiles({
    "_olai/Properties.olai": [
      `{"id":"prop-merge","ord":"a0","title":"merge","custom":{"type":"ref"}}`,
      `{"id":"auto","parent":"prop-merge","ord":"a0","title":"automatic"}`,
    ].join("\n"),
    "lanes.olai":
      `{"id":"lane","ord":"a0","title":"a lane","custom":{"merge":["auto","nope"]}}`,
  }))
  const typed: Typed = {
    declarations: declarationsOf(derived, NO_KINDS),
    derived,
    documents: new Set(),
    kinds: NO_KINDS,
  }
  const unfit = unfitHeld(typed, "merge")
  expect(unfit).toHaveLength(1)
  expect(unfit[0]).toMatchObject({
    value: "auto, nope",
    members: ["auto", "nope"],
  })
})

test("a declaration missing its type is refused naming the same vocabulary", () => {
  const bent = derive(TEST_CLAIMS, nodesOfFiles({
    "_olai/Properties.olai": `{"id":"p","ord":"a0","title":"musts"}`,
  }))
  const said = wrongDeclaration(bent, bent.byId.get("p")!, new Set(), NO_KINDS)?.said
  expect(said).toContain("does not say its `type`")
  expect(said).toContain("`text` (anything)")
  expect(said).toContain("`ref` (a child's id; `under` names the parent)")
  expect(said).toContain("`int` (a digit run)")
})

test("a vault cannot declare `type`, `under` or `base` — the recursion stops in the table", () => {
  const claiming = derive(TEST_CLAIMS, nodesOfFiles({
    ...FILES,
    "_olai/Properties.olai": `${FILES["_olai/Properties.olai"]}\n` +
      `{"id":"prop-type","ord":"a8","title":"type","custom":{"type":"int"}}\n` +
      `{"id":"prop-base","ord":"a9","title":"base","custom":{"type":"text"}}`,
  }))
  expect(declarationsOf(claiming, NO_KINDS).has("type")).toBe(false)
  expect(declarationsOf(claiming, NO_KINDS).has("base")).toBe(false)
})

test("a declaration the reading cannot make is skipped rather than guessed at", () => {
  // Each of these is reported against the declarations file itself
  // (`./validate.test.ts`); what matters here is that NONE of them makes the
  // key half-typed, which would refuse every value of it in a file nobody
  // edited.
  const bent = derive(TEST_CLAIMS, nodesOfFiles({
    "_olai/Properties.olai": [
      `{"id":"p-1","ord":"a0","title":"nokind"}`,
      `{"id":"p-2","ord":"a1","title":"unknown","custom":{"type":"colour"}}`,
      `{"id":"p-3","ord":"a2","title":"stray","custom":{"type":"date","under":"nowhere"}}`,
      `{"id":"p-4","ord":"a3","title":"done","custom":{"type":"text"}}`,
      `{"id":"p-5","ord":"a4","title":"","custom":{"type":"text"}}`,
      `{"id":"p-6","ord":"a5","title":"twice","custom":{"type":"int"}}`,
      `{"id":"p-7","ord":"a6","title":"twice","custom":{"type":"date"}}`,
    ].join("\n"),
  }))
  // FIRST DECLARATION WINS among duplicates, which is `byId`'s rule for a
  // duplicate id and the same argument: the second claim is the mistake.
  //
  // `unknown` IS IN THE MAP and the other five are not, which is the eighth
  // arm arriving rather than a hole: a word the seven do not claim reads as a
  // CONTRIBUTED kind carrying that word, because the reading takes no
  // vocabulary and could not tell `colour` from `sprocket` if it wanted to.
  // What that buys is the word itself, which is what `sameTyping` compares;
  // what it costs is nothing, since the three claims below are exactly the
  // ones the skip used to make.
  expect([...declarationsOf(bent, NO_KINDS).keys()]).toEqual(["unknown", "twice"])
  expect(declarationsOf(bent, NO_KINDS).get("twice")?.type).toEqual({ kind: "int" })
  expect(declarationsOf(bent, NO_KINDS).get("unknown")?.type)
    .toEqual({ kind: "contributed", word: "colour" })
})

test("a contributed kind nobody answers for judges no value, and is still reported", () => {
  const bent = derive(TEST_CLAIMS, nodesOfFiles({
    "_olai/Properties.olai":
      `{"id":"p","ord":"a0","title":"unknown","custom":{"type":"colour"}}`,
    "a.olai": `{"id":"one","ord":"a0","title":"one","custom":{"unknown":"anything at all"}}`,
  }))
  const typed: Typed = {
    declarations: declarationsOf(bent, NO_KINDS),
    derived: bent,
    documents: new Set(),
    kinds: NO_KINDS,
  }
  // PLAIN TEXT, which is the whole of what a kind nobody is answering for
  // costs a vault: the value is still a name and nothing breaks.
  expect(wrongValue(typed, "a.olai", "unknown", "anything at all")).toBeUndefined()
  // ...and the ONE finding is on the declarations file, naming the legal words
  // — the same sentence a build that HAS the plugin would not say at all.
  const said = wrongDeclaration(bent, bent.byId.get("p")!, new Set(), NO_KINDS)?.said
  expect(said).toContain("`type` is `colour`, which is not a property type")
})

test("a kind this build knows is a legal declaration, and holds its values to the plugin's word", () => {
  const KINDS = {
    built: new Map([[
      "sprocket",
      { kind: "sprocket", takes: "`sprocket` (a sprocket id)", admits: (v: string) => /^[0-9a-f-]+$/.test(v) },
    ]]),
    enabled: new Map<string, ContributedKind>(),
  }
  const bent = derive(TEST_CLAIMS, nodesOfFiles({
    "_olai/Properties.olai":
      `{"id":"p","ord":"a0","title":"pty","custom":{"type":"sprocket"}}`,
    "a.olai": `{"id":"one","ord":"a0","title":"one","custom":{"pty":"a uuid, and a remark"}}`,
  }))
  // THE DECLARATION IS ACCEPTED off the BUILT half, whether or not this serve
  // runs the plugin — a file's verdict may not depend on a flag it cannot see.
  expect(wrongDeclaration(bent, bent.byId.get("p")!, new Set(), KINDS)).toBeUndefined()
  const held = (kinds: typeof KINDS): string | undefined =>
    wrongValue(
      { declarations: declarationsOf(bent, NO_KINDS), derived: bent, documents: new Set(), kinds },
      "a.olai",
      "pty",
      "a uuid, and a remark",
    )
  // DISABLED: plain text, nothing refused. ENABLED: the plugin's own sentence.
  expect(held(KINDS)).toBeUndefined()
  expect(held({ built: KINDS.built, enabled: KINDS.built }))
    .toContain("`pty` is `sprocket` (a sprocket id) — got \"a uuid, and a remark\".")
})

test("sameTyping tells one contributed word from another, so a retype re-asks every value", () => {
  const of = (word: string) =>
    declarationsOf(derive(TEST_CLAIMS, nodesOfFiles({
      "_olai/Properties.olai":
        `{"id":"p","ord":"a0","title":"pty","custom":{"type":"${word}"}}`,
    })), NO_KINDS)
  expect(sameTyping(of("sprocket"), of("sprocket"))).toBe(true)
  // The QUIETEST breakage this file has: both read `contributed`, and a
  // comparison that stopped at the arm would keep approving values against a
  // premise the vault has retired.
  expect(sameTyping(of("sprocket"), of("worktree"))).toBe(false)
})

// ── the review's corners ───────────────────────────────────────────────

test("a MIRROR cannot be where a ref's variants live", () => {
  // grok and pi, from two directions. A placement has no children of its own,
  // so a declaration pointed at one used to be ACCEPTED, produce an empty
  // variant list, and then refuse every value of that key with "nothing is
  // declared under it YET" — a sentence about the wrong problem, in a file
  // nobody was looking at. It is refused where the mistake is made now.
  const bent = derive(TEST_CLAIMS, nodesOfFiles({
    ...FILES,
    "_olai/Properties.olai":
      `{"id":"p","ord":"a0","title":"agent","custom":{"type":"ref","under":"a-mirror"}}`,
  }))
  // The key is NOT declared, so no value of it is refused for the wrong reason.
  expect(declarationsOf(bent, NO_KINDS).has("agent")).toBe(false)
  // ...and the declarations file itself is what says so.
  expect(wrongDeclaration(bent, bent.byId.get("p")!, new Set(), NO_KINDS)?.said)
    .toContain("is a mirror — a second placement rather than a node of its own")
})

test("a ref's variants are capped in the sentence, and the did-you-mean is not", () => {
  // A roster is DATA and a vault may grow one to two hundred nodes; a refusal
  // that listed them all would be the whole id space in one sentence, which is
  // the failure `notFound` already names about node ids. What must NOT be
  // capped is the near miss: the one id worth reading may be the hundredth.
  const many = Array.from(
    { length: 30 },
    (_, at) => `{"id":"agent-${at}","parent":"roster","ord":"a${at}","title":"agent ${at}"}`,
  )
  const big = derive(TEST_CLAIMS, nodesOfFiles({
    "_olai/Properties.olai":
      `{"id":"p","ord":"a0","title":"agent","custom":{"type":"ref","under":"roster"}}`,
    "r.olai": [`{"id":"roster","ord":"a0","title":"the agents"}`, ...many].join("\n"),
  }))
  const said = wrongValue(
    { declarations: declarationsOf(big, NO_KINDS), derived: big, documents: new Set(), kinds: NO_KINDS },
    "a.olai",
    "agent",
    "agent-29x",
  )
  expect(said).toContain("and 22 more")
  expect(said).toContain("did you mean `agent-29`?")
})

test("a key is FOLDED, so the fence and the query grammar mean one word", () => {
  // pi's reconciliation: the map used to be keyed as written and read exactly
  // on the write path while `prop:PR` folded — so one spelling was a span and
  // the other was untyped. A record carrying `PR` is asking about `pr`.
  expect(wrong("PR", "#193")).toContain("is a whole number")
  expect(wrong("Pr", "193")).toBeUndefined()
  expect(stored("PR", "  193  ")).toBe("193")
  // ...and the sentence quotes the key AS THE RECORD WROTE IT, since that is
  // the word somebody has to go and find.
  expect(wrong("PR", "#193")).toContain("`PR`")
})

test("the declarations are read in LINE order, which is the order a duplicate is reported in", () => {
  // Two claims on one key whose `ord` disagrees with their line order. The
  // reading keeps the EARLIER LINE and the rule reports the later one, so a
  // vault is never told to fix the very line its values are checked against.
  const crossed = derive(TEST_CLAIMS, nodesOfFiles({
    "_olai/Properties.olai": [
      `{"id":"p-first","ord":"a9","title":"pr","custom":{"type":"int"}}`,
      `{"id":"p-second","ord":"a0","title":"pr","custom":{"type":"date"}}`,
    ].join("\n"),
  }))
  expect(declarationsOf(crossed, NO_KINDS).get("pr")).toEqual({ type: { kind: "int" }, at: "p-first" })
})

test("a key declared twice differing only in case is one key declared twice", () => {
  const twice = derive(TEST_CLAIMS, nodesOfFiles({
    "_olai/Properties.olai": [
      `{"id":"p1","ord":"a0","title":"merge","custom":{"type":"ref"}}`,
      `{"id":"p2","ord":"a1","title":"Merge","custom":{"type":"date"}}`,
    ].join("\n"),
  }))
  expect([...declarationsOf(twice, NO_KINDS).keys()]).toEqual(["merge"])
  expect(wrongDeclaration(twice, twice.byId.get("p2")!, new Set(["merge"]), NO_KINDS)?.said)
    .toContain("a property key is folded for case")
})

/**
 * THE FOLD, AS DATA — `withClaims`, which is the one place precedence lives.
 *
 * Two layers reach every reader of declarations in this tree as ONE map: a
 * vault's rows in `_olai/Properties.olai`, and the key an enabled plugin claims
 * by convention. These cases are about the precedence between them and nothing
 * else, so they hand the function two plain values rather than deriving either
 * from a set — the arithmetic is the subject, and a fixture vault would put a
 * parse between the reader and it.
 */
const SPROCKET_KIND: ContributedKind = {
  kind: "widget-sprocket",
  takes: "`widget-sprocket` (a sprocket id)",
  admits: () => true,
  claims: "widget-sprocket",
}

/** A serve running one plugin, which is the only shape that matters here: the
 *  fold reads `enabled` and nothing else. */
const RUNNING: KindVocabulary = {
  built: new Map([[SPROCKET_KIND.kind, SPROCKET_KIND]]),
  enabled: new Map([[SPROCKET_KIND.kind, SPROCKET_KIND]]),
}

const declaredAs = (kind: PropType["kind"], word?: string): Declared => ({
  type: word === undefined ? { kind } as PropType : { kind: "contributed", word },
  at: "somewhere",
})

test("the claim declares the key it names, in a vault that said nothing", () => {
  const folded = withClaims(NO_TYPING, RUNNING)
  expect(folded.get("widget-sprocket")?.type).toEqual({
    kind: "contributed",
    word: "widget-sprocket",
  })
  // NO NODE, and that is the honest answer rather than a placeholder: there is
  // no row, so there is nothing for a finding to point at. `./rules.ts` already
  // draws nothing when the id names no node.
  expect(folded.get("widget-sprocket")?.at).toBe("")
})

test("A VAULT ROW WINS, and wins by SAYING SOMETHING ELSE as well as by agreeing", () => {
  // The precedence, in the direction that matters: a board that declares the
  // claimed key `path` has said what it means, and the plugin's default does not
  // argue. The vault’s declaration determines the stored value; neither a
  // plugin default nor its `on` policy may override that declaration.
  const said = new Map([["widget-sprocket", declaredAs("path")]])
  expect(withClaims(said, RUNNING).get("widget-sprocket")?.type).toEqual({ kind: "path" })
  // ...and agreeing changes nothing, which is the boring half and is what makes
  // a migrated vault and an unmigrated one one code path.
  const agrees = new Map([["widget-sprocket", declaredAs("contributed", "widget-sprocket")]])
  expect(withClaims(agrees, RUNNING).get("widget-sprocket")?.type).toEqual({
    kind: "contributed",
    word: "widget-sprocket",
  })
})

test("every OTHER row survives the fold untouched — this adds, it does not replace", () => {
  const said = new Map([
    ["brief", declaredAs("doc")],
    ["records", declaredAs("int")],
  ])
  const folded = withClaims(said, RUNNING)
  expect([...folded.keys()].sort()).toEqual(["brief", "records", "widget-sprocket"])
  expect(folded.get("brief")?.type).toEqual({ kind: "doc" })
})

test("a DISABLED plugin claims nothing — the fold rides `enabled`, so enablement is the switch", () => {
  // Byte-identical to a vault that never heard of the plugin, which is the
  // whole of what a disabled plugin is everywhere else in this system. It needed
  // no new rule to be true here: built ≠ enabled already was one.
  const off: KindVocabulary = { built: RUNNING.built, enabled: new Map() }
  expect(withClaims(NO_TYPING, off)).toBe(NO_TYPING)
  expect([...withClaims(new Map([["brief", declaredAs("doc")]]), off).keys()]).toEqual(["brief"])
})

test("a kind that claims no key adds none, which is a whole kind", () => {
  const quiet: ContributedKind = { kind: "widget-quiet", takes: "`widget-quiet`", admits: () => true }
  const kinds: KindVocabulary = {
    built: new Map([[quiet.kind, quiet]]),
    enabled: new Map([[quiet.kind, quiet]]),
  }
  expect(withClaims(NO_TYPING, kinds)).toBe(NO_TYPING)
})

test("the claimed key is FOLDED like every other, so `Terminal` and `terminal` are one key", () => {
  // The reconciliation every reader of this map makes (`keyOf`), made on the way
  // in — otherwise a plugin that claimed a capitalised word and a vault that
  // wrote a lower-case one would be talking about two keys and the vault would
  // stop winning.
  const shouty: ContributedKind = { ...SPROCKET_KIND, claims: "Widget-Sprocket" }
  const kinds: KindVocabulary = {
    built: new Map([[shouty.kind, shouty]]),
    enabled: new Map([[shouty.kind, shouty]]),
  }
  const said = new Map([["widget-sprocket", declaredAs("path")]])
  expect([...withClaims(said, kinds).keys()]).toEqual(["widget-sprocket"])
  expect(withClaims(said, kinds).get("widget-sprocket")?.type).toEqual({ kind: "path" })
})
