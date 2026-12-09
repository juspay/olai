/**
 * GOOGLE'S LISTS ON THE NOW PAGE — Mail and Calendar, handed to core's
 * `Attention` door, each read by looking at Google.
 *
 * A LIST'S `read` IS A LOOK: it asks Google for `day` when it is called and
 * answers what Google said then. It runs on the reader's own fiber, which the
 * door's gate runs as a root fiber this activation cuts and joins before its
 * resources close, and which is interrupted when the reader is: either cuts
 * the request the look waits on. One look at a time per list, so two reads
 * at once go one after the other. With no account, a read is no line and no
 * call.
 *
 * WHAT IS KEPT is each list's last good reading for the connection (its
 * lines, its day and the `Clock` time), in the activation's `Held`
 * (`./connection.ts`). It is kept for one thing: when Google refuses a look,
 * or the look dies, the list answers one `notice` line ({@link unreadLine})
 * saying what happened and from when what is listed is, then those lines,
 * when they are for the same day. A look that dies is warned of once until
 * a look ends without dying.
 *
 * A LOOK THAT ENDS AFTER THE CONNECTION CHANGED hands that connection's lines
 * to nobody: it answers nothing. {@link NowLists.changed} says every list
 * changed, as it does when the account comes, goes, breaks or heals.
 *
 * EVERY LOOK LEAVES ONE LINE AT INFO when it ends ({@link Trace}): how it
 * ended, how long it took, its calls by Google's tool name, its counts and the
 * answer's key names. No line holds a word Google gave.
 */

import { stampOf } from "@olai/format"
import type { Attention, AttentionItem, AttentionReading, Clock } from "@olai/plugin-api/services"
import { Effect, Semaphore, type Scope } from "effect"

import type { Held } from "./connection.ts"
import { type Mend, mendOf, type Refused } from "./calls.ts"
import type { Account } from "./wire.ts"

/** One list Google hands Now. */
export interface NowList {
  /** The list's name, its key on Now being `google.<list>`. */
  readonly list: string
  /** The heading, which is also the service's word a refusal names it with
   *  (`Mail`). */
  readonly said: string
  readonly order: number
  /** Where the whole list is. */
  readonly href: string
  /** This plugin's read tools that go with the list, by their names. */
  readonly tools: ReadonlyArray<string>
  /** ...AND WHAT A PERSON'S OWN TURN MAY ALSO CALL, by their names — the
   *  tools that file this list's items. An update changes no note and no mail; a person who
   *  asked does (`@olai/plugin-api`'s `AttentionSource.acts`). */
  readonly acts?: ReadonlyArray<string>
  /** ONE LOOK AT GOOGLE for `day`: a reading, or Google's refusal. It says
   *  what it did on `trace`. */
  readonly look: (day: string, trace: Trace) => Effect.Effect<AttentionReading, Refused>
}

/** WHAT ONE LOOK DID, in names and counts only, for the line it leaves in
 *  the log when it ends. Never a subject, sender, address, id, text, snippet,
 *  Google's own sentence: Google's tool names, the answer's key names,
 *  Google's names for why it left mail out, and counts. */
export interface Trace {
  /** One call to Google under Google's tool name `tool`: counted and timed,
   *  and a refusal is counted by kind. */
  readonly call: <A>(tool: string, work: Effect.Effect<A, Refused>) => Effect.Effect<A, Refused>
  /** Adds `by` to the count `name`: `pages`, `threads`, `lines`. */
  readonly count: (name: string, by?: number) => void
  /** Adds `by` to `name` within `group`: `dropped` by the part a thread or
   *  event lacks, `omitted` by Google's reason, `refused` by tool and kind. */
  readonly tally: (group: string, name: string, by?: number) => void
  /** The key names of Google's answer. */
  readonly keys: (names: ReadonlyArray<string>) => void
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
  const trace: Trace = {
    call: (tool, work) =>
      Effect.suspend(() => {
        const from = performance.now()
        return work.pipe(
          Effect.tapError((refusal) =>
            Effect.sync(() => {
              tally("refused", `${tool} ${kindSaid(refusal)}`)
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

/** A refusal by its kind and, where there is one, its HTTP status. */
const kindSaid = (refusal: Refused): string => `${refusal.kind}${refusal.status === undefined ? "" : ` ${refusal.status}`}`

export interface NowLists {
  /** What the lists read may have moved with no look of theirs: the
   *  connection changed, or the account came, went, broke or healed. Says
   *  every list changed. */
  readonly changed: Effect.Effect<void>
  /** ONE LIST CHANGED, by its name, which is its service's word (`mail`): an
   *  agent's call through olai changed something there. It looks at nothing
   *  itself; whoever reads the list next looks. A name no list has says
   *  nothing. */
  readonly changedList: (list: string) => Effect.Effect<void>
  /** Whether the account `next` came, went, broke or healed since the last
   *  one seen, which is when {@link changed} is due; takes note of it. */
  readonly moved: (next: Account) => boolean
}

/** The account as the lists care about it: whether there is one, and
 *  whether olai is waiting out a failure. */
const stateOf = (account: Account): string => `${account.status}:${account.retrying}`

/** One list's last good reading for one connection: its lines, the day they
 *  are about, and the clock time the look answered. */
interface Last {
  readonly items: ReadonlyArray<AttentionItem>
  readonly day: string
  readonly at: string
}

const NOTHING: AttentionReading = { items: [] }

/** WHAT A LIST THAT COULD NOT BE READ SAYS, to the person and so to the agent
 *  that updates the page: what happened, and what to do about it. */
export const UNREAD: Readonly<Record<Mend, (what: string) => string>> = {
  reconnect: (what) => `olai could not read your ${what}: press Reconnect on the Google line in the Plugins panel.`,
  wait: (what) => `olai could not read your ${what} just now, and tries again by itself.`,
}

/** A list that could not be read: one `notice` line in {@link UNREAD}'s
 *  words, and, when lines read earlier stand under it, the clock time (this
 *  machine's, `HH:MM`) they are from. */
export const unreadLine = (said: string, mend: Mend, from?: string): AttentionItem => ({
  id: "unread",
  label: `${UNREAD[mend](said.toLowerCase())}${from === undefined ? "" : ` What is listed is from ${stampOf(new Date(from)).slice(11, 16)}.`}`,
  tone: "notice",
})

export const nowLists = (deps: {
  readonly attention: Pick<Attention, "register">
  readonly clock: Clock
  readonly held: Held
  /** The account as the line reads it: absent is no lines and no call. */
  readonly account: () => Account
  readonly warn: (line: string) => void
  /** Says one line in the service's log, at INFO: each look, once it ends. */
  readonly info: (line: string) => void
  readonly lists: ReadonlyArray<NowList>
}): Effect.Effect<NowLists, never, Scope.Scope> =>
  Effect.gen(function*() {
    const { attention, clock, held, account, warn, info } = deps
    const present = (): boolean => account().status !== "absent"
    let seen = stateOf(account())

    const changes = yield* Effect.forEach(deps.lists, (list) =>
      Effect.gen(function*() {
        /** ONE LOOK AT A TIME for this list. */
        const one = yield* Semaphore.make(1)
        /** Whether a look died and was warned of, until one ends without dying. */
        let warned = false
        /** This connection's slot: a new connection is a new one. */
        const slot = (): { last: Last | null } => held.get(`now.${list.list}`, () => ({ last: null }))
        /** What a look that could not read answers: the notice, then the lines
         *  read earlier for the same day, with when they were read (`from`). */
        const unread = (mend: Mend, day: string, last: Last | null): AttentionReading =>
          last === null || last.day !== day
            ? { items: [unreadLine(list.said, mend)] }
            : { items: [unreadLine(list.said, mend, last.at), ...last.items], from: last.at }
        const look = (day: string): Effect.Effect<AttentionReading> => Effect.suspend(() => {
          const mine = slot()
          const { trace, ended } = traceOf(list.said, info)
          /** What this look answers, for the connection it started on only. */
          const answer = (reading: AttentionReading): AttentionReading => slot() === mine ? reading : NOTHING
          // The look is called inside the guarded effect: one that throws as it
          // is called is the same bug as one that dies while it runs.
          return Effect.result(Effect.suspend(() => list.look(day, trace))).pipe(
            Effect.map((result) => {
              warned = false
              if (result._tag === "Failure") {
                ended(`refused ${kindSaid(result.failure)}`)
                return answer(unread(mendOf(result.failure, account(), list.said), day, mine.last))
              }
              ended("read")
              mine.last = { items: result.success.items, day, at: clock.now() }
              return answer(result.success)
            }),
            // A LOOK THAT DIES is a bug, said once until a look ends without
            // dying; the list answers as a look Google could not do.
            Effect.catchDefect((defect) =>
              Effect.sync(() => {
                ended("died")
                if (!warned) warn(`google: Now's ${list.said} list failed to read; it looks again next time: ${String(defect)}`)
                warned = true
                return answer(unread("wait", day, mine.last))
              })
            ),
            // A LOOK CUT, by the activation stopping or its reader being
            // interrupted, leaves its line too.
            Effect.onInterrupt(() => Effect.sync(() => ended("cut"))),
          )
        })
        const { changed } = yield* attention.register({
          list: list.list,
          said: list.said,
          order: list.order,
          href: list.href,
          tools: list.tools,
          ...(list.acts === undefined ? {} : { acts: list.acts }),
          read: (day) => Effect.suspend(() => present() ? one.withPermits(1)(look(day)) : Effect.succeed(NOTHING)),
        })
        return [list.list, changed] as const
      }))

    return {
      changed: Effect.forEach(changes, ([, changed]) => changed, { discard: true }),
      changedList: (list) => changes.find(([name]) => name === list)?.[1] ?? Effect.void,
      moved: (next) => {
        const state = stateOf(next)
        if (state === seen) return false
        seen = state
        return true
      },
    }
  })
