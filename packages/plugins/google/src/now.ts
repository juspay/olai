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
 * line saying, for the person, what to do ({@link unreadLine}). A look that
 * dies is warned of once and leaves the fiber standing for the next one.
 *
 * EVERY LOOK LEAVES ONE LINE AT INFO when it ends ({@link Trace}): how it
 * ended, how long it took, its calls by Google's tool name, its counts and the
 * answer's key names; a question's events are said as they happen. A read
 * that starts no look says nothing, and no line holds a word Google gave.
 *
 * WHAT IS HELD BELONGS TO THE CONNECTION (`./connection.ts`): each list's
 * reading lives in the activation's `Held`, so Disconnect or a new connection
 * forgets it with the labels and the questions. A refresh still running for
 * the old connection writes into what was forgotten, never into the new one.
 * {@link NowLists.changed} then says every list changed and looks again at
 * once, as it does when the account comes, goes, breaks or heals.
 *
 * A QUESTION ANSWERED LOOKS AGAIN AT ONCE ({@link NowLists.ready}): the list
 * whose look waited on it looks whatever `poll` says, and says `changed` only
 * if its reading moved. An answer during a look gives one look after it.
 */

import type { Attention, AttentionItem, AttentionReading, Clock } from "@olai/plugin-api/services"
import { Effect, Queue, type Scope } from "effect"

import type { Held } from "./connection.ts"
import { type Mend, mendOf, type Refused } from "./questions.ts"
import type { Account } from "./wire.ts"

/** One list Google hands Now. */
export interface NowList {
  /** The list's name, its key on Now being `google.<list>`. */
  readonly list: string
  /** The heading, which is also the service's word a refusal names it with
   *  (`Mail`). */
  readonly said: string
  readonly order: number
  /** Where the whole list is: the address the list's last line opens. */
  readonly href: string
  /** The name the list's calls go under to Google's questions
   *  (`Asking.look`), by which it is told its question may be carried. */
  readonly asks: string
  /** ONE LOOK AT GOOGLE for `day`: a reading, or Google's refusal. It never
   *  waits on the person, and says what it did on `trace`. */
  readonly look: (day: string, trace: Trace) => Effect.Effect<AttentionReading, Refused>
}

/** WHAT ONE LOOK DID, in names and counts only, for the line it leaves in
 *  the log when it ends. Never a subject, sender, address, id, text, snippet,
 *  Google's question or Google's own sentence: Google's tool names, the
 *  answer's key names, Google's names for a choice and for why it left mail
 *  out, and counts. */
export interface Trace {
  /** One call to Google under Google's tool name `tool`: counted and timed;
   *  a question it meets is said at once, and a refusal is counted by kind. */
  readonly call: <A>(tool: string, work: Effect.Effect<A, Refused>) => Effect.Effect<A, Refused>
  /** Adds `by` to the count `name`: `pages`, `threads`, `lines`. */
  readonly count: (name: string, by?: number) => void
  /** Adds `by` to `name` within `group`: `dropped` by the part a thread or
   *  event lacks, `omitted` by Google's reason, `texts` by what became of one. */
  readonly tally: (group: string, name: string, by?: number) => void
  /** The key names of Google's answer. */
  readonly keys: (names: ReadonlyArray<string>) => void
  /** Said at once about the look's question: a fate learned, the question
   *  left, asking ended. */
  readonly question: (said: string) => void
}

/** A look's trace, and the line it ends in: how the look ended, how long it
 *  took, its calls by Google's tool name, then its counts. */
export const traceOf = (said: string, info: (line: string) => void): { readonly trace: Trace; readonly ended: (how: string) => void } => {
  const started = performance.now()
  const calls = new Map<string, { count: number; ms: number }>()
  const counts = new Map<string, number>()
  const groups = new Map<string, Map<string, number>>()
  let keys: ReadonlyArray<string> = []
  const tally = (group: string, name: string, by = 1): void => {
    const one = groups.get(group) ?? new Map<string, number>()
    one.set(name, (one.get(name) ?? 0) + by)
    groups.set(group, one)
  }
  const question = (what: string): void => info(`google: Now's ${said} look ${what}`)
  const trace: Trace = {
    call: (tool, work) =>
      Effect.suspend(() => {
        const from = performance.now()
        return work.pipe(
          Effect.tapError((refusal) =>
            Effect.sync(() => {
              if (refusal.question !== undefined) question(`met Google's question on ${tool} (${refusal.kind})`)
              tally("refused", `${tool} ${refusal.kind}${refusal.status === undefined ? "" : ` ${refusal.status}`}`)
            })
          ),
          Effect.ensuring(Effect.sync(() => {
            const one = calls.get(tool) ?? { count: 0, ms: 0 }
            calls.set(tool, { count: one.count + 1, ms: one.ms + performance.now() - from })
          })),
        )
      }),
    count: (name, by = 1) => { counts.set(name, (counts.get(name) ?? 0) + by) },
    tally,
    keys: (names) => { keys = [...new Set([...keys, ...names])] },
    question,
  }
  const ms = (value: number): string => `${Math.round(value)}ms`
  const ended = (how: string): void => {
    const parts = [
      `calls ${calls.size === 0 ? "none" : [...calls].map(([tool, one]) => `${tool} ${one.count} (${ms(one.ms)})`).join(", ")}`,
      ...[...counts].map(([name, count]) => `${name} ${count}`),
      ...[...groups].map(([group, one]) => `${group} ${[...one].map(([name, count]) => `${name} ${count}`).join(", ")}`),
      ...(keys.length === 0 ? [] : [`keys [${keys.join(", ")}]`]),
    ]
    info(`google: Now's ${said} look ${how} in ${ms(performance.now() - started)}; ${parts.join("; ")}`)
  }
  return { trace, ended }
}

/** How a refusal ended a look, by kind and HTTP status. */
const refusedHow = (refusal: Refused): string => `refused ${refusal.kind}${refusal.status === undefined ? "" : ` ${refusal.status}`}`

export interface NowLists {
  /** What the lists read may have moved with no look of theirs: the
   *  connection changed and its readings were forgotten, or the account came,
   *  went, broke or healed. Says every list changed, and looks again whatever
   *  `poll` says. */
  readonly changed: Effect.Effect<void>
  /** Whether the account `next` came, went, broke or healed since the last
   *  one seen, which is when {@link changed} is due; takes note of it. */
  readonly moved: (next: Account) => boolean
  /** The list whose calls go under `look` may carry its question now: it
   *  looks again at once, whatever `poll` says. */
  readonly ready: (look: string) => Effect.Effect<void>
}

/** The account as the lists care about it: whether there is one, and
 *  whether olai is waiting out a failure. */
const stateOf = (account: Account): string => `${account.status}:${account.retrying}`

/** One list's standing for one connection. */
interface Standing {
  reading: AttentionReading | null
  /** The day the reading is about. */
  day: string | null
  /** When Google was last asked, in milliseconds. */
  tried: number | null
}

const NOTHING: AttentionReading = { items: [] }

/** WHAT A LIST THAT COULD NOT BE READ SAYS, to the person and so to the agent
 *  that sorts the page: what happened, and what to do about it. */
export const UNREAD: Readonly<Record<Mend, (what: string) => string>> = {
  answer: (what) => `Google asks before olai reads your ${what}: answer it on the Google line.`,
  reconnect: (what) => `olai could not read your ${what}: press Reconnect on the Google line in the Plugins panel.`,
  wait: (what) => `olai could not read your ${what} just now, and tries again by itself.`,
}

/** A list that could not be read and holds no earlier reading: one `notice`
 *  line in {@link UNREAD}'s words. */
export const unreadLine = (said: string, mend: Mend): AttentionItem =>
  ({ id: "unread", label: UNREAD[mend](said.toLowerCase()), tone: "notice" })

export const nowLists = (deps: {
  readonly attention: Pick<Attention, "register">
  readonly clock: Clock
  /** The `poll` setting: the youngest a reading is asked for again. */
  readonly pollMs: number
  readonly held: Held
  /** The account as the line reads it: absent is no lines and no call. */
  readonly account: () => Account
  readonly warn: (line: string) => void
  /** Says one line in the service's log, at INFO: each look, once it ends. */
  readonly info: (line: string) => void
  readonly lists: ReadonlyArray<NowList>
}): Effect.Effect<NowLists, never, Scope.Scope> =>
  Effect.gen(function*() {
    const { attention, clock, pollMs, held, account, warn, info } = deps
    const wakes = yield* Queue.sliding<void>(1)
    const wake = Queue.offer(wakes, undefined)
    const millis = (): number => Date.parse(clock.now())
    const present = (): boolean => account().status !== "absent"
    let seen = stateOf(account())

    const lanes = yield* Effect.forEach(deps.lists, (list) =>
      Effect.gen(function*() {
        /** The day the page last asked for: the page's, not the account's. */
        let wanted: string | null = null
        /** Whether the last look died and was warned of. */
        let warned = false
        const standing = (): Standing => held.get(`now.${list.list}`, (): Standing => ({ reading: null, day: null, tried: null }))
        const stale = (day: string): boolean => {
          const now = standing()
          return now.day !== day || now.tried === null || millis() - now.tried >= pollMs
        }
        const { changed } = yield* attention.register({
          list: list.list,
          said: list.said,
          order: list.order,
          href: list.href,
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
          const { trace, ended } = traceOf(list.said, info)
          // The look is called inside the guarded effect: one that throws as it
          // is called is the same bug as one that dies while it runs.
          return Effect.result(Effect.suspend(() => list.look(day, trace))).pipe(
            Effect.flatMap((answer) => {
              warned = false
              ended(answer._tag === "Success" ? "read" : refusedHow(answer.failure))
              const next = answer._tag === "Success"
                ? answer.success
                : mine.reading ?? { items: [unreadLine(list.said, mendOf(answer.failure, account(), list.said))] }
              const moved = JSON.stringify(next) !== JSON.stringify(mine.reading)
              mine.reading = next
              mine.day = day
              return moved && standing() === mine ? changed : Effect.void
            }),
            // A LOOK THAT DIES is a bug, said once, and the fiber stays for the
            // next look; what was read before stands.
            Effect.catchDefect((defect) =>
              Effect.sync(() => {
                ended("died")
                if (warned) return
                warned = true
                warn(`google: Now's ${list.said} list failed to read; it tries again next time: ${String(defect)}`)
              })
            ),
          )
        })
        /** The next refresh looks, whatever `poll` says. */
        const due = Effect.sync(() => { standing().tried = null })
        return { asks: list.asks, refresh, due, again: Effect.andThen(due, changed) }
      }))

    yield* Effect.forkScoped(Effect.forever(Effect.andThen(Queue.take(wakes), Effect.forEach(lanes, (lane) => lane.refresh, { discard: true }))))

    return {
      changed: Effect.andThen(Effect.forEach(lanes, (lane) => lane.again, { discard: true }), wake),
      moved: (next) => {
        const state = stateOf(next)
        if (state === seen) return false
        seen = state
        return true
      },
      ready: (look) =>
        Effect.andThen(Effect.forEach(lanes.filter((lane) => lane.asks === look), (lane) => lane.due, { discard: true }), wake),
    }
  })
