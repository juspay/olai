/**
 * WHAT EACH MODULE A VAULT PLUGIN IS BOUND TO EXPORTS, read from the copies this
 * binary holds — handed to `@olai/plugin-build` so a name a plugin imports and
 * its module does not have is refused when the plugin is built, naming the word,
 * instead of throwing where the plugin uses it.
 *
 * ## Where each list comes from
 *
 * From the modules themselves, never typed in, so a later Solid or Effect moves
 * the lists without anybody editing them:
 *
 * - The server half is bound to `effect` and the server door of
 *   `@olai/plugin-api` (`./runtime.ts`'s registry), so its lists are the keys of
 *   those very namespaces.
 * - The browser half is bound in the tab, to the page's own copies
 *   (`@olai/web`'s `host/shared.ts`). `effect` is one build everywhere, so its
 *   namespace answers here too. `solid-js` is not: this process imports
 *   Solid's server build, whose list has server-only names, so the list is read
 *   from the text of the package's BROWSER build, which is what the page loads.
 *   The browser door of `@olai/plugin-api` is read from its own source the same
 *   way, following each `export * from` of a file of its own.
 * - `@solidjs/web` is not checked: an author may not write it, and what the
 *   compiler emits from it is the compiler's to get right.
 *
 * `./names.browsertest.ts` holds the two text readings equal to the namespaces a
 * browser resolution actually loads.
 */

import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"

import type { Half } from "@olai/plugin-build"
import * as services from "@olai/plugin-api/services"
import * as effect from "effect"

/** A module text's export names, by Bun's own parse — a name in a comment or a
 *  string is not one. `export * from` is not listed; {@link exportsFollowing}
 *  follows the ones it can. */
const exportsOf = (text: string): ReadonlyArray<string> =>
  new Bun.Transpiler({ loader: "tsx" }).scan(text).exports

/** The file a package's BROWSER build is, read off its own manifest: the
 *  `browser` condition of its `.` export, as a bundler for the page picks it. */
export const browserEntryOf = (pkg: string): string => {
  const manifest = Bun.resolveSync(`${pkg}/package.json`, import.meta.dir)
  const dot = (JSON.parse(readFileSync(manifest, "utf8")) as { readonly exports: Record<string, unknown> }).exports["."]
  const browser = (dot as { readonly browser?: { readonly default?: unknown } }).browser?.default
  if (typeof browser !== "string") throw new Error(`${pkg} names no browser build in its manifest`)
  return join(dirname(manifest), browser)
}

/** A source file's export names, and those of every file of its own it
 *  re-exports whole. */
const exportsFollowing = (file: string, seen: Set<string> = new Set()): ReadonlyArray<string> => {
  if (seen.has(file)) return []
  seen.add(file)
  const text = readFileSync(file, "utf8")
  const whole = [...text.matchAll(/^export \* from ["'](\.[^"']+)["']/gm)].map((hit) => join(dirname(file), hit[1]!))
  return [...exportsOf(text), ...whole.flatMap((next) => exportsFollowing(next, seen))]
}

/** The browser half's lists, as text readings. Exported for the test that
 *  holds them to what a browser resolution loads. */
export const browserReadings = (): { readonly api: ReadonlySet<string>; readonly solid: ReadonlySet<string> } => ({
  api: new Set(exportsFollowing(Bun.resolveSync("@olai/plugin-api", import.meta.dir))),
  solid: new Set(exportsOf(readFileSync(browserEntryOf("solid-js"), "utf8"))),
})

let server: ReadonlyMap<string, ReadonlySet<string>> | undefined
let browser: ReadonlyMap<string, ReadonlySet<string>> | undefined

/** What each module a half is bound against exports, by specifier — read once
 *  per process, since the binary does not change under it. */
export const namesFor = (half: Half): ReadonlyMap<string, ReadonlySet<string>> => {
  if (half === "server") {
    server ??= new Map([
      ["@olai/plugin-api", new Set(Object.keys(services))],
      ["effect", new Set(Object.keys(effect))],
    ])
    return server
  }
  if (browser === undefined) {
    const read = browserReadings()
    browser = new Map([
      ["@olai/plugin-api", read.api],
      ["effect", new Set(Object.keys(effect))],
      ["solid-js", read.solid],
    ])
  }
  return browser
}
