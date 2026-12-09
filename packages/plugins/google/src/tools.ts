/**
 * THE TOOLS AN AGENT GETS — every switched-on service's tool specs, behind one
 * gate.
 *
 * The gate belongs to the activation: it shuts and cuts every running call
 * before any other resource of the plugin closes, so a call caught by the
 * plugin stopping is interrupted (its request aborted, no file half written)
 * and answers that Google is no longer running. A refusal is a sentence
 * (`UsageFailure`), never a defect.
 *
 * A reply is what Google answered, read once (`contentOf`), plus the word its
 * story line reads: `google: "calendar_events"`.
 *
 * A CALL THAT CHANGES SOMETHING TELLS ITS SERVICE'S LIST: once it ends, with
 * an answer or a refusal, `changed` is said with the service's word, after the
 * call's own work, so Now looks at that list again. A call the plugin stopping
 * cut says nothing. Which calls change something is each spec's own `mutates`.
 */

import { gate } from "@olai/effect-cordis"
import { UsageFailure } from "@olai/format"
import { calls, type Tool } from "@olai/ops"
import { Effect, Exit, Fiber, Result } from "effect"

import { type Held, makeHeld } from "./connection.ts"
import type { Saved } from "./saved.ts"
import { type Google, Refused } from "./calls.ts"
import type { Service } from "./service.ts"
import { name } from "./wire.ts"

/** The sentence a call cut by the plugin stopping answers with. */
export const STOPPED = "Google is no longer running in olai: the plugin was switched off or replaced while this call ran."

export const makeTools = (
  google: Google,
  saved: Saved,
  services: ReadonlyArray<Service>,
  keep: Held = makeHeld(),
  changed: (word: string) => Effect.Effect<void> = () => Effect.void,
) =>
  Effect.gen(function*() {
    const owned = yield* gate(name, "tools")
    const held = keep.get
    const tools: ReadonlyArray<Tool> = services.flatMap((service) =>
      service.tools.map((spec) =>
        calls(spec.name, spec.title, spec.description, spec.schema, spec.mutates, (_client: unknown, args) =>
          Effect.gen(function*() {
            // CUT: a call the gate interrupted, or that never got in, ends in
            // no result, which is the plugin stopping and is said that way.
            const result = yield* owned.through(
              Effect.result(spec.call(args as never, { google, saved, service, held })),
              (fiber) => fiber === undefined
                ? Effect.succeed(undefined)
                : Effect.map(Fiber.await(fiber), (exit) => Exit.isSuccess(exit) ? exit.value : undefined),
            )
            if (result === undefined) return yield* Effect.fail(new UsageFailure({ reason: STOPPED }))
            if (spec.mutates) yield* changed(service.word)
            if (result._tag === "Failure") return yield* Effect.fail(new UsageFailure({ reason: result.failure.reason }))
            return { ...result.success, google: spec.name }
          }))
      )
    )
    return tools
  })
