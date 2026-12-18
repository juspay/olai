/** File membership is a snapshot supplied by the vault, never a built-in roster. */
import { Schema } from "effect"
import type { OutlineFormat } from "./format.ts"
import { basenameOf } from "./paths.ts"

/** The data part of a claim, shared by wire readings. */
export const ClaimData = Schema.Struct({
  kind: Schema.String, exts: Schema.NonEmptyArray(Schema.String),
  holds: Schema.Literals(["nodes", "text", "bytes"]),
  kept: Schema.Boolean, fetched: Schema.Boolean, noun: Schema.String,
  article: Schema.Literals(["a", "an"]),
  /** The vault wraps fetched pages in its sealed iframe document. */
  serving: Schema.optionalKey(Schema.Literal("sealed-frame")),
  /** A file of this kind is a picture: markdown may draw it inline. */
  picture: Schema.optionalKey(Schema.Boolean),
  /** Claimed suffixes whose response is served inert: reached as a document
   *  rather than as a picture, it runs and fetches nothing. */
  inert: Schema.optionalKey(Schema.Array(Schema.String)),
  /**
   * WHERE THIS CLAIM APPLIES — a path prefix, ending in `/`, or absent for a
   * claim that applies everywhere, which is what every claim but one is.
   *
   * A suffix is enough to name a kind when the suffix is olai's: nothing but an
   * outline is a `.olai`. It is not enough for `.ts`, which names a file a
   * vault is likely to be full of for reasons that have nothing to do with
   * olai — a checkout beside the notes. A claim that scoped itself to
   * `plugins/` says what it means: the two halves of a plugin this vault
   * defines, and no other TypeScript in the directory.
   */
  under: Schema.optionalKey(Schema.String),
  /**
   * A FILE OF THIS KIND IS REACHED FROM SOMEWHERE OF THE CLAIMING ROW'S OWN,
   * so the sidebar's file trees leave it out.
   *
   * Not a secret and not unreadable: it is in the set, it is in the ledger, the
   * Commit panel lists it, and an address names it. What it is not is a row in
   * the sidebar's file tree — because the row that claimed it draws a better place
   * to open it from, and two front doors onto the same file is how a sidebar
   * fills up with the app's own plumbing.
   */
  elsewhere: Schema.optionalKey(Schema.Boolean),
  /**
   * ITS TEXT IS KEPT AND NOBODY READS IT AS PROSE — the second half of a fact
   * `kept` was carrying alone, and the only claim in the tree that says it.
   *
   * `kept` is about STORAGE: the body travels on the revision, so a write gate
   * can refuse to overwrite bytes nobody has seen and a page can draw the file
   * without a second fetch. Every kept claim but one wanted a second thing
   * along with it — that the text is MARKDOWN, with a first line for a title,
   * `#topic`s for tags, `[…](…)`s for links and a `---` block for properties —
   * and nothing in the table said so, so "it has a body" was read as "read it"
   * everywhere the two happened to coincide.
   *
   * They stop coinciding at a plugin's halves. `server.ts` opens with an
   * import line, writes `#rrggbb` in a sentence about a colour and `#todo` in
   * a comment, and none of those is a title or a tag: they are TypeScript.
   * Reading them as prose put two documents per plugin into the tag
   * vocabulary, the search index, `markdown_index` and every document picker,
   * each titled with its first import.
   *
   * ABSENT IS PROSE, which is the right default for a table whose other five
   * rows are a vault's own writing and whose sixth is code: a claim that says
   * nothing about this is read the way `.md` has always been read, and a row
   * added tomorrow inherits the reading rather than a silence. What the flag
   * takes away is the READING and never the standing: the body is still in the
   * revision, still writable, still committed, still addressable
   * ({@link ./document.ts}'s `isKeptText` is that half, `isMarkdown` this one).
   */
  opaque: Schema.optionalKey(Schema.Literal(true)),
})
/** A registered claim adds its server-only parser to the serializable policy. */
export interface Claim extends Schema.Schema.Type<typeof ClaimData> {
  readonly format?: OutlineFormat
}
export const FileKind = Schema.String

/** An inert snapshot of one vault's claims, never a service or a default.
 *
 *  Every member is a LOOKUP or a short list built once with the table, so a
 *  reader asks the table the one thing it needs rather than walking it — which
 *  is what lets a reader be told which answers it read (`asking`, below). */
export interface Claims {
  readonly byKind: ReadonlyMap<string, Claim>
  /** Each claimed suffix, in lower case → its kind. THE ONE MAP A SUFFIX IS
   *  LOOKED UP IN, because capitals in a suffix decide nothing for any kind —
   *  and {@link suffixAt} is the one function that does the looking. */
  readonly folded: ReadonlyMap<string, string>
  /** The suffixes of every kept text kind read as prose, in table order — what
   *  a path with no suffix is tried with as a document. */
  readonly prose: ReadonlyArray<string>
}

/** Build an independent snapshot. Ambiguous suffixes are refused in either
 * insertion order, and they are compared the way they are looked up — in
 * lower case, so `.MD` beside `.md` is one suffix claimed twice. The caller
 * receives no partially built table. */
export const claims = (list: Iterable<Claim>): Claims => {
  const byKind = new Map<string, Claim>()
  const folded = new Map<string, string>()
  const prose: Array<string> = []
  for (const claim of list) {
    if (byKind.has(claim.kind)) throw new Error(`file kinds: a second claim from "${claim.kind}"`)
    if (claim.exts.length === 0) throw new Error(`file kinds: "${claim.kind}" claims no suffix`)
    for (const ext of claim.exts) {
      if (!ext.startsWith(".") || ext.length < 2 || /[\\/\s]/.test(ext)) {
        throw new Error(`file kinds: invalid suffix "${ext}"`)
      }
      const lower = ext.toLowerCase()
      for (const [previous, owner] of folded) {
        if (lower.endsWith(previous) || previous.endsWith(lower)) {
          throw new Error(`file kinds: "${claim.kind}" claims "${ext}", overlapping "${previous}" claimed by "${owner}"`)
        }
      }
      folded.set(lower, claim.kind)
    }
    if (claim.holds === "text" && claim.kept && claim.opaque !== true) prose.push(...claim.exts)
    byKind.set(claim.kind, Object.freeze({ ...claim, ...(claim.inert === undefined ? {} : { inert: Object.freeze([...claim.inert]) }), exts: Object.freeze([...claim.exts]) as Claim["exts"] }))
  }
  return Object.freeze({ byKind, folded, prose: Object.freeze(prose) })
}

const sameClaimData = Schema.toEquivalence(ClaimData)
/** One claim saying what another says: equal as data, and carrying the very
 *  same parser (a parser is a function, so only identity can say it is the
 *  same one). */
const sameClaim = (a: Claim, b: Claim): boolean => a === b || (a.format === b.format && sameClaimData(a, b))

/**
 * TWO TABLES THAT SAY THE SAME THING — the same kinds in the same order, each
 * claim equal by {@link sameClaim}.
 *
 * A file-kinds frame is re-sent whole on every plugin switch and every
 * reconnect, and {@link claims} builds a fresh table from it each time; a
 * reader keyed by the table (every drawing on a page is) would treat an
 * unchanged frame as a new vault. The order is part of the answer because
 * readers walk the table in it. `folded` is derived from the claims, so they
 * decide it too.
 */
export const sameClaims = (a: Claims, b: Claims): boolean => {
  if (a === b) return true
  if (a.byKind.size !== b.byKind.size) return false
  const theirs = b.byKind.values()
  for (const [kind, claim] of a.byKind) {
    const other = theirs.next().value
    if (other === undefined || other.kind !== kind || !sameClaim(claim, other)) return false
  }
  return true
}

/**
 * ONE ANSWER THE TABLE GIVES — what a reader can be said to have read off it.
 * A kind's claim, the kind a suffix names (in lower case), the list of prose
 * suffixes, or `all`: a walk of a whole map, or its size, which is an answer
 * about every row at once.
 */
export type ClaimKey = `kind:${string}` | `folded:${string}` | "prose" | "all"

/** What marks a NOTING VIEW: the table it answers from and the keys it was
 *  asked. A symbol rather than a side table, so the view carries its own
 *  bookkeeping and nothing outlives it. */
const NOTING = Symbol("asking")
interface Noting {
  readonly table: Claims
  readonly asked: Set<ClaimKey>
}
type Viewed = Claims & { readonly [NOTING]?: Noting }

/** A map answering as `map` does, noting each key looked up under `prefix`
 *  and noting `all` for a walk or a count. */
const notingMap = <V>(map: ReadonlyMap<string, V>, prefix: "kind" | "folded", asked: Set<ClaimKey>): ReadonlyMap<string, V> => {
  const walked = (): ReadonlyMap<string, V> => {
    asked.add("all")
    return map
  }
  return {
    get: (key) => {
      asked.add(`${prefix}:${key}`)
      return map.get(key)
    },
    has: (key) => {
      asked.add(`${prefix}:${key}`)
      return map.has(key)
    },
    get size() { return walked().size },
    keys: () => walked().keys(),
    values: () => walked().values(),
    entries: () => walked().entries(),
    forEach: (each, self) => walked().forEach(each, self),
    [Symbol.iterator]: () => walked()[Symbol.iterator](),
  }
}

/**
 * THE SAME TABLE, NOTING WHAT IS READ OFF IT — `claims` answers exactly as the
 * table does, and `asked` collects the {@link ClaimKey} of every answer read
 * through it. A reader that hands the view to a drawing learns which answers
 * that drawing depends on, and can be woken when one of those moves rather
 * than when anything in the table does (juspay/olai#766).
 */
export const asking = (claims: Claims): { readonly claims: Claims; readonly asked: ReadonlySet<ClaimKey> } => {
  const table = tableOf(claims)
  const asked = new Set<ClaimKey>()
  const view: Viewed = {
    byKind: notingMap(table.byKind, "kind", asked),
    folded: notingMap(table.folded, "folded", asked),
    get prose() {
      asked.add("prose")
      return table.prose
    },
    [NOTING]: { table, asked },
  }
  return { claims: view, asked }
}

/** The table a noting view answers from, and a plain table itself. */
export const tableOf = (claims: Claims): Claims => (claims as Viewed)[NOTING]?.table ?? claims

/** Note `keys` as read through a noting view — what a reader that answered
 *  from memory says it read the first time. Nothing on a plain table. */
export const noteAsked = (claims: Claims, keys: Iterable<ClaimKey>): void => {
  const noting = (claims as Viewed)[NOTING]
  if (noting !== undefined) for (const key of keys) noting.asked.add(key)
}

/** What the table answers for one key, read off the table rather than off a
 *  view, so asking for it notes nothing. */
export const answerOf = (claims: Claims, key: ClaimKey): unknown => {
  const table = tableOf(claims)
  if (key === "prose") return table.prose
  if (key === "all") return table
  const name = key.slice(key.indexOf(":") + 1)
  return key.startsWith("kind:") ? table.byKind.get(name) : table.folded.get(name)
}

/** Every key the table has an answer for. A key it has none for answers
 *  `undefined`, which is an answer too, and needs no entry. */
export const keysOf = (claims: Claims): ReadonlyArray<ClaimKey> => {
  const table = tableOf(claims)
  return [
    ...[...table.byKind.keys()].map((kind): ClaimKey => `kind:${kind}`),
    ...[...table.folded.keys()].map((ext): ClaimKey => `folded:${ext}`),
    "prose",
    "all",
  ]
}

/** Two answers to one key that say the same thing: a claim by
 *  {@link sameClaim}, a list entry by entry, the whole table by
 *  {@link sameClaims}, and a kind's name by itself. */
export const sameAnswer = (key: ClaimKey, a: unknown, b: unknown): boolean => {
  if (a === b) return true
  if (a === undefined || b === undefined) return false
  if (key === "all") return sameClaims(a as Claims, b as Claims)
  if (key === "prose") {
    const was = a as ReadonlyArray<string>
    const now = b as ReadonlyArray<string>
    return was.length === now.length && was.every((ext, at) => ext === now[at])
  }
  return key.startsWith("kind:") && sameClaim(a as Claim, b as Claim)
}

/**
 * WHERE THE SUFFIX THAT CLAIMS A NAME STARTS — the dot — or `-1` when no claim
 * holds a suffix the name ends in. THE RULE, written once: every other
 * question about a suffix in this file, and in the readers beside it, is asked
 * through this function, so none of them matches a suffix by hand.
 *
 * CAPITALS IN A SUFFIX DECIDE NOTHING, FOR ANY KIND. `UPPER.MD` is a document,
 * `IMG_1234.JPG` a picture and `a.OLAI` an outline: how a suffix is cased is
 * an accident of whatever wrote the file — a camera, another operating
 * system, a person's habit — and never a statement about what the file holds
 * (juspay/olai#720). It is one rule for the whole table rather than a folded
 * corner of it.
 *
 * ASKED BY LOOKUP, not by walking the table: each suffix of the last segment
 * that starts at a dot, longest first, is put in lower case and looked up in
 * `folded`. A claimed suffix never holds a `/`, so it can only end the last
 * segment, and since no claimed suffix ends another, at most one of those
 * lookups finds a claim — the same claim the walk found.
 *
 * The answer is the DOT rather than the suffix, because a caller that takes
 * the suffix off needs the place in the name as the file writes it, and one
 * that wants the kind can put the suffix in lower case again from there.
 */
export const suffixAt = (claims: Claims, name: string): number => {
  for (let dot = name.indexOf(".", name.lastIndexOf("/") + 1); dot !== -1; dot = name.indexOf(".", dot + 1)) {
    if (claims.folded.has(name.slice(dot).toLowerCase())) return dot
  }
  return -1
}

/**
 * THE CLAIM A NAME'S SUFFIX BELONGS TO, wherever the file is — the question a
 * bare NAME is asked. A wikilink's target is a name, not a path from the
 * served root, so there is no folder to judge a scoped claim by; a PATH is
 * asked {@link claimOf}.
 */
export const suffixClaim = (claims: Claims, name: string): Claim | undefined => {
  const dot = suffixAt(claims, name)
  return dot === -1 ? undefined : claims.byKind.get(claims.folded.get(name.slice(dot).toLowerCase()) ?? "")
}

/**
 * THE CLAIM A PATH FALLS UNDER, or none.
 *
 * A suffix is the whole of the question for five of the six kinds. It cannot be
 * for the sixth: `.ts` names a TypeScript file, and a vault that keeps a build
 * beside its notes is full of them — so a bare suffix claim would sweep every
 * one into the sidebar's file tree and into the revision's memory. {@link
 * Claim.under} is the answer: a claim may say WHERE it applies, and a path
 * outside that folder is unclaimed, exactly as it was before the claim existed.
 * The folder is a path and is matched as written; only a suffix sets its
 * capitals aside.
 *
 * A SCOPED CLAIM OWNS ITS SUFFIX OUTRIGHT, and the scope narrows which PATHS
 * it answers for rather than which claims may hold the suffix: {@link claims}
 * refuses a second row over `.ts` (and over any suffix that ends in one
 * already taken), so there is no unscoped claim behind this one to fall
 * through to — a `.ts` in a checkout beside the notes is unclaimed, which is
 * the whole point of the scope.
 *
 * WHOSE SUFFIX IT IS is {@link suffixClaim}'s answer; this adds only WHERE.
 */
export const claimOf = (claims: Claims, path: string): Claim | undefined => {
  const claim = suffixClaim(claims, path)
  return claim !== undefined && (claim.under === undefined || path.startsWith(claim.under)) ? claim : undefined
}
export const fileKind = (claims: Claims, path: string): string | null => claimOf(claims, path)?.kind ?? null
/** The path without the suffix that claimed it, and the whole path when
 *  nothing claims it. Cut at the dot the suffix starts at, so the suffix comes
 *  off as the file writes it, whatever its capitals: `UPPER.MD` is `UPPER`. */
export const bareOf = (claims: Claims, path: string): string =>
  claimOf(claims, path) === undefined ? path : path.slice(0, suffixAt(claims, path))
/** ...and the same, of the basename — asked of the FULL path, so a scoped
 *  claim is judged where the file actually is rather than on a bare name that
 *  has had its folder cut off. */
export const stemOf = (claims: Claims, path: string): string => basenameOf(bareOf(claims, path))
/** The name a file is drawn by, in the sidebar and in a tab alike: a document
 * (a kept kind — an outline, a markdown file) drops the suffix that claimed it
 * (`garden.olai` is `garden`); every other file keeps it, since the suffix is
 * how a person tells `report.pdf` from `report.csv`. */
export const nameOf = (claims: Claims, path: string): string =>
  basenameOf(claimOf(claims, path)?.kept === true ? path.slice(0, suffixAt(claims, path)) : path)
export const holdsBody = (claims: Claims, kind: string): boolean => {
  const claim = claims.byKind.get(kind)
  return claim !== undefined && claim.holds !== "nodes"
}
export const holdsText = (claims: Claims, kind: string): boolean => claims.byKind.get(kind)?.holds === "text"
export const bodyKind = (claims: Claims, path: string): string | null => {
  const claim = claimOf(claims, path)
  return claim !== undefined && claim.holds !== "nodes" ? claim.kind : null
}
export const textKind = (claims: Claims, path: string): string | null => {
  const claim = claimOf(claims, path)
  return claim?.holds === "text" ? claim.kind : null
}
export const unkept = (claims: Claims, path: string): boolean => claimOf(claims, path)?.kept === false
export const isFetched = (claims: Claims, path: string): boolean => claimOf(claims, path)?.fetched === true
export const mintExt = (claims: Claims, kind: string): string | null => claims.byKind.get(kind)?.exts[0] ?? null
export const parserFor = (claims: Claims, path: string): OutlineFormat | null => claimOf(claims, path)?.format ?? null

/** An unclaimed path cannot name an absent row. */
export const noClaimFor = (path: string): string => {
  const suffix = /\.[^./]+$/.exec(path)?.[0]
  return suffix === undefined ? "no row claims a path without a suffix" : `no row claims \`${suffix}\``
}
export const unclaimedFileMessage = (path: string): string => `The directory holds nothing by the name ${path}. ${noClaimFor(path).replace(/^n/, "N")}.`
