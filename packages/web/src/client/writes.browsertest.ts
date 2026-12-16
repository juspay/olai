/**
 * AN EDIT CUT WITH ITS CONNECTION IS MADE ONCE, AND ANSWERED (`./writes.ts`).
 *
 * Under the browser condition, because the wait for a next connection is a
 * reactive one (`./again.ts`): on a server-resolved Solid an effect never
 * runs its second half, and every case below would hang rather than say
 * anything.
 *
 * The rule: an edit the tab did not hear the answer to, because its
 * connection was replaced, is sent again with the SAME press once a newer
 * connection stands and can reach the server — and only then; any other
 * failure is the answer; and an edit still waiting when its row lets go of the
 * edit table ends there, in the words the door gives an edit nobody holds.
 */

import { expect, test } from "bun:test"
import { BusyFailure, NotFoundFailure, type OpFailure } from "@olai/format"
import type { EditWriters } from "@olai/plugin-api"
import type { Applied, PressedEdit } from "@olai/surface"
import { Effect, Result } from "effect"
import { createSignal, flush } from "solid-js"

import type { Connection } from "./again.ts"
import { REPLACED } from "./run.ts"
import { type HeldWrites, heldWrites } from "./writes.ts"

const EDIT = { verb: "title", id: "a", title: "b" } as const
const LANDED: Applied = { id: "a", title: "b", file: "house.olai" }

/** A row's edit table that answers each send with the next of `answers`,
 *  and keeps every edit it was sent. */
const table = (answers: Array<Effect.Effect<Applied, OpFailure>>) => {
  const seen: Array<PressedEdit> = []
  const edits: EditWriters = {
    register: () => Effect.void as never,
    write: (edit) => {
      seen.push(edit as PressedEdit)
      return answers.shift() ?? Effect.die(new Error("sent more often than the test expected"))
    },
  }
  return { edits, seen }
}

/** The wire's two facts, as signals a case moves. */
const wire = () => {
  const [epoch, setEpoch] = createSignal(1)
  const [reachable, setReachable] = createSignal(true)
  return { connection: { epoch, reachable }, setEpoch, setReachable }
}

const cut = Effect.fail(new BusyFailure({ reason: REPLACED }))

/** Hold `edits` for a row, and let the hold be read: a held table is a
 *  signal, published at the next flush, as it is long before any key in the
 *  app. */
const holding = (writes: HeldWrites, edits: EditWriters, connection: Connection) => {
  const stop = writes.holdEdits(edits, connection)
  flush()
  return stop
}

/** Let every promise already settled run its callbacks. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

test("an edit cut with its connection is made again, with the same press, once the next connection stands", async () => {
  const { edits, seen } = table([cut, Effect.succeed(LANDED)])
  const { connection, setEpoch, setReachable } = wire()
  const writes = heldWrites()
  const stop = holding(writes, edits, connection)
  setReachable(false)
  flush()
  const answer = writes.writeEdit(EDIT)
  await settle()
  expect(seen).toHaveLength(1)
  // A newer connection that cannot reach the server yet is not the one.
  setEpoch(2)
  flush()
  await settle()
  expect(seen).toHaveLength(1)
  setReachable(true)
  flush()
  expect(await answer).toEqual(Result.succeed(LANDED))
  expect(seen).toHaveLength(2)
  expect(typeof seen[0]?.press).toBe("string")
  expect(seen[1]?.press).toBe(seen[0]?.press)
  stop()
})

test("two edits carry two presses", async () => {
  const { edits, seen } = table([Effect.succeed(LANDED), Effect.succeed(LANDED)])
  const writes = heldWrites()
  const stop = holding(writes, edits, wire().connection)
  await writes.writeEdit(EDIT)
  await writes.writeEdit(EDIT)
  expect(seen[0]?.press).not.toBe(seen[1]?.press)
  stop()
})

test("any other failure is the answer, and nothing is made again", async () => {
  const { edits, seen } = table([Effect.fail(new NotFoundFailure({ reason: "no such node" }))])
  const { connection, setEpoch } = wire()
  const writes = heldWrites()
  const stop = holding(writes, edits, connection)
  const answer = await writes.writeEdit(EDIT)
  expect(Result.isFailure(answer) && answer.failure.message).toBe("no such node")
  setEpoch(2)
  flush()
  await settle()
  expect(seen).toHaveLength(1)
  stop()
})

test("an edit waiting when its row lets go of the edit table ends there, in that door's words", async () => {
  const { edits, seen } = table([cut])
  const { connection, setEpoch } = wire()
  const writes = heldWrites()
  const stop = holding(writes, edits, connection)
  const answer = writes.writeEdit(EDIT)
  await settle()
  expect(seen).toHaveLength(1)
  stop()
  const said = await answer
  expect(Result.isFailure(said) && said.failure.message).toBe("the capability for title is not active")
  // ...and a later connection sends nothing, through this table or another.
  const { edits: later, seen: laterSeen } = table([Effect.succeed(LANDED)])
  const stopLater = holding(writes, later, connection)
  setEpoch(2)
  flush()
  await settle()
  expect(seen).toHaveLength(1)
  expect(laterSeen).toHaveLength(0)
  stopLater()
})
