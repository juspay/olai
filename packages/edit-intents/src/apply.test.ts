/**
 * ONE PRESS IS ONE WRITE (`./apply.ts`'s `editPresses`).
 *
 * A page that did not hear an edit's answer, because its connection was
 * replaced, sends the edit again with the press it was first sent with. The
 * row must write it once and answer both calls with the first one's answer —
 * including when the first call was cut AFTER its write was made, which is the
 * whole case: the work belongs to the row's scope, not to the call.
 */

import { expect, test } from "bun:test"
import { NotFoundFailure, type OpFailure } from "@olai/format"
import type { Edit, Applied } from "@olai/surface"
import { RequestAuthority } from "@olai/plugin-api/authority"
import { Deferred, Effect, Fiber } from "effect"

import { editPresses } from "./apply.ts"

const EDIT: Edit = { verb: "title", id: "a", title: "b" }

/** A row's write that counts itself and answers with which write it was. */
const counting = () => {
  let writes = 0
  const apply = (_edit: Edit): Effect.Effect<Applied, OpFailure> =>
    Effect.sync(() => {
      writes += 1
      return { id: "a", title: `write ${writes}`, file: "house.olai" }
    })
  return { apply, writes: () => writes }
}

test("the same press twice is one write and the same answer", async () => {
  const row = counting()
  const [first, second] = await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const apply = yield* editPresses(row.apply)
    return [yield* apply({ ...EDIT, press: "p" }), yield* apply({ ...EDIT, press: "p" })] as const
  })))
  expect(row.writes()).toBe(1)
  expect(second).toEqual(first)
  expect(first.title).toBe("write 1")
})

test("a refusal is the press's answer too, and is not tried again", async () => {
  let writes = 0
  const refusing = (_edit: Edit): Effect.Effect<Applied, OpFailure> =>
    Effect.suspend(() => {
      writes += 1
      return Effect.fail(new NotFoundFailure({ reason: "no such node" }))
    })
  const [first, second] = await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const apply = yield* editPresses(refusing)
    return [yield* Effect.flip(apply({ ...EDIT, press: "p" })), yield* Effect.flip(apply({ ...EDIT, press: "p" }))] as const
  })))
  expect(writes).toBe(1)
  expect(second).toBe(first)
})

test("a call cut while its write runs is answered, on its repeat, with that write's answer", async () => {
  let writes = 0
  let finished = false
  const result = await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const started = yield* Deferred.make<void>()
    const gate = yield* Deferred.make<void>()
    const slow = (_edit: Edit): Effect.Effect<Applied, OpFailure> =>
      Effect.gen(function*() {
        writes += 1
        yield* Deferred.succeed(started, undefined)
        yield* Deferred.await(gate)
        finished = true
        return { id: "a", title: "written once", file: "house.olai" }
      })
    const apply = yield* editPresses(slow)
    // The first call goes with its connection while the write is under way.
    const call = yield* Effect.forkChild(apply({ ...EDIT, press: "p" }))
    yield* Deferred.await(started)
    yield* Fiber.interrupt(call)
    // The call is made again while the write is still running: it waits for
    // that write's answer rather than starting a second one.
    const repeat = yield* Effect.forkChild(apply({ ...EDIT, press: "p" }), { startImmediately: true })
    yield* Deferred.succeed(gate, undefined)
    return yield* Fiber.join(repeat)
  })))
  expect(finished).toBe(true)
  expect(writes).toBe(1)
  expect(result.title).toBe("written once")
})

test("an edit with no press is written every time it is sent, as before presses", async () => {
  const row = counting()
  const [first, second] = await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const apply = yield* editPresses(row.apply)
    return [yield* apply(EDIT), yield* apply(EDIT)] as const
  })))
  expect(row.writes()).toBe(2)
  expect([first.title, second.title]).toEqual(["write 1", "write 2"])
})

test("the write runs as the caller that sent it, though it runs on the row's scope", async () => {
  const seen = await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    let writer: string | undefined
    const reading = (_edit: Edit): Effect.Effect<Applied, OpFailure> =>
      Effect.map(RequestAuthority, (caller) => {
        writer = caller.writer
        return { id: "a", title: "b", file: "house.olai" }
      })
    const apply = yield* editPresses(reading)
    yield* Effect.provideService(apply({ ...EDIT, press: "p" }), RequestAuthority, { writer: "mcp" })
    return writer
  })))
  expect(seen).toBe("mcp")
})
