import { expect, test } from "bun:test"
import type { AttentionEntry } from "@olai/plugin-api/services"
import { Deferred, Effect, Fiber } from "effect"

import { makeLooks } from "./looks.ts"

/** One list whose reads the test holds and counts: `reached(n)` settles once
 *  the `n`th read has started, and every read waits until `release`. */
const listOf = () => {
  const started: Array<Deferred.Deferred<void>> = []
  const nth = (n: number) => started[n - 1] ??= Deferred.makeUnsafe<void>()
  let reads = 0
  let gate = Deferred.makeUnsafe<void>()
  const entry: AttentionEntry = {
    plugin: "journal", key: "journal", said: "Agenda", order: 20, moved: () => 0,
    read: () => Effect.suspend(() => {
      reads++
      Deferred.doneUnsafe(nth(reads), Effect.void)
      return Effect.as(Deferred.await(gate), { items: [{ id: "worktop", label: "order the worktop" }] })
    }),
  }
  return {
    entry,
    reads: () => reads,
    reached: (n: number) => Effect.runPromise(Deferred.await(nth(n))),
    release: () => {
      const held = gate
      gate = Deferred.makeUnsafe<void>()
      Deferred.doneUnsafe(held, Effect.void)
    },
  }
}

const looksOver = (entry: AttentionEntry) =>
  makeLooks({ holding: () => true, entries: () => [entry], day: () => "2026-08-12", now: () => "2026-08-12T09:00:00Z", changed: () => {} })

test("two callers started in the same step make one read of a list, and both see it", async () => {
  const list = listOf()
  const looks = looksOver(list.entry)
  const since = looks.started()
  const both = Effect.runFork(Effect.all([looks.fresh(list.entry, since), looks.fresh(list.entry, since)], { concurrency: "unbounded" }))
  await list.reached(1)
  list.release()
  await Effect.runPromise(Fiber.join(both))
  expect(list.reads()).toBe(1)
  expect(looks.looked().map((one) => one.source.items.map((item) => item.label))).toEqual([["order the worktop"]])
})

test("a caller cut while its read waits leaves no read in flight: the next caller reads again", async () => {
  const list = listOf()
  const looks = looksOver(list.entry)
  const first = Effect.runFork(looks.fresh(list.entry, looks.started()))
  await list.reached(1)
  await Effect.runPromise(Fiber.interrupt(first))
  const next = Effect.runFork(looks.fresh(list.entry, looks.started()))
  await list.reached(2)
  list.release()
  await Effect.runPromise(Fiber.join(next))
  expect(list.reads()).toBe(2)
  expect(looks.looked()).toHaveLength(1)
})

test("a reading that says when its lines are from is held with that time, not the time it answered", async () => {
  // Google out of reach: the lines read at 09:41, answered at 10:00 under a notice.
  const kept: AttentionEntry = {
    plugin: "google", key: "google.mail", said: "Mail", order: 30, moved: () => 0,
    read: () => Effect.succeed({ items: [{ id: "quote", label: "worktop quote" }], from: "2026-08-12T09:41:00Z" }),
  }
  const looks = makeLooks({ holding: () => true, entries: () => [kept], day: () => "2026-08-12", now: () => "2026-08-12T10:00:00Z", changed: () => {} })
  await Effect.runPromise(looks.fresh(kept, looks.started()))
  expect(looks.looked().map((one) => one.at)).toEqual(["2026-08-12T09:41:00Z"])
  // A reading with no `from` is from now.
  const now: AttentionEntry = { ...kept, key: "google.calendar", read: () => Effect.succeed({ items: [] }) }
  const looksNow = makeLooks({ holding: () => true, entries: () => [now], day: () => "2026-08-12", now: () => "2026-08-12T10:00:00Z", changed: () => {} })
  await Effect.runPromise(looksNow.fresh(now, looksNow.started()))
  expect(looksNow.looked().map((one) => one.at)).toEqual(["2026-08-12T10:00:00Z"])
})
