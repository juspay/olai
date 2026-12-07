/**
 * THE SAVED-FILES DIRECTORY on its own: where a file lands, what is left
 * beside it, and what forgetting removes.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { expect, test } from "bun:test"
import { Effect, Exit, Scope } from "effect"

import { openSaved } from "./saved.ts"

test("a file is written under its folder by its name, with no partial left beside it; forget empties the directory", async () => {
  const scope = Effect.runSync(Scope.make())
  const saved = await Effect.runPromise(openSaved(undefined).pipe(Scope.provide(scope)))
  const bytes = new TextEncoder().encode("60 cm")
  const path = await Effect.runPromise(saved.write("m-quote", "0123456789abcdef-cabinets.md", bytes))
  expect(path).toBe(join(saved.root, "m-quote", "0123456789abcdef-cabinets.md"))
  expect(readFileSync(path, "utf8")).toBe("60 cm")
  expect(readdirSync(join(saved.root, "m-quote"))).toEqual(["0123456789abcdef-cabinets.md"])
  await Effect.runPromise(saved.forget())
  expect(readdirSync(saved.root)).toEqual([])
  await Effect.runPromise(Scope.close(scope, Exit.void))
})

test("a write cut on the way leaves no file by its name", async () => {
  const scope = Effect.runSync(Scope.make())
  const saved = await Effect.runPromise(openSaved(undefined).pipe(Scope.provide(scope)))
  const big = new Uint8Array(50 * 1024 * 1024)
  // Interrupted as soon as it starts: the write's signal is aborted and the partial removed.
  const exit = await Effect.runPromise(Effect.exit(Effect.timeoutOrElse(saved.write("drive", "big.bin", big), { duration: 0, orElse: () => Effect.fail(new Error("cut")) })))
  expect(Exit.isFailure(exit)).toBe(true)
  expect(existsSync(join(saved.root, "drive", "big.bin"))).toBe(false)
  await Effect.runPromise(Scope.close(scope, Exit.void))
})
