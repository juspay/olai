/** The Solid JSX compile step, in ONE place: the client build runs it over the
 * app's faces (`build.ts`), and the test preload runs it over every `.tsx` a
 * test process loads (`scripts/solid-jsx-preload.ts`).
 *
 * BUN'S OWN JSX IS NEVER USED, in a build or in a test. Bun lowers JSX to a
 * runtime factory call and imports the factory from
 * `<jsxImportSource>/jsx-dev-runtime`; Solid 2 publishes no such module and no
 * `jsxDEV`, so a `.tsx` compiled that way does not even LOAD — `SyntaxError:
 * Export named 'jsxDEV' not found in module '…/@solidjs/web/dist/web.dev.js'`,
 * which is how the browser suite used to die before its first scenario. There
 * is nothing for a generic transform to stand in for either: Solid's compiler
 * does not emit a factory call at all, it lowers JSX to a cloned template plus
 * the fine-grained updates that are the whole of Solid's rendering model.
 *
 * The two options are the two decisions a caller has to make, and both are the
 * Babel plugin's own. Everything else stays at the plugin's defaults
 * (`generate: "dom"`, `dev: false`, `moduleName: "@solidjs/web"`).
 */

import { transformAsync } from "@babel/core"
// @ts-expect-error — the babel preset ships loose types
import babelTypeScript from "@babel/preset-typescript"
// @ts-expect-error — the Solid Babel plugin ships no types
import solidBabel from "@solidjs/babel-plugin"
import type { BunPlugin } from "bun"

export type SolidJsxOptions = {
  /** Which renderer the output calls into. `dom` is the browser's, and the
   *  default; `ssr` is the one the server build of `@solidjs/web` carries,
   *  which is what a Node process resolves. Compiled for the wrong one, a
   *  module either fails to load or throws `Client-only API called on the
   *  server side`. */
  readonly generate?: "dom" | "ssr"
  /** Source names in the output, which Solid's development runtime reads when
   *  it attributes a diagnostic. Only a development build has anything to read
   *  them with. */
  readonly dev?: boolean
}

/** A Bun plugin that hands every `.jsx`/`.tsx` to Solid's compiler. Usable both
 *  as a `Bun.build` plugin and — through `Bun.plugin` in a preload — as a
 *  runtime loader. */
export const solidJsx = (options: SolidJsxOptions = {}): BunPlugin => ({
  name: "olai-solid",
  setup(build) {
    build.onLoad({ filter: /\.(?:js|ts)x$/ }, async (args) => {
      const source = await Bun.file(args.path).text()
      const result = await transformAsync(source, {
        filename: args.path,
        plugins: [[solidBabel, options]],
        presets: [[babelTypeScript, {}]],
      })
      if (result?.code == null) {
        throw new Error(`the Solid transform produced no output for ${args.path}`)
      }
      return { contents: result.code, loader: "js" }
    })
  },
})
