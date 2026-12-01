/**
 * The two readings the face made possible, held to their rules.
 *
 * `./set.test.ts` says what a face IS — the fields a decode fills in. These are
 * the two things that READ one: which documents a query selects, and what
 * points at an address. Both are rules with corners a browser test cannot
 * reach cheaply, which is what this file is for; `packages/tests` proves the
 * same two reach a screen.
 */
import { TEST_CLAIMS } from "@olai/format/testlib"
import { expect, test } from "bun:test"

import { addressOf, printAddress } from "./address.ts"
import { referencesOf } from "./references/referring.ts"
import { pointingOf } from "./references/pointing.ts"
import { readAddresses } from "./references/written.ts"
import { derive } from "./derive.ts"
import { read } from "@olai/prose/read.ts"
import { matching, matchingDocuments, parseFilter, rankedTogether } from "./filter.ts"
import { recordsOf, setOf } from "./fixtures.testlib.ts"
import { bodyOf } from "./document.ts"
import { markdownPaths } from "./rules.ts"
import { bodiedIn, markdownAt, markdownIn, type OutlineSet } from "./set.ts"
import { reading } from "./validate.ts"

/** The day every query below is asked on — a constant, so nothing here is a
 *  different test tomorrow. */
const TODAY = "2026-08-19"

const VAULT = (): OutlineSet =>
  setOf(
    {
      "house.olai": [
        `{"id":"kitchen","ord":"a0","title":"kitchen remodel #home","desc":"[document](notes/plan.md)"}`,
        `{"id":"order","parent":"kitchen","ord":"a0","title":"order the cabinets","done":"2026-08-10T09:00:00+05:30",` +
        `"desc":"quoted in [the brief](../brief.md)"}`,
        "",
      ].join("\n"),
    },
    [
      // The one document with a record on top of it. Every key is one this
      // reading has to get right about something: a plain scalar, a list, a
      // key that SPELLS a system field and is still a property, a `#`-looking
      // value that must not index as a tag, and a `[…](…)` that must not
      // index as a link.
      ["notes/plan.md", [
        "---",
        "pr: 176",
        "owners: [alice, bob]",
        "date: 2026-09-01",
        "done: yes",
        "tags: '#draft'",
        "seen: '[the brief](../brief.md)'",
        "---",
        "",
        "# The plan",
        "",
        "Talk to @alice about the cabinets.",
        "",
        "## Next steps",
        "",
      ].join("\n")],
      ["brief.md", "# Brief\n\nOak counters, matte doors.\n\n## Scope\n"],
      "saved/quote.html",
    ],
  )

/** Which documents a query selects, written. */
const selected = (set: OutlineSet, text: string): ReadonlyArray<string> =>
  matchingDocuments(bodiedIn(set), parseFilter(text, TODAY)).map((one) => one.at.path)

// ── which documents a query selects ────────────────────────────────────

// The four places a word is looked for, and they line up with a record's one
// for one: what it is CALLED, what it is NAMED, its tags, and its prose.
test("a document is found by its title, its path, its tags and its body", () => {
  const set = VAULT()
  expect(selected(set, "the plan")).toEqual(["notes/plan.md"])
  expect(selected(set, "notes/")).toEqual(["notes/plan.md"])
  expect(selected(set, "@alice")).toEqual(["notes/plan.md"])
  // `counters` is in one body and in no title, path or tag — the half of this
  // directory no search could see before (roadmap `search-document-bodies`).
  expect(selected(set, "counters")).toEqual(["brief.md"])
})

test("a word only in a comment finds no document; one beside it does", () => {
  const set = setOf({}, [["hidden.md", "# Hidden\n\nwater the basil %%zanzibar mix%% daily\n\n%%\nquixotic\n%%\n"]])
  expect(selected(set, "zanzibar")).toEqual([])
  expect(selected(set, "quixotic")).toEqual([])
  expect(selected(set, "daily")).toEqual(["hidden.md"])
})

// A saved page has a NAME and no body the set keeps, so it is found by what it
// is called and by nothing inside it. A door that left it out would be the one
// place in this app where a page in your vault is not a thing you can find.
test("a saved page is found by its name and not by its prose", () => {
  const set = VAULT()
  expect(selected(set, "quote")).toEqual(["saved/quote.html"])
  expect(selected(set, "cabinets")).toEqual(["notes/plan.md"])
})

// There is nowhere on a `.md` to write a MARK or a DAY, so the honest answer
// to "which documents are done" is still none of them — and a frontmatter
// `date:` does not change that, being a property named `date` rather than the
// journal's day (`./frontmatter.ts` argues the ruling).
test("a clause about a mark or a day selects no document at all", () => {
  const set = VAULT()
  for (const text of ["is:done", "has:date", "date:today", "created:2026", "is:blocked"]) {
    expect(selected(set, text)).toEqual([])
  }
  // …and a clause beside a word takes the documents out with it.
  expect(selected(set, "plan is:todo")).toEqual([])
})

// The one clause a document CAN answer, and the door this whole item is: its
// frontmatter is a `Custom` map like a record's, so `prop:` is asked of both
// kinds through one `propKeyOf`.
test("a document answers prop: out of its frontmatter", () => {
  const set = VAULT()
  expect(selected(set, "prop:pr")).toEqual(["notes/plan.md"])
  expect(selected(set, "prop:pr=176")).toEqual(["notes/plan.md"])
  // Folded on both halves, exactly as a record's are.
  expect(selected(set, "prop:PR=176")).toEqual(["notes/plan.md"])
  // A list value matches on any member.
  expect(selected(set, "prop:owners=bob")).toEqual(["notes/plan.md"])
  // A key nobody wrote is a key nobody wrote.
  expect(selected(set, "prop:isbn")).toEqual([])
  // A key a document carries and a query narrows by a word it does not hold
  // is still no hit — the conjunction is the shared one.
  expect(selected(set, "prop:pr counters")).toEqual([])
  // …and a document with no frontmatter answers no property at all.
  expect(selected(set, "prop:pr brief")).toEqual([])
})

// The block is the document's RECORD, so it is not the document's PROSE
// either: a word only the frontmatter holds is found by `prop:` and not by
// typing it. Otherwise every frontmatter'd file in a vault would be a hit for
// `title`, and a row would say a word was in the body when a property held it.
test("a word inside the frontmatter is not a word in the prose", () => {
  const set = VAULT()
  expect(selected(set, "brief")).toEqual(["brief.md"])
  expect(selected(set, "owners")).toEqual([])
})

// A property is READ, not a mark: `done: yes` in a `.md` is `prop:done` and
// never `is:done`. Reading it the other way would put a document in a search
// the day page, the agenda and the calendar do not draw it in.
test("a frontmatter key that spells a system field is still a property", () => {
  const set = VAULT()
  expect(selected(set, "prop:date=2026-09-01")).toEqual(["notes/plan.md"])
  expect(selected(set, "prop:done")).toEqual(["notes/plan.md"])
  expect(selected(set, "is:done")).toEqual([])
})

// The whole reason the block had to be hidden from every scanner and not only
// from the renderer: the face is built out of the PROSE.
test("a document's face is read past its frontmatter", () => {
  const document = markdownIn(VAULT()).find((one) => one.path === "notes/plan.md")
  expect(document?.title).toBe("The plan")
  // `tags:` in the block are the document's tags, read in front of the ones
  // its prose writes; `#draft` is one, written with its sigil, and `@alice`
  // is the prose's.
  expect(document?.tags.map(String)).toEqual(["#draft", "@alice"])
  // The `[…](…)` in the block is not a link this document writes either.
  expect(document?.links.map(printAddress)).toEqual([])
  expect(document?.headings.map(String)).toEqual(["the-plan", "next-steps"])
  expect(document?.props).toEqual({
    pr: "176",
    owners: ["alice", "bob"],
    date: "2026-09-01",
    done: "yes",
    tags: "#draft",
    seen: "[the brief](../brief.md)",
  })
})

/**
 * THE BOUNDARY THE WHOLE STRIP TURNS ON: a `.md` is a FILE and has
 * frontmatter; a node's NOTE is a field on a record and does not.
 *
 * `read` is asked of both — `bodiedDocument` hands it a document's prose,
 * decode hands it a record's title and note as written — so the skip lives
 * at the caller and not in it. That
 * is a claim about one function with no test on it until now, and it is the
 * load-bearing one: it is why `@olai/web`'s markdown pipeline is deliberately
 * innocent of the block (`markdown/pipeline.ts`). If a note's leading `---`
 * were skipped here, the pipeline would have to hide it there, and every note
 * that opens with a thematic break would lose it off the screen.
 *
 * The render half of the same boundary is pinned next door — `slugs.test.ts`
 * hands the pipeline a whole body and requires the `<hr>` back. This is the
 * indexing half.
 */
test("a note is not a file, so a leading --- block is prose in one", () => {
  const text = [
    "---",
    "tags: '#home'",
    "seen: '[the brief](../brief.md)'",
    "---",
    "",
    "Talk to @alice.",
  ].join("\n")

  // AS A NOTE, the block is prose: the `#home` in it is a tag somebody wrote,
  // and the `[…](…)` is a link this note points along. Nothing skipped.
  const said = read(text)
  expect(said.tags.map(String)).toEqual(["#home", "@alice"])
  expect(readAddresses(TEST_CLAIMS, "house.olai", said).map(printAddress)).toEqual(["brief.md"])

  // AS A DOCUMENT, the block is the file's own record: what it holds is a
  // PROPERTY, and `tags:` are the one key that also says what the document is
  // tagged — so `#home` is a tag again, read off the property this time, and
  // the `[…](…)` is no link. One text, two readings, and the difference is
  // entirely which kind of thing is asking.
  const set = setOf({ "house.olai": `{"id":"a","ord":"a0","title":"a"}` }, [
    ["notes/note.md", text],
    ["brief.md", "# Brief\n"],
  ])
  const document = markdownIn(set).find((one) => one.path === "notes/note.md")
  expect(document?.tags.map(String)).toEqual(["#home", "@alice"])
  expect(document?.links.map(printAddress)).toEqual([])
  expect(document?.props).toEqual({ tags: "#home", seen: "[the brief](../brief.md)" })
})

// …and the same sentence read the other way: `-is:done` asks for what is not
// finished, and a document is not. Dropping them there too would make
// `#kitchen -is:done` narrower than `#kitchen`, which no reader expects of a
// negation.
test("a negated clause is satisfied by a document", () => {
  const set = VAULT()
  expect(selected(set, "-is:done plan")).toEqual(["notes/plan.md"])
})

test("`tags:` in frontmatter are the document's tags: a list, a line, with or without the sign", () => {
  const set = setOf({}, [
    ["listed.md", "---\ntags: [project, area/kitchen]\n---\n\n# Listed\n"],
    ["lined.md", "---\ntags:\n  - project\n  - '#errand'\n---\n\n# Lined\n"],
    ["spaced.md", "---\ntags: project errand\n---\n\n# Spaced\n"],
    ["refused.md", "---\ntags: [no tag here!, '#ok']\n---\n\n# Refused #inline\n"],
  ])
  const tagsOf = (path: string): ReadonlyArray<string> => markdownIn(set).find((one) => one.path === path)?.tags.map(String) ?? []
  expect(tagsOf("listed.md")).toEqual(["#project", "#area/kitchen"])
  expect(tagsOf("lined.md")).toEqual(["#project", "#errand"])
  expect(tagsOf("spaced.md")).toEqual(["#project", "#errand"])
  expect(tagsOf("refused.md")).toEqual(["#ok", "#inline"])
  expect(selected(set, "#project")).toEqual(["lined.md", "listed.md", "spaced.md"])
  expect(selected(set, "#area")).toEqual(["listed.md"])
  // ...and the key is still a property, matched as a property is: a value of
  // a list, or the whole line.
  expect(selected(set, "prop:tags=project")).toEqual(["lined.md", "listed.md"])
})

// `file` is one outline and `under` is one node's subtree — both questions
// about where a RECORD sits in a tree, and a document is in neither.
test("a scoped query selects no documents", () => {
  const set = VAULT()
  const filter = parseFilter("plan", TODAY)
  expect(matchingDocuments(bodiedIn(set), filter, { file: "house.olai" })).toEqual([])
  expect(matchingDocuments(bodiedIn(set), filter, { under: "kitchen" })).toEqual([])
})

// ONE LIST, and it is why the two weight tables share a scale: a document whose
// TITLE holds the word outranks a node that only mentions it in a note, and a
// body match is the weakest hit there is.
test("both kinds come back in one ranked order", () => {
  const set = VAULT()
  const derived = derive(TEST_CLAIMS, recordsOf(set))
  // `plan` is the WHOLE title of one document and a word in the middle of no
  // record's — so the document leads, and the record whose note holds it is
  // last, because a note is the weakest field a record has.
  const filter = parseFilter("plan", TODAY)
  const ranked = rankedTogether(
    derived,
    matching(derived, filter),
    matchingDocuments(bodiedIn(set), filter),
  )
  expect(
    ranked.map((one) => (one.kind === "node" ? one.at.node.id : String(one.at.path))),
  ).toEqual(["notes/plan.md", "kitchen"])
})

// ── what points at an address ──────────────────────────────────────────

const referringTo = (set: OutlineSet, path: string): ReadonlyArray<string> => {
  // THE READING called the way the PAGE calls it: `referencesOf` over the set's
  // own pointing index — the pair `validate` puts on a `Reading` — so the case
  // is asking the question the page asks, whole-document and with the body's
  // sources named as the file they are.
  const address = addressOf(TEST_CLAIMS, path, null)!
  return referencesOf(reading(TEST_CLAIMS, set), address)
    .map((one) => ("path" in one.source ? String(one.source.path) : one.source.node.title))
}

// A note link is a link a record MADE, and the answer names the RECORD rather
// than the outline it sits in: a link is always some record's, and naming the
// file would be the coarser answer offered because it was the easier one.
test("a note link is a reference from the record that wrote it", () => {
  expect(referringTo(VAULT(), "notes/plan.md")).toEqual(["kitchen remodel #home"])
})

// A `[…](…)` in a note is a reference the same way, read by the same rule a
// body is read by — which is what makes one rule for both worth having.
test("a link in a note is a reference from the record that wrote it", () => {
  expect(referringTo(VAULT(), "brief.md")).toEqual(["order the cabinets"])
})

// A document nothing names has no referrers, and the absence is the answer.
test("a document nothing points at has no referrers", () => {
  expect(referringTo(VAULT(), "saved/quote.html")).toEqual([])
})

// A link onto a HEADING points at the document: the reader who opens that file
// is who wants to know, and a page that showed it only under the heading would
// answer half the question and hide the other half.
test("a link onto a heading points at the document", () => {
  const set = setOf(
    { "a.olai": `{"id":"n","ord":"a0","title":"see [the scope](brief.md#scope)"}\n` },
    [["brief.md", "# Brief\n\n## Scope\n"]],
  )
  expect(referringTo(set, "brief.md")).toEqual(["see [the scope](brief.md#scope)"])
})

// A document does not refer to ITSELF: a `.md` whose own body links a heading
// of itself is talking about the page it is on.
test("a document linking its own heading is not its own referrer", () => {
  const set = setOf({}, [["self.md", "# Self\n\n[up](self.md#self)\n"]])
  expect(referringTo(set, "self.md")).toEqual([])
  // …and the link is still on its face, because it IS one.
  expect(markdownIn(set)[0]?.links.map(printAddress)).toEqual(["self.md#self"])
})

// What is put away is drawn on the Trash and nowhere else — this module's
// standing rule, read once more over the other kind of referrer.
test("a referrer written in an archive is left out", () => {
  const set = setOf(
    { "_olai/Trash.olai": `{"id":"old","ord":"a0","title":"was here","desc":"[document](brief.md)"}\n` },
    [["brief.md", "# Brief\n"]],
  )
  expect(referringTo(set, "brief.md")).toEqual([])
})

// ── a body the set keeps and nothing reads ─────────────────────────────
//
// The claim table's sixth row is code (`./kinds.ts`'s `opaque`), and these
// hold the two halves of what that means apart: the bytes are HERE, and every
// reading of them is not. The source is the fixture's own shape — an import
// line, a `#`-word in a comment, a hex colour, a relative link and a `---`
// block — because each one is a field of the face this used to fill in.
const HALF = [
  "---",
  "owner: nobody",
  "---",
  `import { definePlugin, Kinds } from "@olai/plugin-api"`,
  "",
  "// see #todo, and the swatch draws #ff8800",
  "// the brief is [here](../../brief.md)",
  "",
  "# register",
  "",
  `export default definePlugin({ name: "swatch" })`,
  "",
].join("\n")

const FOLDER = (): OutlineSet =>
  setOf({ "house.olai": `{"id":"n","ord":"a0","title":"the house"}\n` }, [
    ["plugins/swatch/server.ts", HALF],
    ["plugins/swatch/README.md", "# Swatch\n\nA colour swatch. #home\n"],
    ["brief.md", "# Brief\n"],
  ])

test("a kept body that is not prose has an empty face and the filename for a title", () => {
  const half = bodiedIn(FOLDER()).find((one) => one.path === "plugins/swatch/server.ts")
  // The FILENAME, which is what the sidebar, the Commit panel and the plugin's
  // own page already call it — never the first line, which here is a `---`
  // and one line later an import.
  expect(half?.title).toBe("server")
  // Not `#todo`, not `#ff8800`: a vault's tags are what somebody wrote in
  // prose, and this is a comment in TypeScript.
  expect(half?.tags.map(String)).toEqual([])
  expect(half?.links.map(printAddress)).toEqual([])
  // A `---` block at the top of a TypeScript file is not a record about it.
  expect(half?.props).toEqual({})
  expect(half?.holds === "text" && half.kept && half.headings.map(String)).toEqual([])
})

test("a kept body that is not prose still carries its body", () => {
  const set = FOLDER()
  const half = bodiedIn(set).find((one) => one.path === "plugins/swatch/server.ts")
  // The whole point of `kept`: the write gate, the Commit panel and the page
  // that draws the source all read this, and none of them is a document list.
  expect(bodyOf(half!)).toBe(HALF)
  expect(half?.holds === "text" && half.kept && half.bytes).toBe(new TextEncoder().encode(HALF).length)
  expect(markdownAt(set, "plugins/swatch/server.ts")?.body).toBe(HALF)
})

test("a kept body that is not prose is in no document list", () => {
  const set = FOLDER()
  // `markdownIn` is what `markdown_index` answers with, what a near miss
  // offers and what a declared `doc` property may point at. The README beside
  // the half is a document like any other, which is what makes this a list
  // and not a folder being hidden.
  // `String(…)` because a document's path is BRANDED: the list is compared
  // against the plain strings a reader would write, not against a cast.
  expect(markdownIn(set).map((one) => String(one.path)))
    .toEqual(["brief.md", "plugins/swatch/README.md"])
  expect(markdownPaths(set).has("plugins/swatch/server.ts")).toBe(false)
  // ...and it is out of the walk a search runs over the BODIED files, where a
  // `.html` answers by its path. Its own path holds the word somebody typed.
  expect(selected(set, "swatch")).toEqual(["plugins/swatch/README.md"])
  expect(selected(set, "definePlugin")).toEqual([])
  expect(selected(set, "#ff8800")).toEqual([])
  expect(selected(set, "prop:owner")).toEqual([])
  // The prose beside it reads exactly as it always did, so what is asserted
  // above is the claim's flag and not a folder nothing looks in.
  expect(selected(set, "#home")).toEqual(["plugins/swatch/README.md"])
})
