/**
 * GOOGLE'S LISTS ON THE NOW PAGE — what the activation last read of Google
 * for each list, handed to core's `Attention` door, and the one fiber that
 * reads it again.
 *
 * A list's `read` NEVER WAITS ON GOOGLE: it answers what is held at once, so
 * the Now page, which waits for every source on each beat, is never held up by
 * a network round trip. When what is held was asked for more than `poll` ago
 * (the `Clock` service's time), or for another day, the `read` wakes the
 * refresh, and the list says `changed` once the new reading has moved. With
 * nobody reading, nothing is asked of Google. With no account, a list holds no
 * line and makes no call.
 *
 * ONE REFRESH AT A TIME, on one fiber forked on the activation's scope: a stop
 * interrupts it and the request it is waiting on. Google refusing, or out of
 * reach, leaves the last reading standing; with none, the list is one `notice`
 * line in the refusal's own words.
 *
 * WHAT IS HELD BELONGS TO THE CONNECTION (`./connection.ts`): each list's
 * reading lives in the activation's `Held`, so Disconnect or a new connection
 * forgets it with the labels and the questions. A refresh still running for
 * the old connection writes into what was forgotten, never into the new one.
 * {@link NowLists.changed} then says every list changed and wakes the fiber,
 * as it does when an account arrives or leaves.
 */

import type { Attention, AttentionReading, Clock } from "@olai/plugin-api/services"
import { Effect, Queue, type Scope } from "effect"

import type { Held } from "./connection.ts"
import type { Refused } from "./questions.ts"

/** One list Google hands Now. */
export interface NowList {
  /** The list's name, its key on Now being `google.<list>`. */
  readonly list: string
  readonly said: string
  readonly order: number
  /** ONE LOOK AT GOOGLE for `day`: a reading, or Google's refusal. It never
   *  waits on the person. */
  readonly look: (day: string) => Effect.Effect<AttentionReading, Refused>
}

export interface NowLists {
  /** What the lists read may have moved with no look of theirs: the
   *  connection changed and its readings were forgotten, or an account came
   *  or went. Says every list changed, and looks again. */
  readonly changed: Effect.Effect<void>
}

/** One list's standing for one connection. */
interface Standing {
  reading: AttentionReading | null
  /** The day the reading is about. */
  day: string | null
  /** When Google was last asked, in milliseconds. */
  tried: number | null
}

const NOTHING: AttentionReading = { items: [] }

/** A refusal with no reading to keep: one `notice` line in its words. */
export const refusedReading = (reason: string): AttentionReading => ({ items: [{ id: "refused", label: reason, tone: "notice" }] })

export const nowLists = (deps: {
  readonly attention: Pick<Attention, "register">
  readonly clock: Clock
  /** The `poll` setting: the youngest a reading is asked for again. */
  readonly pollMs: number
  readonly held: Held
  /** Whether an account is connected at all, working or not. */
  readonly present: () => boolean
  readonly lists: ReadonlyArray<NowList>
}): Effect.Effect<NowLists, never, Scope.Scope> =>
  Effect.gen(function*() {
    const { attention, clock, pollMs, held, present } = deps
    const wakes = yield* Queue.sliding<void>(1)
    const wake = Queue.offer(wakes, undefined)
    const millis = (): number => Date.parse(clock.now())

    const lanes = yield* Effect.forEach(deps.lists, (list) =>
      Effect.gen(function*() {
        /** The day the page last asked for: the page's, not the account's. */
        let wanted: string | null = null
        const standing = (): Standing => held.get(`now.${list.list}`, (): Standing => ({ reading: null, day: null, tried: null }))
        const stale = (day: string): boolean => {
          const now = standing()
          return now.day !== day || now.tried === null || millis() - now.tried >= pollMs
        }
        const { changed } = yield* attention.register({
          list: list.list,
          said: list.said,
          order: list.order,
          read: (day) =>
            Effect.suspend(() => {
              if (!present()) return Effect.succeed(NOTHING)
              wanted = day
              const reading = standing().reading ?? NOTHING
              return stale(day) ? Effect.as(wake, reading) : Effect.succeed(reading)
            }),
        })
        const refresh = Effect.suspend(() => {
          const day = wanted
          if (day === null || !present() || !stale(day)) return Effect.void
          // THIS CONNECTION'S STANDING, held across the look: a connection that
          // changes meanwhile has a standing of its own.
          const mine = standing()
          mine.tried = millis()
          return Effect.flatMap(Effect.result(list.look(day)), (answer) => {
            const next = answer._tag === "Success" ? answer.success : mine.reading ?? refusedReading(answer.failure.reason)
            const moved = JSON.stringify(next) !== JSON.stringify(mine.reading)
            mine.reading = next
            mine.day = day
            return moved && standing() === mine ? changed : Effect.void
          })
        })
        return { refresh, changed }
      }))

    yield* Effect.forkScoped(Effect.forever(Effect.andThen(Queue.take(wakes), Effect.forEach(lanes, (lane) => lane.refresh, { discard: true }))))

    return { changed: Effect.andThen(Effect.forEach(lanes, (lane) => lane.changed, { discard: true }), wake) }
  })
