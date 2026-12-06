/** Literal leaf test data; format registration is tested through real rows above this layer. */
import { claims } from "./kinds.ts"
export const NO_CLAIMS = claims([])
export const TEST_CLAIMS = claims([
  { kind: "outline-olai", exts: [".olai"], holds: "nodes", kept: true, fetched: false, noun: "outline", article: "an" },
  { kind: "markdown", exts: [".md"], holds: "text", kept: true, fetched: false, noun: "document", article: "a" },
  { kind: "hypertext", exts: [".html"], holds: "text", kept: false, fetched: true, serving: "sealed-frame", noun: "page", article: "a" },
  { kind: "csv", exts: [".csv"], holds: "text", kept: false, fetched: false, noun: "table", article: "a" },
  { kind: "image", exts: [".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif", ".bmp", ".ico", ".svg"], holds: "bytes", kept: false, fetched: true, picture: true, inert: [".svg"], noun: "image", article: "an" },
  { kind: "pdf", exts: [".pdf"], holds: "bytes", kept: false, fetched: true, noun: "PDF", article: "a" },
  // THE ONE SCOPED CLAIM in the tree, here so every reader benched against
  // this table is benched against a claim that is NOT just a suffix: `.ts`
  // under `plugins/` is a plugin's half, and `.ts` anywhere else in a vault is
  // somebody's checkout and nothing olai holds (`./kinds.ts`'s `Claim.under`).
  // It is also the one claim whose kept text is NOT prose (`Claim.opaque`), so
  // a reader that reads a body nothing has read is caught here rather than in
  // a vault with a plugin in it.
  { kind: "vault-plugins", exts: [".ts", ".tsx"], holds: "text", kept: true, fetched: false, noun: "plugin half", article: "a", under: "plugins/", elsewhere: true, opaque: true },
])

/**
 * A SECOND TABLE, for the readers that answer by lookup rather than by a walk
 * of the table: the shapes {@link TEST_CLAIMS} has none of. A suffix written
 * with capitals (a prose kind and a picture kind each carry one), a two-dot
 * suffix, a second prose kind after the first (so "the first prose suffix" is
 * a question with an order in it), and a scoped claim. The table refuses
 * overlapping suffixes, which is what lets a lookup answer what the walk did.
 */
export const WALK_CLAIMS = claims([
  { kind: "outline-olai", exts: [".olai"], holds: "nodes", kept: true, fetched: false, noun: "outline", article: "an" },
  { kind: "bundle", exts: [".tar.gz"], holds: "bytes", kept: false, fetched: true, noun: "bundle", article: "a" },
  { kind: "markdown", exts: [".md", ".Markdown"], holds: "text", kept: true, fetched: false, noun: "document", article: "a" },
  { kind: "rnotes", exts: [".Rmd"], holds: "text", kept: true, fetched: false, noun: "notebook", article: "a" },
  { kind: "photo", exts: [".JPG", ".heic"], holds: "bytes", kept: false, fetched: true, picture: true, noun: "photo", article: "a" },
  { kind: "halves", exts: [".mts"], holds: "text", kept: true, fetched: false, noun: "plugin half", article: "a", under: "plugins/", elsewhere: true, opaque: true },
])
