/**
 * THE RUNTIME CHECK, on real bundles of the installed Solid.
 *
 * The failure it exists for is one a person meets without seeing it: a shipped
 * client carrying Solid's development runtime, its attribution engine or the
 * diagnostics hand-over — larger, slower, and printing diagnostics into a
 * user's console — or a development client the browser suite cannot judge.
 * So the check is asked of bundles `bun build` makes from two entries, one a
 * plain import of `solid-js` and one that hands the diagnostics over the way
 * the development client does, each started with `NODE_ENV=production` and
 * with `NODE_ENV=development`: the two ways the client's own build is launched
 * (`./build.ts`).
 */
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterAll, beforeAll, describe, expect, test } from "bun:test"

import { SOLID_ATTRIBUTION_OPTIONS, SOLID_OBSERVE_GLOBAL } from "./solid-diagnostics.ts"
import { checkRuntime, fingerprints } from "./solid-runtime.ts"

const prints = fingerprints()
let root = ""
let made = 0

/** A bundle of one entry, built by a `bun` started with `NODE_ENV=<env>`, in
 *  a directory of its own. */
const bundled = (env: "production" | "development", entry: "plain" | "handover"): string => {
  const out = join(root, `${entry}-${env}-${made++}`)
  const built = Bun.spawnSync(
    [process.execPath, "build", join(root, `${entry}.ts`), "--target=browser", "--minify", "--outdir", out],
    { env: { ...process.env, NODE_ENV: env }, stdout: "pipe", stderr: "pipe" },
  )
  if (built.exitCode !== 0) throw new Error(`bun build (${entry}, ${env}) failed: ${built.stderr.toString()}`)
  return out
}

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "olai-solid-runtime-"))
  // The entries resolve `solid-js` the way the client does, through this
  // package's own dependencies.
  symlinkSync(join(import.meta.dir, "..", "node_modules"), join(root, "node_modules"))
  writeFileSync(join(root, "plain.ts"), `import { createSignal } from "solid-js"\nconsole.log(createSignal(1))\n`)
  // What `./client/solid-diagnostics.dev.ts` does, spelled out with the same
  // global and the same options.
  writeFileSync(join(root, "handover.ts"), [
    `import { OBSERVE } from "solid-js"`,
    `import { attribution } from "solid-js/attribution"`,
    `globalThis[${JSON.stringify(SOLID_OBSERVE_GLOBAL)}] = OBSERVE`,
    `attribution.enable(${JSON.stringify(SOLID_ATTRIBUTION_OPTIONS)})`,
  ].join("\n"))
})

afterAll(() => {
  rmSync(root, { recursive: true, force: true })
})

describe("which Solid runtime a client carries", () => {
  test("the strings are read from the installed runtime", () => {
    expect(prints.development.length).toBeGreaterThanOrEqual(8)
    expect(prints.attribution.length).toBeGreaterThan(0)
    expect(prints.handover).toBe(SOLID_OBSERVE_GLOBAL)
  })

  test("a plain bundle started with NODE_ENV=production passes as production and is refused as development", () => {
    const out = bundled("production", "plain")
    expect(checkRuntime(out, "production", prints)).toContain("solid runtime: production")
    expect(() => checkRuntime(out, "development", prints)).toThrow("carries no development runtime")
  })

  test("a bundle started with NODE_ENV=development is refused as production, naming the file", () => {
    const out = bundled("development", "plain")
    expect(() => checkRuntime(out, "production", prints)).toThrow(/carries Solid's development runtime .* in plain\.js\. Start the build with NODE_ENV=production/)
  })

  test("a development client with no attribution engine is refused as development", () => {
    const out = bundled("development", "plain")
    expect(() => checkRuntime(out, "development", prints)).toThrow("carries no attribution engine")
  })

  test("a development client with the engine but no hand-over is refused as development", () => {
    const out = bundled("development", "plain")
    writeFileSync(join(out, "engine.js"), `const code = "${prints.attribution[0]}"\n`)
    expect(() => checkRuntime(out, "development", prints)).toThrow("carries no diagnostics hand-over")
  })

  test("a development client that hands the diagnostics over passes as development", () => {
    const out = bundled("development", "handover")
    expect(checkRuntime(out, "development", prints)).toContain("the diagnostics hand-over")
  })

  test("a production client carrying the hand-over is refused, though its Solid is the production one", () => {
    // Started with NODE_ENV=production, the runtime and the engine resolve to
    // their production tiers; the hand-over is olai's own code, and only the
    // check stops it reaching a shipped client.
    const out = bundled("production", "handover")
    expect(() => checkRuntime(out, "production", prints)).toThrow(`carries the diagnostics hand-over ("${SOLID_OBSERVE_GLOBAL}") in handover.js`)
  })

  test("a production client carrying the attribution engine is refused", () => {
    const out = bundled("production", "plain")
    writeFileSync(join(out, "engine.js"), `const code = "${prints.attribution[0]}"\n`)
    expect(() => checkRuntime(out, "production", prints)).toThrow(`carries Solid's attribution engine, in engine.js (${prints.attribution[0]})`)
  })
})
