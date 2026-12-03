/**
 * WHICH SOLID RUNTIME A BUILT CLIENT CARRIES — asked of the client's own
 * files, against strings read from the Solid this tree has installed.
 *
 * ## Why the build has to ask
 *
 * `Bun.build` picks a package's `development` build unless the `bun` process
 * was STARTED with `NODE_ENV=production`; setting it inside the script changes
 * nothing. So which Solid a client carries is decided by how its build was
 * launched, a fact no file in the build can see, and for as long as nothing
 * looked the shipped client carried Solid's development runtime. The build
 * therefore reads its own output afterwards and fails unless the runtime in it
 * is the one it was asked for (`./build.ts`).
 *
 * ## What it looks for, and where those strings come from
 *
 * Nothing here is typed in: each string is read out of the installed runtime,
 * so a later Solid moves the check with it, and a Solid that moved the string
 * fails the read rather than leaving a check that can no longer match.
 *
 * - THE DEVELOPMENT RUNTIME: the footer Solid's development build appends to
 *   every diagnostic, the text of its `installConsoleFooter` template. That
 *   build installs the footer when it loads, so any client carrying the build
 *   carries the text, and the production build has no footer at all.
 * - THE ATTRIBUTION ENGINE: the diagnostic codes only the engine raises (its
 *   own file's codes, less any that another file of the runtime also names).
 *   A client that carries one has the engine in it.
 * - THE DIAGNOSTICS HAND-OVER: the global the development client writes
 *   Solid's diagnostics channel to (`./solid-diagnostics.ts`). This one is
 *   olai's own name, so it is read from the module that defines it.
 *
 * A production client carries none of the three. A development client carries
 * all three: the runtime, and the engine and the hand-over that let the
 * browser suite judge what it raises.
 */

import { readdirSync, readFileSync, statSync } from "node:fs"
import { dirname, join, relative } from "node:path"

import { SOLID_OBSERVE_GLOBAL } from "./solid-diagnostics.ts"

/** The two runtimes a client is built with. */
export type SolidRuntime = "production" | "development"

export const isSolidRuntime = (word: string | undefined): word is SolidRuntime =>
  word === "production" || word === "development"

/** The strings the check keys on, as read from the installed runtime. */
export interface Fingerprints {
  /** The development runtime's diagnostic footer. */
  readonly development: string
  /** The codes only the attribution engine raises. */
  readonly attribution: ReadonlyArray<string>
  /** The global the diagnostics hand-over writes. */
  readonly handover: string
}

type Exports = Record<string, unknown>

/** A package's directory and the `exports` its manifest declares. */
const packageOf = (name: string, from: string): { readonly dir: string; readonly exports: Exports } => {
  const manifest = Bun.resolveSync(`${name}/package.json`, from)
  const exports = (JSON.parse(readFileSync(manifest, "utf8")) as { readonly exports: Exports }).exports
  return { dir: dirname(manifest), exports }
}

/** The file one condition of one export names, as a path. */
const fileAt = (pkg: { readonly dir: string; readonly exports: Exports }, path: ReadonlyArray<string>): string => {
  let at: unknown = pkg.exports
  for (const step of path) at = (at as Record<string, unknown> | undefined)?.[step]
  if (typeof at === "object" && at !== null) at = (at as Record<string, unknown>)["default"]
  if (typeof at !== "string") throw new Error(`solid runtime: ${pkg.dir} declares no export at ${path.join(" › ")}`)
  return join(pkg.dir, at)
}

const text = (file: string): string => readFileSync(file, "utf8")

/** Every `.js` file under `dir`, at any depth. */
const scriptsUnder = (dir: string): ReadonlyArray<string> =>
  readdirSync(dir).flatMap((name) => {
    const at = join(dir, name)
    if (statSync(at).isDirectory()) return scriptsUnder(at)
    return name.endsWith(".js") ? [at] : []
  })

/** THE STRINGS, read once from the installed `solid-js` and `@solidjs/signals`
 *  — the copies this tree's client resolves. Each read that finds nothing, or
 *  finds the string where it must not be, throws naming what moved. */
export const fingerprints = (): Fingerprints => {
  const solid = packageOf("solid-js", import.meta.dir)
  const devFile = fileAt(solid, [".", "browser", "development"])
  const prodFile = fileAt(solid, [".", "browser"])
  const footers = [...text(devFile).matchAll(/`\[\$\{event\.code\}\]([^`$]+)\$\{guideUrl\(event\.code\)\}`/g)]
  if (footers.length !== 1) {
    throw new Error(`solid runtime: expected one diagnostic footer template in ${devFile}, found ${footers.length}; Solid changed how it writes the footer`)
  }
  const development = footers[0]![1]!.trim()
  if (development.length < 8) throw new Error(`solid runtime: the footer text "${development}" is too short to key on`)
  if (text(prodFile).includes(development)) {
    throw new Error(`solid runtime: the production build ${prodFile} carries the development footer "${development}", so it proves nothing`)
  }

  const signals = packageOf("@solidjs/signals", solid.dir)
  const engine = fileAt(signals, ["./attribution", "development"])
  const engineCodes = new Set([...text(engine).matchAll(/code: "([A-Z][A-Z_]{5,})"/g)].map((hit) => hit[1]!))
  // Every other file of the runtime a client could carry: Solid's own two
  // builds, and every file of signals but the engine's development and
  // observe tiers (the observe tier is the engine too, for Solid's devtools).
  const others = [
    devFile,
    prodFile,
    ...scriptsUnder(join(signals.dir, "dist")).filter((file) =>
      file !== engine && !relative(join(signals.dir, "dist"), file).startsWith("observe")),
  ].map(text)
  const attribution = [...engineCodes].filter((code) => !others.some((source) => source.includes(code))).sort()
  if (attribution.length === 0) {
    throw new Error(`solid runtime: no diagnostic code in ${engine} is the engine's alone, so its presence in a client could not be told`)
  }
  return { development, attribution, handover: SOLID_OBSERVE_GLOBAL }
}

/**
 * WHAT `distDir` CARRIES, and whether that is `runtime` — a sentence for the
 * build log when it is, a thrown sentence naming the files when it is not.
 */
export const checkRuntime = (distDir: string, runtime: SolidRuntime, prints: Fingerprints = fingerprints()): string => {
  const scripts = scriptsUnder(distDir)
  if (scripts.length === 0) throw new Error(`solid runtime: ${distDir} holds no script to check`)
  const carrying = (needle: string) => scripts.filter((file) => text(file).includes(needle)).map((file) => relative(distDir, file))
  const dev = carrying(prints.development)
  const engine = prints.attribution.flatMap((code) => carrying(code).map((file) => `${file} (${code})`))
  const handover = carrying(prints.handover)
  if (runtime === "production") {
    if (dev.length > 0) {
      throw new Error(`solid runtime: this production client carries Solid's development runtime ("${prints.development}") in ${dev.join(", ")}. Start the build with NODE_ENV=production.`)
    }
    if (engine.length > 0) {
      throw new Error(`solid runtime: this production client carries Solid's attribution engine, in ${engine.join(", ")}.`)
    }
    if (handover.length > 0) {
      throw new Error(`solid runtime: this production client carries the diagnostics hand-over ("${prints.handover}") in ${handover.join(", ")}.`)
    }
    return `solid runtime: production — none of ${scripts.length} scripts carries the development runtime, the diagnostics hand-over or any of the ${prints.attribution.length} codes only the attribution engine raises`
  }
  if (dev.length === 0) {
    throw new Error(`solid runtime: this development client carries no development runtime ("${prints.development}" is in none of ${scripts.length} scripts). Start the build with NODE_ENV=development.`)
  }
  if (engine.length === 0) {
    throw new Error(`solid runtime: this development client carries no attribution engine (none of its ${prints.attribution.length} codes is in any of ${scripts.length} scripts), so the browser suite could not judge what the engine raises.`)
  }
  if (handover.length === 0) {
    throw new Error(`solid runtime: this development client carries no diagnostics hand-over ("${prints.handover}" is in none of ${scripts.length} scripts), so the browser suite could not read what Solid raises.`)
  }
  return `solid runtime: development — ${dev.join(", ")} carries the development runtime, ${[...new Set(engine.map((at) => at.split(" ")[0]))].join(", ")} the attribution engine and ${handover.join(", ")} the diagnostics hand-over`
}
