/** The table as pairs, with the keys still narrowed to what they are — plain
 *  `Object.entries` widens them to `string`, which would turn every sweep below
 *  into an assertion about strings rather than about the kinds. */
import { noClaimFor, unclaimedFileMessage } from "./kinds.ts"
import { TEST_CLAIMS } from "@olai/format/testlib"
import { expect, test } from "bun:test"

import { answerOf, asking, bareOf, bodyKind, claims, fileKind, isFetched, nameOf, noteAsked, stemOf, tableOf, textKind, unkept, mintExt, sameClaims, type Claim } from "./kinds.ts"
import { hasSuffix } from "./links/names.ts"
import { WALK_CLAIMS } from "@olai/format/testlib/claims"
import { bareOfWalked, fileKindWalked, nameOfWalked, pathsFor, stemOfWalked } from "./walks.testlib.ts"
import { inboxIn } from "./node.ts"
const ENTRIES = [...TEST_CLAIMS.byKind.entries()]
const OUTLINE_EXT = mintExt(TEST_CLAIMS, "outline-olai")!
const DOCUMENT_EXT = mintExt(TEST_CLAIMS, "markdown")!
const SVG_EXT = TEST_CLAIMS.byKind.get("image")!.inert![0]!


// What belongs to a served set is a statement about the FORMAT, not about
// whatever happened to read the directory: the same answer decides which files
// are outlines, which are the documents `doc` may point at, and which are
// neither. A file that is neither is not part of the set at all — so `null` is
// an answer, not a failure. A suffix is matched whole, so a near miss is a
// miss; only its capitals are set aside (the case below this one).
test("a served file is one of the registry's kinds, or none of the set's business", () => {
  expect(fileKind(TEST_CLAIMS, "plan.olai")).toBe("outline-olai")
  expect(fileKind(TEST_CLAIMS, "sub/dir/plan.olai")).toBe("outline-olai")
  expect(fileKind(TEST_CLAIMS, "notes/cabinets.md")).toBe("markdown")
  expect(fileKind(TEST_CLAIMS, "data/sales.csv")).toBe("csv")
  expect(fileKind(TEST_CLAIMS, "reports/q3.pdf")).toBe("pdf")
  // EVERY spelling of a picture is the one kind, which is what a kind with more
  // than one suffix is FOR: what olai does with a `.png` and a `.webp` is the
  // same thing, so they are one row of the table and one glyph and one face.
  expect(fileKind(TEST_CLAIMS, "art/handle.png")).toBe("image")
  expect(fileKind(TEST_CLAIMS, "art/shot.jpeg")).toBe("image")
  expect(fileKind(TEST_CLAIMS, "art/diagram.svg")).toBe("image")
  for (
    const path of [
      "README",
      "plan.json",
      "notes.md.txt",
      "outline-olai",
      ".md.bak",
    ]
  ) {
    expect({ path, kind: fileKind(TEST_CLAIMS, path) }).toEqual({ path, kind: null })
  }
})

// CAPITALS IN A SUFFIX DECIDE NOTHING, FOR ANY KIND (juspay/olai#720). A
// `UPPER.MD` was a file the sidebar did not list and an address that said
// "Page not found", and the same was true of a camera's `IMG_1234.JPG` and of
// `a.OLAI`: how a suffix is cased is an accident of what wrote the file. It is
// one rule for the whole registry rather than a folded corner of it — which is
// why every kind is asked here, and not the document alone.
test("a suffix names its kind whatever capitals it is written in", () => {
  for (
    const [path, kind] of [
      ["UPPER.MD", "markdown"],
      ["notes/Upper.Md", "markdown"],
      ["notes/deep/upper.mD", "markdown"],
      ["a.OLAI", "outline-olai"],
      ["IMG_1234.JPG", "image"],
      ["art/Diagram.Svg", "image"],
      ["sheet.CSV", "csv"],
      ["page.HTML", "hypertext"],
      ["reports/Q3.Pdf", "pdf"],
    ] as const
  ) {
    expect({ path, kind: fileKind(TEST_CLAIMS, path) }).toEqual({ path, kind })
  }
  // WHAT A PERSON READS loses the suffix as the file writes it, so the sidebar
  // says `UPPER` — and a kind that keeps its suffix keeps it as written.
  expect(nameOf(TEST_CLAIMS, "notes/UPPER.MD")).toBe("UPPER")
  expect(stemOf(TEST_CLAIMS, "notes/UPPER.MD")).toBe("UPPER")
  expect(bareOf(TEST_CLAIMS, "notes/UPPER.MD")).toBe("notes/UPPER")
  expect(nameOf(TEST_CLAIMS, "art/IMG_1234.JPG")).toBe("IMG_1234.JPG")
  expect(stemOf(TEST_CLAIMS, "art/IMG_1234.JPG")).toBe("IMG_1234")
  // A suffix buried before another is still not the file's suffix.
  expect(fileKind(TEST_CLAIMS, "a.MD.bak")).toBeNull()
  expect(fileKind(TEST_CLAIMS, "notes.MD.TXT")).toBeNull()
  // A SCOPE IS A FOLDER, and a folder is matched as written: capitals in the
  // suffix do not move a file into it, and capitals in the folder move it out.
  expect(fileKind(TEST_CLAIMS, "plugins/one/server.TS")).toBe("vault-plugins")
  expect(fileKind(TEST_CLAIMS, "src/index.TS")).toBeNull()
  expect(fileKind(TEST_CLAIMS, "Plugins/one/server.ts")).toBeNull()
})

// The cutover, in the format's own words. Outlines were `.jsonl` files until
// the rename, and what was ruled is that olai simply stops seeing them: no dual
// read, no migration on open, no warning — a `.jsonl` left in a served
// directory is an unclaimed file exactly the way `plan.json` above is, and a
// person renames their vault once by hand (website/docs/format.md carries the line).
// It is asserted rather than left to follow from the table because the tempting
// kindness — "claim it too, just for a while" — is a one-line edit there, and
// this is where the argument against it is written down.
test("the extension olai used to have is not claimed, and nothing warns about it", () => {
  expect(fileKind(TEST_CLAIMS, "plan.jsonl")).toBeNull()
  // The conventional names do not rescue it, which is the assumption worth
  // pinning: an old vault's archive is not an archive to this format, and its
  // inbox is not an inbox. They are files olai walks past.
  expect(fileKind(TEST_CLAIMS, "Archive.jsonl")).toBeNull()
  expect(inboxIn(TEST_CLAIMS, ["Inbox.jsonl"])).toBeUndefined()
})

// THE PROPERTY THE TABLE RESTS ON, and the one thing about it a reader cannot
// see by looking: `fileKind` walks the entries in order and answers with the
// first suffix that matches, so two kinds whose extensions end alike would make
// the answer depend on where in the table somebody typed the new row. Nothing
// today does — but the whole point of the registry is that a fourth kind is one
// line, and a `.old.md` written in that line would silently take every `.md` in
// the directory (or be shadowed by them) with no other test in this repository
// going red.
test("no kind's suffix ends in another kind's, so the table's order decides nothing", () => {
  const exts = [...TEST_CLAIMS.byKind.values()].flatMap((claim) => claim.exts)
  for (const one of exts) {
    for (const other of exts) {
      if (one === other) continue
      expect({ one, other, shadows: one.endsWith(other) }).toEqual({
        one,
        other,
        shadows: false,
      })
    }
  }
})

// Every registered kind is CLAIMED by the function that reads the table — the
// round trip, so an entry that is in the table and answered for by nothing is a
// failure here rather than a file the sidebar lists and no page can open.
//
// A SCOPED CLAIM IS ASKED WHERE IT APPLIES, which is the whole of what a scope
// is: `.ts` under `plugins/` is a plugin's half and `.ts` anywhere else is
// somebody's checkout, so the round trip has to name a path inside the scope
// for those and the case below is what holds the other half of it.
test("every kind in the registry claims a file named for it", () => {
  for (const [kind, claim] of ENTRIES) {
    // EVERY suffix of it, not just the first: a kind with more than one
    // spelling is a kind with more than one way to be missed.
    for (const ext of claim.exts) {
      const path = `${claim.under ?? ""}a/b/thing${ext}`
      expect({ kind, ext, claims: fileKind(TEST_CLAIMS, path) })
        .toEqual({ kind, ext, claims: kind })
    }
  }
})

// ...AND A SCOPED CLAIM CLAIMS NOTHING OUTSIDE ITS SCOPE, which is the reason
// the scope exists: a vault with a checkout in it is full of `.ts`, and a bare
// suffix claim would put every one of them in the set, in the revision's
// memory and in the sidebar's file tree.
test("a scoped claim reaches inside its folder and nowhere else", () => {
  for (const [kind, claim] of ENTRIES) {
    if (claim.under === undefined) continue
    for (const ext of claim.exts) {
      expect({ kind, ext, inside: fileKind(TEST_CLAIMS, `${claim.under}one/half${ext}`) })
        .toEqual({ kind, ext, inside: kind })
      expect({ kind, ext, outside: fileKind(TEST_CLAIMS, `src/index${ext}`) })
        .toEqual({ kind, ext, outside: null })
      // ...and a path that merely CONTAINS the folder's name deeper down is
      // outside it: the scope is a prefix of the path from the served root.
      expect({ kind, ext, nested: fileKind(TEST_CLAIMS, `app/${claim.under}one/half${ext}`) })
        .toEqual({ kind, ext, nested: null })
    }
  }
})

// `bodyKind` is `fileKind` with the outlines taken out, and it has to stay
// exactly that: the codec decodes by it (a body is carried verbatim, everything
// else is parsed as records), and the client picks a page by it. Spelled as the
// ANSWERS rather than derived from the table beside it — a loop over `holds`
// would re-run the implementation and could only fail if somebody rewrote that
// one line into something else.
test("a bodied file is a claimed file that is not an outline, and nothing else", () => {
  expect(bodyKind(TEST_CLAIMS, "notes/cabinets.md")).toBe("markdown")
  expect(bodyKind(TEST_CLAIMS, "report.html")).toBe("hypertext")
  expect(bodyKind(TEST_CLAIMS, "data/sales.csv")).toBe("csv")
  expect(bodyKind(TEST_CLAIMS, "art/handle.png")).toBe("image")
  expect(bodyKind(TEST_CLAIMS, "reports/q3.pdf")).toBe("pdf")
  // An outline is claimed and is NOT a body: it decodes to records, and the
  // page that draws one is a tree rather than a rendering.
  expect(bodyKind(TEST_CLAIMS, "plan.olai")).toBeNull()
  expect(bodyKind(TEST_CLAIMS, "README")).toBeNull()
})

// The narrower question the body wire asks, and the reason it is not
// `bodyKind`: a picture and a `.pdf` have a page like any other bodied file and
// there is nothing in either this process may read as a string. Announcing one
// as a body somebody could ask for would promise a megabyte of binary decoded
// as UTF-8, which is neither the file nor an error.
test("a file whose body is TEXT is the bodied ones something here can read", () => {
  expect(textKind(TEST_CLAIMS, "notes/cabinets.md")).toBe("markdown")
  expect(textKind(TEST_CLAIMS, "report.html")).toBe("hypertext")
  expect(textKind(TEST_CLAIMS, "data/sales.csv")).toBe("csv")
  expect(textKind(TEST_CLAIMS, "art/handle.png")).toBeNull()
  expect(textKind(TEST_CLAIMS, "reports/q3.pdf")).toBeNull()
  expect(textKind(TEST_CLAIMS, "plan.olai")).toBeNull()
  expect(textKind(TEST_CLAIMS, "README")).toBeNull()
})

// WHICH FILES A BROWSER FETCHES ITSELF — the column the media route's allowlist
// is made of (`./references/written.ts`'s `isAsset`). Spelled as the answers for the
// reason every other sweep here is: a loop over `fetched` would re-run the one
// line this pins.
//
// The `.csv` is the entry worth reading twice. It holds text and the set keeps
// none of it, exactly like a `.html` — and it is still `false`, because its
// page is handed the file's text on the wire, so serving the same bytes raw
// would be a second way to read a file that already has a page.
test("the files a browser fetches are the ones whose page points at them", () => {
  expect(isFetched(TEST_CLAIMS, "report.html")).toBe(true)
  expect(isFetched(TEST_CLAIMS, "art/handle.png")).toBe(true)
  expect(isFetched(TEST_CLAIMS, `art/diagram${SVG_EXT}`)).toBe(true)
  expect(isFetched(TEST_CLAIMS, "reports/q3.pdf")).toBe(true)
  expect(isFetched(TEST_CLAIMS, "data/sales.csv")).toBe(false)
  expect(isFetched(TEST_CLAIMS, "notes/cabinets.md")).toBe(false)
  expect(isFetched(TEST_CLAIMS, "plan.olai")).toBe(false)
  expect(isFetched(TEST_CLAIMS, "README")).toBe(false)
})

// What one loaded directory COSTS to hold, file by file, spelled as the answers
// for the same reason `bodyKind`'s are: three layers that cannot see each other
// branch on this (the store's probe, which does not read what nothing will keep;
// the codec that decodes such a file from its name; the server that reads the
// body when a reader opens it), and a loop over `kept` would re-run the one line
// this is here to pin. The four kinds olai only SHOWS are the ones that are not
// kept, and they are the ones that can be megabytes.
test("the shown kinds are the ones the set holds the path of and not the content", () => {
  expect(unkept(TEST_CLAIMS, "report.html")).toBe(true)
  expect(unkept(TEST_CLAIMS, "data/sales.csv")).toBe(true)
  expect(unkept(TEST_CLAIMS, "art/handle.png")).toBe(true)
  expect(unkept(TEST_CLAIMS, "reports/q3.pdf")).toBe(true)
  expect(unkept(TEST_CLAIMS, "notes/cabinets.md")).toBe(false)
  expect(unkept(TEST_CLAIMS, "plan.olai")).toBe(false)
  // A file no kind claims is not in the set at all, so there is nothing the set
  // is declining to hold — and the server asks this of a KEY, which may be
  // anything a caller subscribed to.
  expect(unkept(TEST_CLAIMS, "README")).toBe(false)
})

// The two suffixes the ops layer mints paths with come off the table rather than
// being retyped beside it — the whole failure PR #177 was written against, in
// the one direction a type checker cannot see. Read as the STRINGS a refusal
// message and a minted path will carry, because that is what a caller sees.
test("the minting constants are the suffixes the walk claims", () => {
  expect(fileKind(TEST_CLAIMS, `a${OUTLINE_EXT}`)).toBe("outline-olai")
  expect(fileKind(TEST_CLAIMS, `a${DOCUMENT_EXT}`)).toBe("markdown")
  // The third spelled constant is one nothing mints: the suffix the picture
  // kind serves inert (`./serving.ts`'s `servingOf`) is still a picture's.
  expect(fileKind(TEST_CLAIMS, `a${SVG_EXT}`)).toBe("image")
})

// The arm of the sum that is a face and nothing else is built from THIS list
// (`./document.ts`'s `Shown`), so a kind that belongs in it and is missing from
// here is an arm that cannot hold a file the sidebar lists. Derived from
// `kept` over the bodied kinds, and asserted as the answer.
test("the shown kinds are the bodied ones the set keeps no content of", () => {
  expect([...TEST_CLAIMS.byKind.values()].filter(claim => !claim.kept).map(claim => claim.kind).sort()).toEqual(["csv", "hypertext", "image", "pdf"])
})


test("unclaimed suffix wording never takes a dotted directory as a file suffix", () => {
  expect(noClaimFor("dir.d/name")).toBe("no row claims a path without a suffix")
  expect(noClaimFor("dir.d/name.org")).toBe("no row claims `.org`")
  expect(unclaimedFileMessage("dir.d/name.org")).toBe("The directory holds nothing by the name dir.d/name.org. No row claims `.org`.")
})

// TWO TABLES THAT SAY THE SAME THING ARE THE SAME TABLE. A file-kinds frame is
// re-sent whole on every plugin switch and every reconnect, and the table built
// from it is a fresh object each time; every drawing on the page is keyed by
// it (juspay/olai#766). So the directory compares, and these are the rule.
const rows = (): ReadonlyArray<Claim> => [...TEST_CLAIMS.byKind.values()].map((claim) => ({ ...claim, exts: [...claim.exts] as Claim["exts"] }))
test("equal claim lists are the same table, built twice", () => {
  expect(sameClaims(claims(rows()), claims(rows()))).toBe(true)
  expect(sameClaims(TEST_CLAIMS, TEST_CLAIMS)).toBe(true)
})

test("a kind added, removed or changed, or the order moved, is a different table", () => {
  const base = rows()
  const added = [...base, { kind: "tally", exts: [".tally"], holds: "text", kept: true, fetched: false, noun: "tally", article: "a" } satisfies Claim]
  expect(sameClaims(claims(base), claims(added))).toBe(false)
  expect(sameClaims(claims(added), claims(base))).toBe(false)
  expect(sameClaims(claims(base), claims(base.filter((claim) => claim.kind !== "csv")))).toBe(false)
  expect(sameClaims(claims(base), claims(base.map((claim) => claim.kind === "csv" ? { ...claim, noun: "sheet" } : claim)))).toBe(false)
  expect(sameClaims(claims(base), claims(base.map((claim) => claim.kind === "image" ? { ...claim, inert: [] } : claim)))).toBe(false)
  expect(sameClaims(claims(base), claims([base[1]!, base[0]!, ...base.slice(2)]))).toBe(false)
})

test("a claim carrying another parser is a different table", () => {
  const parse = { kind: "jsonl" } as unknown as NonNullable<Claim["format"]>
  const other = { kind: "jsonl" } as unknown as NonNullable<Claim["format"]>
  const base = rows()
  const withParser = (format: NonNullable<Claim["format"]>) => base.map((claim) => claim.kind === "outline-olai" ? { ...claim, format } : claim)
  expect(sameClaims(claims(withParser(parse)), claims(withParser(parse)))).toBe(true)
  expect(sameClaims(claims(withParser(parse)), claims(withParser(other)))).toBe(false)
})

// THE LOOKUP ANSWERS WHAT THE WALK DID. A path's claim is found by looking up
// each suffix of its last segment rather than by walking the table, and that
// is the same answer only because the table refuses overlapping suffixes
// (`claims`): at most one claimed suffix can end a path. Held over both
// tables, the second carrying capitals, a two-dot suffix and a scoped claim.
test("a path's claim is found by lookup exactly as the walk found it", () => {
  for (const table of [TEST_CLAIMS, WALK_CLAIMS]) {
    for (const path of pathsFor(table)) {
      expect({ path, kind: fileKind(table, path), bare: bareOf(table, path), stem: stemOf(table, path), name: nameOf(table, path) })
        .toEqual({ path, kind: fileKindWalked(table, path), bare: bareOfWalked(table, path), stem: stemOfWalked(table, path), name: nameOfWalked(table, path) })
    }
  }
})

// AN ASKING SAYS WHAT IT READ. A drawing reads a few answers off the table —
// one suffix, one kind — and a reader woken by any change to the whole table
// would draw again for a kind it never touched (juspay/olai#766). The view
// answers exactly as the table does and notes each key it was asked.
test("a lookup through an asking notes the keys it read and nothing else", () => {
  const one = asking(TEST_CLAIMS)
  expect(fileKind(one.claims, "notes/a.md")).toBe("markdown")
  expect([...one.asked].sort()).toEqual([`folded:${DOCUMENT_EXT}`, "kind:markdown"])

  // The key is the suffix as the TABLE holds it, whatever the path wrote: one
  // answer for `a.md` and `A.MD`, so one wake for both.
  const capitals = asking(TEST_CLAIMS)
  expect(fileKind(capitals.claims, "notes/A.MD")).toBe("markdown")
  expect([...capitals.asked].sort()).toEqual([`folded:${DOCUMENT_EXT}`, "kind:markdown"])

  const folded = asking(TEST_CLAIMS)
  expect(hasSuffix(folded.claims, "Figures.CSV")).toBe(true)
  expect([...folded.asked]).toEqual([`folded:${mintExt(TEST_CLAIMS, "csv")!}`])

  const none = asking(TEST_CLAIMS)
  expect(fileKind(none.claims, "README")).toBeNull()
  expect([...none.asked]).toEqual([])

  const walked = asking(TEST_CLAIMS)
  expect([...walked.claims.byKind.values()]).toEqual([...TEST_CLAIMS.byKind.values()])
  expect([...walked.asked]).toEqual(["all"])
})

test("an asking is over its table: one answer per key, and the table itself back", () => {
  const view = asking(TEST_CLAIMS)
  expect(tableOf(view.claims)).toBe(TEST_CLAIMS)
  expect(tableOf(TEST_CLAIMS)).toBe(TEST_CLAIMS)
  expect(answerOf(TEST_CLAIMS, "kind:markdown")).toBe(TEST_CLAIMS.byKind.get("markdown"))
  expect(answerOf(TEST_CLAIMS, `folded:${DOCUMENT_EXT}`)).toBe("markdown")
  expect(answerOf(TEST_CLAIMS, "prose")).toBe(TEST_CLAIMS.prose)
  expect(answerOf(TEST_CLAIMS, "all")).toBe(TEST_CLAIMS)
  noteAsked(view.claims, ["pictures"])
  noteAsked(TEST_CLAIMS, ["pictures"])
  expect([...view.asked]).toEqual(["pictures"])
})
