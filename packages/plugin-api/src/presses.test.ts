/**
 * WHAT A PRESS MEMORY KEEPS, AND WHERE ITS "ONCE" ENDS (`./presses.ts`).
 *
 * A repeat of a remembered press is answered with the first answer; a repeat
 * of a press the memory has forgotten is a new call and runs again. So the
 * bound is the rule's limit, and it is pinned here so nobody reads the memory
 * as unbounded: settled presses are forgotten oldest first, and a press whose
 * work is still running is never forgotten, since a repeat of it would start a
 * second run beside the first.
 */

import { expect, test } from "bun:test"
import { Deferred, Effect, Fiber } from "effect"

import { pressMemory } from "./presses.ts"

/** A memory over `kept` presses whose work runs on a fiber of its own. */
const memory = (kept: number) => pressMemory<number>(kept, (work) => Effect.asVoid(Effect.forkDetach(work)))

test("settled presses are forgotten oldest first, and a forgotten press runs again", async () => {
  let runs = 0
  const pressed = memory(2)
  const work = Effect.sync(() => ++runs)
  await Effect.runPromise(Effect.gen(function*() {
    expect(yield* pressed("a", work)).toBe(1)
    expect(yield* pressed("b", work)).toBe(2)
    expect(yield* pressed("c", work)).toBe(3)
    // "a" was the oldest of three settled presses over a memory of two.
    expect(yield* pressed("b", work)).toBe(2)
    expect(yield* pressed("c", work)).toBe(3)
    expect(yield* pressed("a", work)).toBe(4)
  }))
  expect(runs).toBe(4)
})

test("a press whose work is still running is never forgotten", async () => {
  let runs = 0
  const pressed = memory(1)
  await Effect.runPromise(Effect.gen(function*() {
    const gate = yield* Deferred.make<void>()
    const started = yield* Deferred.make<void>()
    const slow = Effect.gen(function*() {
      runs += 1
      yield* Deferred.succeed(started, undefined)
      yield* Deferred.await(gate)
      return 0
    })
    const first = yield* Effect.forkChild(pressed("slow", slow))
    yield* Deferred.await(started)
    // Two more presses over a memory of one: neither may push out the press
    // that is still being made.
    yield* pressed("b", Effect.succeed(1))
    yield* pressed("c", Effect.succeed(2))
    // Started at once, so the repeat is taken while the first is still running.
    const repeat = yield* Effect.forkChild(pressed("slow", slow), { startImmediately: true })
    yield* Deferred.succeed(gate, undefined)
    expect(yield* Fiber.join(first)).toBe(0)
    expect(yield* Fiber.join(repeat)).toBe(0)
  }))
  expect(runs).toBe(1)
})

test("a call cut while its press is being taken still leaves the press answered", async () => {
  // THE GAP between remembering a press and forking its work is inside
  // `detach`, which the caller supplies: this one stops there until told to
  // go. A call cut in that gap must not leave a press nothing will answer.
  let runs = 0
  const atGap = Deferred.makeUnsafe<void>()
  const go = Deferred.makeUnsafe<void>()
  const pressed = pressMemory<number>(4, (work) =>
    Effect.gen(function*() {
      yield* Deferred.succeed(atGap, undefined)
      yield* Deferred.await(go)
      yield* Effect.forkDetach(work, { startImmediately: true })
    }))
  const work = Effect.sync(() => ++runs)
  await Effect.runPromise(Effect.gen(function*() {
    const call = yield* Effect.forkChild(pressed("p", work))
    yield* Deferred.await(atGap)
    // The cut is sent now, while the call stands in the gap.
    const cut = yield* Effect.forkChild(Fiber.interrupt(call), { startImmediately: true })
    yield* Deferred.succeed(go, undefined)
    yield* Fiber.join(cut)
    expect(runs).toBe(1)
    expect(yield* pressed("p", work)).toBe(1)
  }))
  expect(runs).toBe(1)
})
