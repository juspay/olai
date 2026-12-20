/**
 * THE SAVED-FILES DIRECTORY on its own: where a file lands, what is left
 * beside it, and what forgetting removes.
 */

import { mkdirSync, readdirSync, readFileSync, watch } from "node:fs"
import { join } from "node:path"

import { expect, test } from "bun:test"
import { Effect, Exit, Fiber, Scope } from "effect"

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

test("a write cut while its bytes go to disk has stopped when the cut returns: the folder is empty", async () => {
  const scope = Effect.runSync(Scope.make())
  const saved = await Effect.runPromise(openSaved(undefined).pipe(Scope.provide(scope)))
  const folder = join(saved.root, "drive")
  mkdirSync(folder)
  // The cut lands once the partial is there: the write has begun, and its bytes are on their way.
  const begun = new Promise<void>((resolve) => {
    const watcher = watch(folder, (_event, file) => {
      if (String(file).endsWith(".part")) {
        watcher.close()
        resolve()
      }
    })
  })
  const exit = await Effect.runPromise(Effect.gen(function*() {
    const writing = yield* Effect.forkChild(saved.write("drive", "big.bin", new Uint8Array(50 * 1024 * 1024)))
    yield* Effect.promise(() => begun)
    yield* Fiber.interrupt(writing)
    return yield* Fiber.await(writing)
  }))
  expect(Exit.hasInterrupts(exit)).toBe(true)
  expect(readdirSync(folder)).toEqual([])
  await Effect.runPromise(Scope.close(scope, Exit.void))
})
