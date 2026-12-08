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
 * A CALL GOOGLE ASKS ABOUT IS NO FAILURE: nothing failed, the call waits on the
 * person. It is answered `{ google: "asked", question, tool, said }`, where
 * `said` tells the agent to stop and what comes next, and chat draws the
 * question itself under the call (`./browser/story.tsx`). This is the one
 * place the typed failure inside the plugin becomes that reply. A reply is what Google answered, read once
 * (`contentOf`), plus the word its story line reads: `google: "calendar_events"`.
 */

import { gate } from "@olai/effect-cordis"
import { UsageFailure } from "@olai/format"
import { calls, type Tool } from "@olai/ops"
import { Effect, Exit, Fiber, Result } from "effect"

import { type Held, makeHeld } from "./connection.ts"
import type { Saved } from "./saved.ts"
import { type Google, Refused } from "./questions.ts"
import type { Service } from "./service.ts"
import { name } from "./wire.ts"

/** The word a reply carries when Google asked the person before the call ran. */
export const ASKED = "asked"

/** The sentence a call cut by the plugin stopping answers with. */
export const STOPPED = "Google is no longer running in olai: the plugin was switched off or replaced while this call ran."

export const makeTools = (google: Google, saved: Saved, services: ReadonlyArray<Service>, keep: Held = makeHeld()) =>
  Effect.gen(function*() {
    const owned = yield* gate(name, "tools")
    const held = keep.get
    const tools: ReadonlyArray<Tool> = services.flatMap((service) =>
      service.tools.map((spec) =>
        calls(spec.name, spec.title, spec.description, spec.schema, spec.mutates, (_client: unknown, args, caller) =>
          Effect.gen(function*() {
            const tool = `${name}_${spec.name}`
            // CUT: a call the gate interrupted ends in an interruption, which
            // is the plugin stopping and is said that way.
            const result = yield* owned.through(
              Effect.result(spec.call(args as never, { tool, caller, google, saved, service, held })),
              (fiber) => fiber === undefined
                ? Effect.succeed(Result.fail(new Refused(STOPPED)))
                : Effect.map(Fiber.await(fiber), (exit) => Exit.isSuccess(exit) ? exit.value : Result.fail(new Refused(STOPPED))),
            )
            if (result._tag === "Failure") {
              const { question, reason } = result.failure
              if (question !== undefined) return { google: ASKED, question, tool, said: reason }
              return yield* Effect.fail(new UsageFailure({ reason }))
            }
            return { ...result.success, google: spec.name }
          }))
      )
    )
    return tools
  })
