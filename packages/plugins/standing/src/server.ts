/**
 * THE STANDING PLUGIN'S SERVER HALF — the four words it teaches the vault
 * (`./kinds.ts`), the instructions read off every revision, the cell every
 * tab draws their chips from, a person's three presses, and the runs.
 *
 * WHAT IT OWNS, all on this activation's scope, so switching it off stops
 * every part: the kinds, the revision listener, the `standing` cell, the
 * `standing_report` tool, one timer fiber that steps and then sleeps until the
 * next due instant (never more than a minute, and less when woken by a
 * revision, a run's end, a press or chat changing), one fiber following the
 * conversation watcher for a run's message and its turn's end, one following
 * chat coming and going, and the work of each press, forked here so a call a
 * replaced connection cut leaves its press to finish.
 *
 * CHAT IS REACHED PER CALL through its brokers (`ConversationsWatch`,
 * `DeliveriesWatch`, `WatchingWatch`), so with chat off this plugin still
 * stands: its chips say chat is off, Turn on is refused in words, no cursor
 * moves, and the missed time runs once chat is back.
 */
import type { ImplementSurfaceDeps } from "@kolu/surface/server"
import { inMemoryStore } from "@kolu/surface/server"
import type { Reading } from "@olai/format"
import { pressMemory } from "@olai/plugin-api/presses"
import {
  Clock,
  ConversationsWatch,
  definePlugin,
  DeliveriesWatch,
  Kinds,
  Machine,
  Ops,
  Surfaces,
  Vault,
  WatchingWatch,
} from "@olai/plugin-api/services"
import { Effect, Queue, Stream } from "effect"

import { instructionsIn } from "./instructions.ts"
import { kinds } from "./kinds.ts"
import { CHARTER } from "./message.ts"
import { makeRunner } from "./runner.ts"
import { makeSwitches } from "./switching.ts"
import { reportTool } from "./tools.ts"
import { entryOf } from "./view.ts"
import { faces, name, NOTHING, type Standing, surface } from "./wire.ts"

export { faces, name, surface } from "./wire.ts"
/** The built half of the vocabulary, read off every row whether or not it runs
 *  (`@olai/bundle`'s `declaredKinds`). */
export { kinds } from "./kinds.ts"

/** How many presses the plugin remembers the answers of. */
const PRESSES_KEPT = 16

export default definePlugin({
  name,
  needs: [Clock, ConversationsWatch, DeliveriesWatch, Kinds, Machine, Ops, Surfaces, Vault, WatchingWatch],
  apply: Effect.gen(function*() {
    const clock = yield* Clock
    const chats = yield* ConversationsWatch
    const deliveries = yield* DeliveriesWatch
    const machine = (yield* Machine).name
    const gate = (yield* Ops).gate
    const vault = yield* Vault
    const watching = yield* WatchingWatch
    const vocabulary = yield* Kinds
    for (const kind of kinds) yield* vocabulary.register(kind)

    const now = () => Date.parse(clock.now())
    /** This activation's scope: a press's work runs on it, so it ends with
     *  the plugin. */
    const scope = yield* Effect.scope

    /** THE CELL'S TWO WRITERS, one at a time: the store until the surface is
     *  published, the published cell after. */
    const store = inMemoryStore<Standing>(NOTHING)
    let ctx: { readonly cells: { readonly standing: { readonly set: (value: Standing) => void } } } | undefined
    const view = (): Standing => {
      const door = chats.current()
      const at = { machine, now: now(), since: runner.since, chatOn: door !== undefined, run: runner.runOf }
      return { engines: [...(door?.engines() ?? [])], instructions: runner.instructions().map((one) => entryOf(one, at)) }
    }
    const paint = (): void => {
      const value = view()
      if (ctx === undefined) store.set(value)
      else ctx.cells.standing.set(value)
    }

    /** THE TIMER'S WAKES: a revision, a run's end, a press and chat changing. */
    const wakes = yield* Queue.sliding<void>(1)
    const wake = () => { Queue.offerUnsafe(wakes, undefined) }

    const runner = makeRunner({
      machine,
      keeps: name,
      now,
      chatOn: () => chats.current() !== undefined,
      door: deliveries.current,
      write: (request) => Effect.catch(
        Effect.as(gate.run(request, "standing"), true),
        (failure) => Effect.as(Effect.logWarning(`standing: a run's write was refused: ${failure.reason}`), false),
      ),
      changed: paint,
      wake,
    })
    const switches = makeSwitches({
      machine,
      now,
      keeps: name,
      door: chats.current,
      instruction: (id) => runner.instructions().find((one) => one.id === id),
      write: (request) => Effect.match(gate.run(request, "web"), {
        onFailure: (failure) => failure.reason,
        onSuccess: () => null,
      }),
    })
    const pressed = pressMemory<string | null>(PRESSES_KEPT, (work) => Effect.asVoid(Effect.forkIn(work, scope)))

    yield* vault.revision((revision: { readonly value: Reading }) => Effect.sync(() => {
      runner.revised(instructionsIn(revision.value))
      wake()
    }))

    /** THE TIMER: a step, then a sleep until the next due instant or a wake —
     *  one fiber, so steps never overlap. A minute is the ceiling: one long
     *  sleep fires late after the computer was suspended, and each step reads
     *  the wall clock. */
    yield* Effect.forkScoped(Effect.forever(Effect.gen(function*() {
      yield* runner.tick
      yield* Effect.raceFirst(Effect.sleep(runner.nextWake()), Queue.take(wakes))
    })))
    yield* Effect.forkScoped(Stream.runForEach(watching.seen, runner.seen))
    // CHAT GOING, COMING OR REPLACED is told the moment it happens: the first
    // value is the provider standing now, and every one after is a change.
    yield* Effect.forkScoped(Stream.runForEach(Stream.drop(chats.changes, 1), (door) => runner.conversationsChanged(door !== undefined)))

    yield* (yield* Surfaces).register({
      surface,
      faces,
      charter: CHARTER,
      tools: [reportTool(runner)],
      deps: {
        cells: { standing: { store } },
        procedures: {
          instruction: {
            turnOn: ({ input }) => Effect.map(pressed(input.press, switches.turnOn(input.id, input.engine)), (refused) => ({ refused })),
            pause: ({ input }) => Effect.map(pressed(input.press, switches.pause(input.id)), (refused) => ({ refused })),
            runNow: ({ input }) => Effect.map(pressed(input.press, Effect.sync(() => runner.runNow(input.id))), (refused) => ({ refused })),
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
