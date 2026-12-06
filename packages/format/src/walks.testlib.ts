/**
 * THE WALKS, AS THEY WERE — the six readers that once answered by walking the
 * whole file-kinds table, kept here verbatim so the lookups that replaced them
 * can be held to the same answers over a matrix of paths and names.
 *
 * Bench-only: nothing in the product imports this. A reader that changes what
 * it answers on purpose changes its test, not this file.
 */
import { type Claim, type Claims } from "./kinds.ts"
import { basenameOf } from "./paths.ts"
import { resolveRelative } from "./links/paths.ts"

export const claimOfWalked = (claims: Claims, path: string): Claim | undefined => {
  for (const [ext, owner] of claims.byExt) {
    if (!path.endsWith(ext)) continue
    const claim = claims.byKind.get(owner)
    if (claim !== undefined && (claim.under === undefined || path.startsWith(claim.under))) return claim
  }
  return undefined
}

const withoutExt = (claim: Claim | undefined, name: string): string => {
  for (const ext of claim?.exts ?? []) if (name.endsWith(ext)) return name.slice(0, -ext.length)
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
  for (const ext of claims.byExt.keys()) {
    if (lower.length > ext.length && lower.endsWith(ext.toLowerCase())) return true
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
  return extensions.some((extension) => lower.endsWith(extension))
}
export const isPictureWalked = (claims: Claims, path: string): boolean =>
  [...claims.byKind.values()].some(claim => claim.picture === true && suffixed(path, claim.exts))

/**
 * THE MATRIX: for every suffix the table claims, the shapes a path takes
 * around it — at the top and in a folder, inside and outside a claim's scope,
 * in capitals and in lower case, alone as a whole name, buried before another
 * suffix, and behind a dotted folder — and a handful of names with no claimed
 * suffix at all. Built from the table so no suffix is spelled here.
 */
export const pathsFor = (claims: Claims): ReadonlyArray<string> => {
  const fixed = ["", "README", "a.b.c", ".hidden", "dir.d/name", "dir.d/name.org", "trailing.", "a/b/", "x..y"]
  const around = [...claims.byExt.keys()].flatMap((ext) => [
    `a${ext}`,
    `dir/a${ext}`,
    `A${ext.toUpperCase()}`,
    `a${ext.toLowerCase()}`,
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
