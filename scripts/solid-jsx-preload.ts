/**
 * Compile `.tsx` with Solid's compiler, in every process that runs tests.
 *
 * WHY A PRELOAD AT ALL. Bun compiles JSX itself, and what it emits is a
 * runtime factory call plus an import of `@solidjs/web/jsx-dev-runtime` —
 * a module Solid 2 does not publish. So a test that reaches a `.tsx`, however
 * indirectly, dies on the IMPORT: `SyntaxError: Export named 'jsxDEV' not
 * found in module '…/@solidjs/web/dist/web.dev.js'`. That is one module
 * failure in a unit test and the whole browser suite in the cucumber harness,
 * which stopped before its first scenario. `Bun.plugin` is the only way to put
 * another compiler in front of the runtime loader, and a preload is the only
 * place `Bun.plugin` may be called from. The compile step itself is the
 * client build's, shared rather than copied (`packages/web/src/solid-jsx.ts`,
 * whose header has the rest of the argument).
 *
 * HOW IT KNOWS WHAT TO COMPILE FOR. Solid ships one package per role with
 * several builds inside it, and which one a process gets is the resolver's
 * answer to the export conditions it was started with: plain `bun test` gets
 * the server build, `--conditions browser` the DOM build, and `development`
 * picks the `.dev.` variant of either. Compiled the other way round a module
 * either fails to load or throws `Client-only API called on the server side`
 * — so the compiler is told what the resolver already decided, by ASKING it,
 * rather than by reading `process.argv` for a flag whose spelling is not
 * ours. `Bun.resolveSync` honours `--conditions`, so one question answers it.
 *
 * WHERE THIS IS LOADED FROM. Two runners, two spellings, one file: the root
 * `bunfig.toml`'s `[test] preload` for `bun test`, and
 * `packages/tests/bunfig.toml`'s top-level `preload` for the cucumber harness,
 * which is `bun <script>` and not `bun test`. Cucumber's parallel workers are
 * `child_process.fork`ed with the coordinator's cwd, so they read that same
 * bunfig and load this file too.
 */

import { basename } from "node:path"

import { solidJsx, type SolidJsxOptions } from "../packages/web/src/solid-jsx.ts"

/** Every build `@solidjs/web` publishes, and what each one needs compiling for.
 *  Spelled out rather than pattern-matched: a build this tree has not met is a
 *  question to answer, not a default to fall into. `.observe.` is the
 *  diagnostics build, which no leg resolves yet. */
const BUILDS: Readonly<Record<string, SolidJsxOptions>> = {
  "server.js": { generate: "ssr", dev: false },
  "server.dev.js": { generate: "ssr", dev: true },
  "server.observe.js": { generate: "ssr", dev: false },
  "web.js": { generate: "dom", dev: false },
  "web.dev.js": { generate: "dom", dev: true },
  "web.observe.js": { generate: "dom", dev: false },
}

// Resolved from this file's own directory, so the answer is the repo's
// `@solidjs/web` whatever directory the runner was started in.
const resolved = Bun.resolveSync("@solidjs/web", import.meta.dir)
const options = BUILDS[basename(resolved)]
if (options === undefined) {
  throw new Error(
    `no Solid compile options for the @solidjs/web build at ${resolved} — ` +
      `add it to BUILDS in ${import.meta.path} saying which renderer it is`,
  )
}

Bun.plugin(solidJsx(options))
