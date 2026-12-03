/**
 * THE RUNTIME CHECK, on real bundles of the installed Solid.
 *
 * The failure it exists for is one a person meets without seeing it: a shipped
 * client carrying Solid's development runtime, which is larger, slower, and
 * prints diagnostics into a user's console. So the check is asked of two
 * bundles `bun build` makes from one import of `solid-js`, one started with
 * `NODE_ENV=production` and one with `NODE_ENV=development` — the two ways the
 * client's own build is launched (`./build.ts`).
 */
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterAll, beforeAll, describe, expect, test } from "bun:test"

import { checkRuntime, fingerprints } from "./solid-runtime.ts"

const prints = fingerprints()
let root = ""

/** A bundle of one `solid-js` import, built by a `bun` started with
 *  `NODE_ENV=<env>`, in its own directory. */
const bundled = (env: "production" | "development"): string => {
  const out = join(root, env)
  const built = Bun.spawnSync(
    [process.execPath, "build", join(root, "entry.ts"), "--target=browser", "--minify", "--outdir", out],
    { env: { ...process.env, NODE_ENV: env }, stdout: "pipe", stderr: "pipe" },
  )
  if (built.exitCode !== 0) throw new Error(`bun build (${env}) failed: ${built.stderr.toString()}`)
  return out
}

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "olai-solid-runtime-"))
  // The entry resolves `solid-js` the way the client does, through this
  // package's own dependencies.
  symlinkSync(join(import.meta.dir, "..", "node_modules"), join(root, "node_modules"))
  writeFileSync(join(root, "entry.ts"), `import { createSignal } from "solid-js"\nconsole.log(createSignal(1))\n`)
})

afterAll(() => {
  rmSync(root, { recursive: true, force: true })
})

describe("which Solid runtime a client carries", () => {
  test("the strings are read from the installed runtime", () => {
    expect(prints.development.length).toBeGreaterThanOrEqual(8)
    expect(prints.attribution.length).toBeGreaterThan(0)
  })

  test("a bundle started with NODE_ENV=production passes as production and is refused as development", () => {
    const out = bundled("production")
    expect(checkRuntime(out, "production", prints)).toContain("solid runtime: production")
    expect(() => checkRuntime(out, "development", prints)).toThrow("carries no development runtime")
  })

  test("a bundle started with NODE_ENV=development is refused as production, naming the file", () => {
    const out = bundled("development")
    expect(checkRuntime(out, "development", prints)).toContain("solid runtime: development")
    expect(() => checkRuntime(out, "production", prints)).toThrow(/carries Solid's development runtime .* in entry\.js\. Start the build with NODE_ENV=production/)
  })

  test("a production client carrying the attribution engine is refused", () => {
    const out = bundled("production")
    writeFileSync(join(out, "engine.js"), `const code = "${prints.attribution[0]}"\n`)
    expect(() => checkRuntime(out, "production", prints)).toThrow(`carries Solid's attribution engine, in engine.js (${prints.attribution[0]})`)
  })
})
