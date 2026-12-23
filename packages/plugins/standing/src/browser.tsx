/**
 * THE STANDING PLUGIN'S BROWSER HALF — an instruction's chip, its menu, and
 * the two properties a row does not draw.
 *
 * The chip sits beside the row's title (`outline.row.aside`), because a
 * property's chip is not told which row it is on and these words are about
 * the row. Its words are the server's (`./wire.ts`), read off this plugin's
 * own `standing` cell in one root owned by this activation. `standing-on` and
 * `standing-ran` are not drawn among the row's properties: the chip already
 * says what they mean.
 */
import type { OpFailure } from "@olai/format"
import { clientOf, definePlugin, Slots, Wired } from "@olai/plugin-api"
import { QUIET_PILL } from "@olai/web/client/pill.ts"
import { randomUuid } from "@olai/web/client/uuid.ts"
import { nextConnection, throughDoor as throughConnection } from "@olai/web/client/again.ts"
import { connection } from "@olai/web/client/wire.ts"
import type {} from "olai-plugin-outlines/slots"
import type { RowAction } from "olai-plugin-outlines/slots"
import { Effect, Result } from "effect"
import { createRoot, runWithOwner, Show } from "solid-js"

import { ON_KIND, RAN_KIND } from "./kinds.ts"
import { TESTID } from "./testids.ts"
import { type Entry, name, NOTHING, surface } from "./wire.ts"

export { name, surface }

export default definePlugin({
  name,
  needs: [Slots, Wired],
  apply: Effect.gen(function*() {
    const wired = yield* Wired
    const slots = yield* Slots
    const client = () => clientOf(surface, wired)
    const owned = yield* Effect.acquireRelease(
      Effect.sync(() => runWithOwner(null, () => createRoot((dispose) => {
        const value = client()?.cells.standing.use().value
        return { dispose, standing: () => value?.() ?? NOTHING }
      }))),
      (held) => Effect.sync(held.dispose),
    )
    /** THE WAITS FOR A NEXT CONNECTION, owned by this activation: switching
     *  the plugin off disposes every one, so a press cut with its connection is
     *  never made again for a plugin that has gone. */
    const waits = yield* Effect.acquireRelease(
      Effect.sync(() => new Set<() => void>()),
      (all) => Effect.sync(() => {
        for (const dispose of all) dispose()
        all.clear()
      }),
    )
    /** One press: minted here once, and carried by every time its call is
     *  made again; the answer is the server's refusal, the door's own sentence
     *  for a failure, or `undefined` for a press that was taken. */
    const pressed = (make: (press: string) => Effect.Effect<{ readonly refused: string | null }, unknown> | undefined): Promise<string | undefined> => {
      const press = randomUuid()
      return throughConnection(connection, (epoch) => nextConnection(connection, epoch, waits), () => make(press))
        .then((outcome: Result.Result<{ readonly refused: string | null }, OpFailure> | undefined) =>
          outcome === undefined ? "Standing instructions are not on this tab's wire."
          : Result.isSuccess(outcome) ? outcome.success.refused ?? undefined
          : outcome.failure.reason)
    }
    const entryOf = (node: string): Entry | undefined => owned.standing().instructions.find((one) => one.id === node)

    yield* slots.register("outline.row.placement", ON_KIND, { inRows: false })
    yield* slots.register("outline.row.placement", RAN_KIND, { inRows: false })
    // EACH FACT READ AS A STRING: the cell is replaced whole on every change,
    // so an entry object is new every time while its words are not.
    yield* slots.register("outline.row.aside", (props) => (
      <Show when={entryOf(props.node)?.said}>
        {(said) => <span class={QUIET_PILL} data-testid={TESTID.standingChip} data-state={entryOf(props.node)?.state}>{said()}</span>}
      </Show>
    ))
    yield* slots.register("outline.row.action", (node): ReadonlyArray<RowAction> => {
      const entry = entryOf(node)
      if (entry === undefined) return []
      const turnOn = (engine: string) => pressed((press) => client()?.procedures.instruction.turnOn({ id: node, engine, press }))
      const actions: Array<RowAction> = []
      if (entry.switched !== "here") {
        const engines = owned.standing().engines
        actions.push(engines.length > 1
          ? { id: "turn-on", label: "Turn on", writes: true, choices: engines.map((engine) => ({ id: `turn-on-${engine.id}`, label: engine.name, writes: true, run: () => turnOn(engine.id) })) }
          : { id: "turn-on", label: "Turn on", writes: true, run: () => turnOn(engines[0]?.id ?? "") })
      }
      if (entry.switched !== "off") {
        actions.push({ id: "pause", label: "Pause", writes: true, run: () => pressed((press) => client()?.procedures.instruction.pause({ id: node, press })) })
      }
      actions.push({ id: "run-now", label: "Run now", writes: true, run: () => pressed((press) => client()?.procedures.instruction.runNow({ id: node, press })) })
      return actions
    })
  }),
})
