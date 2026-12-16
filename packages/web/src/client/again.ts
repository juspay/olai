/**
 * A CALL CUT WITH ITS CONNECTION, MADE AGAIN ON THE NEXT ONE.
 *
 * When a tab's connection is replaced while a call waits for its answer, the
 * call comes back `REPLACED` (`./run.ts`): the tab did not hear the answer,
 * which is not the same as the server not having taken the call. A call that
 * carries a PRESS (one id the page minted for the gesture, sent with every
 * attempt) can be made again safely: the server answers a press it has taken
 * with that press's own answer (`@olai/plugin-api`'s `pressMemory`). These are
 * the page's two halves of that rule, shared by every door that keeps it — the
 * Now page's buttons (`olai-plugin-now`'s `browser.tsx`) and the app's edit
 * door (`./writes.ts`).
 *
 * THE WIRE'S CLOCK, NOT A TIMER. The call is made again once a connection
 * newer than the one it was cut on stands and a question can reach the server
 * — two facts the wire publishes (`./wire.ts`'s `connectionEpoch` and
 * `connectionReachable`), handed in as a {@link Connection} so this module
 * dials nothing and a test can stand in for the wire.
 *
 * EVERY WAIT HAS AN OWNER. A wait is a reactive root, and the root's dispose is
 * put in the caller's `waits` set: the activation that owns the set disposes
 * every wait in it when it ends, so a call cut for a page that has gone is
 * never made again.
 */

import type { OpFailure } from "@olai/format"
import { type Effect, Result } from "effect"
import { createEffect, createRoot, runWithOwner, untrack } from "solid-js"

import { cutWithConnection, runAsync } from "./run.ts"

/** The two facts about this tab's connection a cut call waits on. */
export interface Connection {
  /** Which connection this tab is on; moves when a new one is established. */
  readonly epoch: () => number
  /** Whether a question can reach the server now. */
  readonly reachable: () => boolean
}

/** Settles once a connection newer than `epoch` stands and a question can
 *  reach the server; never, if the owner of `waits` disposes it first. */
export const nextConnection = (connection: Connection, epoch: number, waits: Set<() => void>): Promise<void> => {
  const { promise, resolve } = Promise.withResolvers<void>()
  runWithOwner(null, () => createRoot((dispose) => {
    waits.add(dispose)
    createEffect(() => connection.epoch() !== epoch && connection.reachable(), (ready) => {
      if (!ready) return
      waits.delete(dispose)
      queueMicrotask(dispose)
      resolve()
    })
  }))
  return promise
}

/**
 * Make the call `make` builds; if it is cut with its connection
 * (`cutWithConnection`: a redial, or the socket closing under it), wait for
 * `next` and make it again — the SAME call, so it must carry the press it was
 * first made with. Every other outcome is handed back as it came. `make`
 * answering `undefined` (the door it calls through is not on the tab's wire)
 * is answered `undefined`, without a call.
 */
export function throughDoor<A>(
  connection: Connection,
  next: (epoch: number) => Promise<void>,
  make: () => Effect.Effect<A, unknown>,
): Promise<Result.Result<A, OpFailure>>
export function throughDoor<A>(
  connection: Connection,
  next: (epoch: number) => Promise<void>,
  make: () => Effect.Effect<A, unknown> | undefined,
): Promise<Result.Result<A, OpFailure> | undefined>
export function throughDoor<A>(
  connection: Connection,
  next: (epoch: number) => Promise<void>,
  make: () => Effect.Effect<A, unknown> | undefined,
): Promise<Result.Result<A, OpFailure> | undefined> {
  const work = make()
  if (work === undefined) return Promise.resolve(undefined)
  // The connection the call goes out on, read without subscribing: a call is
  // made from an effect's callback as often as from a press.
  const epoch = untrack(connection.epoch)
  return runAsync(work).then((outcome) =>
    Result.isFailure(outcome) && cutWithConnection(outcome.failure)
      ? next(epoch).then(() => throughDoor(connection, next, make))
      : outcome)
}
