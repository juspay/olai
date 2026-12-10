/**
 * THE NOW PLUGIN'S SERVER HALF — what is waiting, read off core's `Attention`
 * door, and the agent that updates it.
 *
 * WHAT IT OWNS, all on this plugin's own scope, so switching it off stops
 * every part: the `now` cell every tab reads; one timer fiber that steps when
 * its sleep runs out (reading every list), when woken by a list's change, a
 * page opening, a changed setting, an agent tied or a run's end (reading the
 * lists that are due), and starts an update when it may; one fiber following the
 * conversation watcher for the end of an update's turn; the work of each pick or
 * Refresh press, forked here so a call a replaced connection cut leaves its
 * press to finish; and the widget tools the updating agent calls. A list's read
 * runs on the fiber that needs it, the timer's or a press's, and the door's
 * gate cuts it when that fiber is interrupted.
 *
 * THE AGENT IS THE CHAT OF THE NOTE `_olai/Now.md`. Which agent is that
 * note's own `chat-agent-session`; which model is chat's. Chat is reached per
 * call through `ConversationsWatch`, and turns are followed through
 * `WatchingWatch`, so with chat off this plugin still stands and its page says
 * no agent is set up.
 *
 * A RUN gets a random token and a snapshot of what is waiting. Each accepted
 * widget call adds one widget to the run's draft; nothing is shown while the
 * turn runs. When the turn ends, a draft with a widget replaces the dashboard
 * whole and is kept in this plugin's local state; an empty one is a failed
 * update, in a sentence.
 */
import type { ImplementSurfaceDeps } from "@kolu/surface/server"
import { inMemoryStore } from "@kolu/surface/server"
import { markdownIn, type Reading, sessionIn } from "@olai/format"
import type { Configuration } from "@olai/plugin-api/configuration"
import {
  Attention,
  Clock,
  ConfigurationWatch,
  ConversationsWatch,
  definePlugin,
  LocalState,
  Ops,
  Surfaces,
  Vault,
  WatchingWatch,
} from "@olai/plugin-api/services"
import { CATALOGUE } from "@olai/widgets"
import { Effect, Queue, Stream } from "effect"

import { NOTE } from "./index.ts"
import { openingOf } from "./lines.ts"
import { Config } from "./settings.ts"
import { makeUpdater, type Updater } from "./updater.ts"
import { outsideOf } from "./outside.ts"
import { readToolFor } from "./read-tool.ts"
import { toolsFor } from "./tools.ts"
import { faces, name, NOTHING_READ, type Now, surface } from "./wire.ts"

export { faces, name, surface } from "./wire.ts"
export { Config } from "./settings.ts"

const NOTE_TEXT = [
  "# Now",
  "",
  "This note is read by the agent that updates your Now page, before every update.",
  "Write here what matters to you: what this week is about, who is urgent, what can always wait.",
  "",
].join("\n")

export default definePlugin({
  name,
  needs: [Attention, Clock, ConfigurationWatch, ConversationsWatch, LocalState, Ops, Surfaces, Vault, WatchingWatch],
  config: Config,
  configUpdates: "live",
  apply: Effect.gen(function*() {
    const attention = yield* Attention
    const clock = yield* Clock
    const configuration = yield* ConfigurationWatch
    const chats = yield* ConversationsWatch
    const local = yield* LocalState
    const gate = (yield* Ops).gate
    const vault = yield* Vault
    const watching = yield* WatchingWatch

    /** THE CELL'S TWO WRITERS, one at a time: the store until the surface is
     *  published, the published cell after. */
    const store = inMemoryStore<Now>(NOTHING_READ)
    let ctx: { readonly cells: { readonly now: { readonly set: (value: Now) => void } } } | undefined
    const paint = (): void => {
      const value = updater.view()
      if (ctx === undefined) store.set(value)
      else ctx.cells.now.set(value)
    }
    /** This activation's scope: a press's work runs on it, so it ends with Now. */
    const scope = yield* Effect.scope
    /** THE TIMER'S WAKES: a source's change, a page opening, a changed
     *  setting, an agent tied and a run's end. */
    const wakes = yield* Queue.sliding<void>(1)
    const wake = Queue.offer(wakes, undefined)
    const updater: Updater = makeUpdater({
      now: clock.now,
      entries: attention.current,
      door: chats.current,
      kept: yield* local.load,
      save: (kept) => Effect.catch(local.save(kept),
        (refusal) => Effect.logWarning(`now: what Now holds could not be saved: ${String(refusal)}`)),
      createNote: Effect.catch(gate.run({ op: "create-doc", file: NOTE, text: NOTE_TEXT }, "web"), () => Effect.void),
      keeps: name,
      catalogue: CATALOGUE,
      changed: () => paint(),
      wake: () => { Queue.offerUnsafe(wakes, undefined) },
      detach: (work) => Effect.asVoid(Effect.forkIn(work, scope)),
    })

    /** THE TIMER: a step, then a sleep the updater sizes (until a beat has
     *  passed since every list was last read, or until `soon` runs out over
     *  lines that arrived or left) or a wake — one fiber, so steps never
     *  overlap. Whatever ended the sleep, the step reads every list once a
     *  beat has passed, and the lists that are due before that. */
    yield* Effect.forkScoped(Effect.forever(Effect.gen(function*() {
      yield* updater.tick
      const ms = updater.nextWake()
      yield* Effect.raceFirst(ms === null ? Effect.never : Effect.sleep(ms), Queue.take(wakes))
    })))
    yield* Effect.forkScoped(Stream.runForEach(attention.changes, () => wake))

    /** THE `every` AND `soon` SETTINGS, followed live. */
    const follow = (value: Configuration | undefined) => {
      if (value === undefined) return Effect.void
      const config = value.rows.get(name)?.config
      const every = updater.setEvery(config?.["every"])
      const soon = updater.setSoon(config?.["soon"])
      return every || soon ? wake : Effect.void
    }
    yield* follow(configuration.current())
    yield* Effect.forkScoped(Stream.runForEach(configuration.changes, follow))

    /** WHICH AGENT: the note's own tie, read off each revision. */
    yield* vault.revision((revision: { readonly value: Reading }) => Effect.suspend(() => {
      const note = markdownIn(revision.value.set).find((one) => one.path === NOTE)
      const value = note?.props["chat-agent-session"]
      return updater.tieTo(typeof value === "string" ? sessionIn(value) : null, note !== undefined)
    }))

    yield* Effect.forkScoped(Stream.runForEach(watching.seen, updater.seen))
    // CHAT GOING, COMING OR REPLACED is told the moment it happens: the first
    // value is the provider standing now, and every one after is a change.
    yield* Effect.forkScoped(Stream.runForEach(Stream.drop(chats.changes, 1), (door) => updater.conversationsChanged(door !== undefined)))

    /** EVERY LIST'S OWN PART, asked of its owner as it stands. */
    const wholes = Effect.suspend(() => Effect.forEach(
      attention.current().flatMap((entry) => entry.whole === undefined ? [] : [{ entry, whole: entry.whole }]),
      ({ entry, whole }) => Effect.map(whole(updater.today()), (view) => ({
        key: entry.key, source: entry.said,
        ...(entry.href === undefined || openingOf(entry.href) === null ? {} : { href: entry.href }),
        view,
      })),
    ))

    yield* (yield* Surfaces).register({
      surface,
      faces,
      tools: [...toolsFor(CATALOGUE, updater), readToolFor(Effect.map(wholes, (parts) => outsideOf(updater.view(), CATALOGUE, updater.today(), updater.asOf(), parts)))],
      deps: {
        cells: { now: { store } },
        procedures: {
          agent: {
            pick: ({ input }) => Effect.map(updater.pick(input.engine, input.press), (refused) => ({ refused })),
            refresh: ({ input }) => Effect.map(updater.refresh(input.press), (refused) => ({ refused })),
          },
          page: {
            opened: ({ input }) => Effect.as(Effect.andThen(updater.opened(input.day), wake), {}),
          },
        },
      } satisfies ImplementSurfaceDeps<typeof surface.spec>,
      published: (value) => {
        ctx = value as typeof ctx
        paint()
      },
    })
  }),
})
