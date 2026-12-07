/**
 * THE TOOLS AN AGENT GETS — every switched-on service's tool specs, behind one
 * gate.
 *
 * The gate belongs to the activation: it shuts and cuts every running call
 * before any other resource of the plugin closes, so a call caught by the
 * plugin stopping is interrupted (its request aborted, no file half written)
 * and answers that Google is no longer running. A refusal is a sentence
 * (`UsageFailure`), never a defect. A reply is Google's result as it came,
 * plus the word its story line reads: `google: "calendar_events"`.
 */

import { gate } from "@olai/effect-cordis"
import { UsageFailure } from "@olai/format"
import { calls, type Tool } from "@olai/ops"
import { Effect, Exit, Fiber, Result } from "effect"

import type { Saved } from "./saved.ts"
import { type Google, Refused } from "./questions.ts"
import type { Service } from "./service.ts"
import { name } from "./wire.ts"

/** The sentence a call cut by the plugin stopping answers with. */
export const STOPPED = "Google is no longer running in olai: the plugin was switched off or replaced while this call ran."

export const makeTools = (google: Google, saved: Saved, services: ReadonlyArray<Service>) =>
  Effect.gen(function*() {
    const owned = yield* gate(name, "tools")
    const store = new Map<string, unknown>()
    const held = <T>(key: string, make: () => T): T => {
      if (!store.has(key)) store.set(key, make())
      return store.get(key) as T
    }
    const tools: ReadonlyArray<Tool> = services.flatMap((service) =>
      service.tools.map((spec) =>
        calls(spec.name, spec.title, spec.description, spec.schema, spec.mutates, (_client: unknown, args) =>
          Effect.gen(function*() {
            // CUT: a call the gate interrupted ends in an interruption, which
            // is the plugin stopping and is said that way.
            const result = yield* owned.through(
              Effect.result(spec.call(args as never, { google, saved, service, held })),
              (fiber) => fiber === undefined
                ? Effect.succeed(Result.fail(new Refused(STOPPED)))
                : Effect.map(Fiber.await(fiber), (exit) => Exit.isSuccess(exit) ? exit.value : Result.fail(new Refused(STOPPED))),
            )
            if (result._tag === "Failure") return yield* Effect.fail(new UsageFailure({ reason: result.failure.reason }))
            return { ...result.success, google: spec.name }
          }))
      )
    )
    return tools
  })
