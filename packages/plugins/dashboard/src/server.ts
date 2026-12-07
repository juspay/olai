/**
 * THE NOW PLUGIN'S SERVER HALF — it reads what is waiting off the `Attention`
 * door and publishes it, without bodies, on the `waiting` cell every tab reads.
 *
 * It owns one fiber on its own scope: it reads every source whenever the door
 * pulses (a source arrived, left, or said it changed) and paints the cell.
 * Switching the plugin off closes the scope and the fiber with it; the
 * sources stay registered, because the door is core's.
 */
import type { ImplementSurfaceDeps } from "@kolu/surface/server"
import { inMemoryStore } from "@kolu/surface/server"
import { Attention, Clock, definePlugin, Surfaces } from "@olai/plugin-api/services"
import { Effect, Stream } from "effect"

import { localDay, readSources } from "./reading.ts"
import { faces, name, NOTHING_READ, surface, type Waiting } from "./wire.ts"

export { faces, name, surface } from "./wire.ts"

export default definePlugin({
  name,
  needs: [Attention, Clock, Surfaces],
  apply: Effect.gen(function*() {
    const attention = yield* Attention
    const clock = yield* Clock

    /** THE CELL'S TWO WRITERS, one at a time: the store until a client has
     *  implemented this sibling, then the framework's own write path, which is
     *  the one every open subscription is relayed by (`olai-plugin-mail`'s
     *  server half argues the arrangement). */
    const store = inMemoryStore<Waiting>(NOTHING_READ)
    let ctx: { readonly cells: { readonly waiting: { readonly set: (value: Waiting) => void } } } | undefined
    let last: Waiting = NOTHING_READ
    const paint = (next: Waiting): void => {
      last = next
      if (ctx === undefined) store.set(next)
      else ctx.cells.waiting.set(next)
    }

    yield* (yield* Surfaces).register({
      surface,
      faces,
      deps: {
        cells: { waiting: { store } },
      } satisfies ImplementSurfaceDeps<typeof surface.spec>,
      published: (value) => {
        ctx = value as typeof ctx
        paint(last)
      },
    })

    const read = Effect.gen(function*() {
      const sources = yield* readSources(attention.current(), localDay(clock.now()))
      paint({ read: true, sources })
    })
    yield* Effect.forkScoped(Stream.runForEach(attention.changes, () => read))
  }),
})
