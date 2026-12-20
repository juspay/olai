/**
 * NOW'S LOOKS AT ITS LISTS — the last look of each list, and the reads in
 * flight, owned by the updater (`./updater.ts`) and gone with it.
 *
 * A read is a look (the `Attention` door's `read`), ONE AT A TIME PER LIST:
 * finding no read in flight and recording a new one is one synchronous step,
 * with the release installed before anything can cut it, so two callers
 * never both start one and an interrupted caller never leaves a record
 * nobody completes. Lists do not wait on each other.
 *
 * A look is kept only while `holding` says an agent is picked and the entry is
 * still registered; `forget` drops them all, and a read that started before
 * is then kept by nobody.
 */
import type { AttentionEntry } from "@olai/plugin-api/services"
import { Deferred, Effect, Exit } from "effect"

import { type ReadSource, sourceOf } from "./lines.ts"

/** THE LAST LOOK OF ONE LIST. */
export interface Held {
  /** The entry it was read from: a list registered again is another one. */
  readonly entry: AttentionEntry
  readonly source: ReadSource
  /** When its lines were read: the reading's own `from` when it answered
   *  lines from an earlier look, else the clock time the read answered. */
  readonly at: string
  /** The entry's `moved()` when the read started. */
  readonly moved: number
  /** Which read it was: reads are numbered as they start. */
  readonly look: number
}

/** A read in flight, by the number it started under. */
interface Looking {
  readonly look: number
  readonly done: Deferred.Deferred<void>
}

export interface Looks {
  /** How many reads have started: a read's number is the count at its start. */
  readonly started: () => number
  /** A READ OF `entry` STARTED AFTER `since`: one held already, one in flight
   *  joined, else a new one once any earlier read of it has ended. A list no
   *  longer registered, or no agent picked, needs none. */
  readonly fresh: (entry: AttentionEntry, since: number) => Effect.Effect<void>
  /** {@link fresh} for each entry, all at once. */
  readonly readEach: (entries: ReadonlyArray<AttentionEntry>, since: number) => Effect.Effect<void>
  /** The last looks of the entries registered now, in the door's order. */
  readonly looked: () => ReadonlyArray<Held>
  /** A LIST IS DUE when it was never read, was read from another entry, or
   *  said `changed` since its read started. */
  readonly due: (entry: AttentionEntry) => boolean
  /** Drops the looks of entries no longer registered; `true` when one went. */
  readonly prune: () => boolean
  /** Drops every look, and a read in flight is kept by nobody; `true` when
   *  one was held. */
  readonly forget: () => boolean
}

export const makeLooks = (deps: {
  /** An agent is picked, or being picked: only then is a look kept. */
  readonly holding: () => boolean
  readonly entries: () => ReadonlyArray<AttentionEntry>
  /** The day a read is handed. */
  readonly day: () => string
  readonly now: () => string
  /** A look was kept: what a reader sees moved. */
  readonly changed: () => void
}): Looks => {
  const held = new Map<string, Held>()
  const looking = new Map<AttentionEntry, Looking>()
  let looks = 0
  /** Moves each time what is held is forgotten. */
  let forgotten = 0

  const fresh = (entry: AttentionEntry, since: number): Effect.Effect<void> =>
    Effect.uninterruptibleMask((restore) => Effect.suspend(() => {
      if (!deps.holding() || !deps.entries().includes(entry)) return Effect.void
      const one = held.get(entry.key)
      if (one !== undefined && one.entry === entry && one.look > since) return Effect.void
      const flying = looking.get(entry)
      if (flying !== undefined) return restore(Effect.andThen(Deferred.await(flying.done), fresh(entry, since)))
      // THE CLAIM: found none in flight and recorded this one, with nothing
      // suspended between, and the release installed before anything can cut it.
      const mine: Looking = { look: ++looks, done: Deferred.makeUnsafe<void>() }
      const moved = entry.moved()
      const from = forgotten
      looking.set(entry, mine)
      return Effect.ensuring(
        restore(Effect.flatMap(entry.read(deps.day()), (reading) => Effect.sync(() => {
          if (from !== forgotten || !deps.holding() || !deps.entries().includes(entry)) return
          held.set(entry.key, { entry, source: sourceOf(entry, reading), at: reading.from ?? deps.now(), moved, look: mine.look })
          deps.changed()
        }))),
        Effect.suspend(() => {
          looking.delete(entry)
          return Deferred.done(mine.done, Exit.void)
        }),
      )
    }))

  return {
    started: () => looks,
    fresh,
    readEach: (entries, since) => Effect.forEach(entries, (entry) => fresh(entry, since), { concurrency: "unbounded", discard: true }),
    looked: () =>
      deps.entries().flatMap((entry) => {
        const one = held.get(entry.key)
        return one !== undefined && one.entry === entry ? [one] : []
      }),
    due: (entry) => {
      const one = held.get(entry.key)
      return one === undefined || one.entry !== entry || entry.moved() !== one.moved
    },
    prune: () => {
      const entries = deps.entries()
      const left = [...held].filter(([, one]) => !entries.includes(one.entry))
      for (const [key] of left) held.delete(key)
      return left.length > 0
    },
    forget: () => {
      forgotten++
      if (held.size === 0) return false
      held.clear()
      return true
    },
  }
}
