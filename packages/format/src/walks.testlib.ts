/**
 * THE WALKS — the six readers that once answered by walking the whole
 * file-kinds table, kept here so the lookups that replaced them can be held to
 * the same answers over a matrix of paths and names.
 *
 * Bench-only: nothing in the product imports this. A reader that changes what
 * it answers on purpose changes its test, not this file — with one exception,
 * made once: THE RULE ITSELF moved (juspay/olai#720). Capitals in a suffix
 * decide nothing for any kind now, so each walk here states that rule the slow
 * way, suffix by suffix, and is still a second road to the answer the lookup
 * gives.
 */
import { type Claim, type Claims } from "./kinds.ts"
import { basenameOf } from "./paths.ts"
import { resolveRelative } from "./links/paths.ts"

export const claimOfWalked = (claims: Claims, path: string): Claim | undefined => {
  const lower = path.toLowerCase()
  for (const [ext, owner] of claims.folded) {
    if (!lower.endsWith(ext)) continue
    const claim = claims.byKind.get(owner)
    if (claim !== undefined && (claim.under === undefined || path.startsWith(claim.under))) return claim
  }
  return undefined
}

const withoutExt = (claim: Claim | undefined, name: string): string => {
  const lower = name.toLowerCase()
  for (const ext of claim?.exts ?? []) if (lower.endsWith(ext.toLowerCase())) return name.slice(0, -ext.length)
  return name
}

export const fileKindWalked = (claims: Claims, path: string): string | null => claimOfWalked(claims, path)?.kind ?? null
export const bareOfWalked = (claims: Claims, path: string): string => withoutExt(claimOfWalked(claims, path), path)
export const stemOfWalked = (claims: Claims, path: string): string =>
  withoutExt(claimOfWalked(claims, path), path.slice(path.lastIndexOf("/") + 1))
export const nameOfWalked = (claims: Claims, path: string): string => {
  const claim = claimOfWalked(claims, path)
  const base = basenameOf(path)
  return claim?.kept === true ? withoutExt(claim, base) : base
}

export const hasSuffixWalked = (claims: Claims, name: string): boolean => {
  const lower = name.toLowerCase()
  for (const ext of claims.folded.keys()) {
    if (lower.length > ext.length && lower.endsWith(ext)) return true
  }
  return false
}

export const documentSuffixesWalked = (claims: Claims): ReadonlyArray<string> => {
  const suffixes: Array<string> = []
  for (const claim of claims.byKind.values()) {
    if (claim.holds === "text" && claim.kept && claim.opaque !== true) suffixes.push(...claim.exts)
  }
  return suffixes
}

export const wikilinkFallbackWalked = (claims: Claims, target: string): string | null => {
  const path = resolveRelative("", target.replaceAll("\\", "/"))
  if (path === "") return null
  if (hasSuffixWalked(claims, path)) return path
  for (const claim of claims.byKind.values()) {
    if (claim.holds === "text" && claim.kept && claim.opaque !== true) return path + (claim.exts[0] as string)
  }
  return null
}

export const wikilinkPictureWalked = (claims: Claims, target: string): boolean => {
  const lower = target.toLowerCase()
  for (const claim of claims.byKind.values()) {
    if (claim.picture === true && claim.exts.some((ext) => lower.endsWith(ext.toLowerCase()))) return true
  }
  return false
}

const suffixed = (path: string, extensions: ReadonlyArray<string>): boolean => {
  const lower = path.toLowerCase()
  return extensions.some((extension) => lower.endsWith(extension.toLowerCase()))
}
export const isPictureWalked = (claims: Claims, path: string): boolean =>
  [...claims.byKind.values()].some(claim => claim.picture === true && suffixed(path, claim.exts))

/**
 * THE MATRIX: for every suffix the table claims, the shapes a path takes
 * around it — at the top and in a folder, inside and outside a claim's scope,
 * in capitals, in lower case and in both mixes of the two, alone as a whole
 * name, buried before another suffix, and behind a dotted folder — and a
 * handful of names with no claimed suffix at all. Built from the table, as
 * each claim writes its suffixes, so no suffix is spelled here.
 */
export const pathsFor = (claims: Claims): ReadonlyArray<string> => {
  const fixed = ["", "README", "a.b.c", ".hidden", "dir.d/name", "dir.d/name.org", "trailing.", "a/b/", "x..y"]
  const around = [...claims.byKind.values()].flatMap((claim) => claim.exts).flatMap((ext) => [
    `a${ext}`,
    `dir/a${ext}`,
    `A${ext.toUpperCase()}`,
    `a${ext.toLowerCase()}`,
    `a${mixed(ext, 0)}`,
    `dir/A${mixed(ext, 1)}`,
    `plugins/one/half${ext.toUpperCase()}`,
    `src/index${ext.toUpperCase()}`,
    `A${ext.toUpperCase()}.BAK`,
    ext,
    `dir/${ext}`,
    `a${ext}.bak`,
    `a.tar${ext}`,
    `a${ext}${ext}`,
    `dir${ext}/name`,
    `plugins/one/half${ext}`,
    `src/plugins/half${ext}`,
    `dir/../a${ext}`,
  ])
  return [...fixed, ...around]
}

/** A suffix with every other letter in capitals, starting at `from`: `.Md` and
 *  `.mD` for a document's. */
const mixed = (ext: string, from: number): string =>
  [...ext].map((letter, at) => (at + from) % 2 === 1 ? letter.toUpperCase() : letter.toLowerCase()).join("")
