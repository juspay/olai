/**
 * THE STANDING PLUGIN'S SERVER HALF — the four words it teaches the vault
 * (`./kinds.ts`), the instructions read off every revision, the cell every
 * tab draws their chips from, and the two presses on a row.
 *
 * WHAT IT OWNS, all on this activation's scope, so switching it off stops
 * every part: the kinds, the revision listener, the `standing` cell, one fiber
 * following chat coming and going, and the work of each press, forked here so
 * a call a replaced connection cut leaves its press to finish.
 *
 * CHAT IS REACHED PER CALL through `ConversationsWatch`, so with chat off this
 * plugin still stands: its chips say chat is off and Turn on is refused in
 * words.
 */
import type { ImplementSurfaceDeps } from "@kolu/surface/server"
import { inMemoryStore } from "@kolu/surface/server"
import type { Reading } from "@olai/format"
import { pressMemory } from "@olai/plugin-api/presses"
import {
  Clock,
  ConversationsWatch,
  definePlugin,
  Kinds,
  Machine,
  Ops,
  Surfaces,
  Vault,
} from "@olai/plugin-api/services"
import { Effect, Stream } from "effect"

import { type Instruction, instructionsIn } from "./instructions.ts"
import { kinds } from "./kinds.ts"
import { CHARTER } from "./message.ts"
import { makeSwitches } from "./switching.ts"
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
  needs: [Clock, ConversationsWatch, Kinds, Machine, Ops, Surfaces, Vault],
  apply: Effect.gen(function*() {
    const clock = yield* Clock
    const chats = yield* ConversationsWatch
    const machine = (yield* Machine).name
    const gate = (yield* Ops).gate
    const vault = yield* Vault
    const vocabulary = yield* Kinds
    for (const kind of kinds) yield* vocabulary.register(kind)

    const now = () => Date.parse(clock.now())
    /** This activation's scope: a press's work runs on it, so it ends with
     *  the plugin. */
    const scope = yield* Effect.scope

    /** THE INSTRUCTIONS AS THE LATEST REVISION HAS THEM. */
    let instructions: ReadonlyArray<Instruction> = []
    /** When this activation first saw each instruction: "from now" for a
     *  cursor that is absent or unreadable. */
    const firstSeen = new Map<string, number>()
    const since = (id: string): number => {
      const seen = firstSeen.get(id)
      if (seen !== undefined) return seen
      const at = now()
      firstSeen.set(id, at)
      return at
    }

    /** THE CELL'S TWO WRITERS, one at a time: the store until the surface is
     *  published, the published cell after. */
    const store = inMemoryStore<Standing>(NOTHING)
    let ctx: { readonly cells: { readonly standing: { readonly set: (value: Standing) => void } } } | undefined
    const view = (): Standing => {
      const door = chats.current()
      const at = { machine, now: now(), since, chatOn: door !== undefined, run: () => null }
      return { engines: [...(door?.engines() ?? [])], instructions: instructions.map((one) => entryOf(one, at)) }
    }
    const paint = (): void => {
      const value = view()
      if (ctx === undefined) store.set(value)
      else ctx.cells.standing.set(value)
    }

    const switches = makeSwitches({
      machine,
      now,
      keeps: name,
      door: chats.current,
      instruction: (id) => instructions.find((one) => one.id === id),
      write: (request) => Effect.match(gate.run(request, "web"), {
        onFailure: (failure) => failure.reason,
        onSuccess: () => null,
      }),
    })
    const pressed = pressMemory<string | null>(PRESSES_KEPT, (work) => Effect.asVoid(Effect.forkIn(work, scope)))

    yield* vault.revision((revision: { readonly value: Reading }) => Effect.sync(() => {
      instructions = instructionsIn(revision.value)
      paint()
    }))
    // CHAT GOING, COMING OR REPLACED: the chips and the engines are drawn again.
    yield* Effect.forkScoped(Stream.runForEach(chats.changes, () => Effect.sync(paint)))

    yield* (yield* Surfaces).register({
      surface,
      faces,
      charter: CHARTER,
      deps: {
        cells: { standing: { store } },
        procedures: {
          instruction: {
            turnOn: ({ input }) => Effect.map(pressed(input.press, switches.turnOn(input.id, input.engine)), (refused) => ({ refused })),
            pause: ({ input }) => Effect.map(pressed(input.press, switches.pause(input.id)), (refused) => ({ refused })),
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
