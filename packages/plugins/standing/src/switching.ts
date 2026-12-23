/**
 * TURN ON AND PAUSE — a person's two presses on an instruction's row, as one
 * value a test can hold.
 *
 * It owns no fiber and reads no service: the server half hands it the
 * conversation door (per call, `undefined` while chat is off), the latest
 * reading of the instruction, a writer and a clock.
 *
 * TURN ON refuses in words, and writes nothing, when chat is off, when the
 * rule is not one olai knows, or when the row already has a chat that is not
 * this plugin's own read-only one. A row with no chat is given one first —
 * `open`, read-only, keeping this plugin's tools — and a refusal there is the
 * press's answer, with nothing written. Only then are `standing-on` (this
 * computer) and `standing-ran` (now) written, so a time that passed while it
 * was off does not run.
 *
 * PAUSE removes `standing-on`.
 */
import { stampOf, type WriteRequest } from "@olai/format"
import type { Conversations } from "@olai/plugin-api/services"
import { Effect } from "effect"

import { type Instruction, ownChat } from "./instructions.ts"
import { ON_KEY, RAN_KEY } from "./kinds.ts"
import { armingOf, REFUSED, rulesFor } from "./message.ts"

export type Door = Pick<Conversations, "engines" | "open">

export interface SwitchDeps {
  readonly machine: string
  readonly now: () => number
  /** The plugin whose read-only chat this is: this one. */
  readonly keeps: string
  readonly door: () => Door | undefined
  /** The instruction as the latest revision has it, or `undefined`. */
  readonly instruction: (id: string) => Instruction | undefined
  /** A write as a person's press: its refusal in words, or `null`. */
  readonly write: (request: WriteRequest) => Effect.Effect<string | null>
}

/** A refusal's own sentence, whichever shape the provider gave it. */
const reasonOf = (failure: unknown): string =>
  typeof failure === "object" && failure !== null && "reason" in failure && typeof failure.reason === "string"
    ? failure.reason
    : String(failure)

export interface Switches {
  readonly turnOn: (id: string, engine: string) => Effect.Effect<string | null>
  readonly pause: (id: string) => Effect.Effect<string | null>
}

export const makeSwitches = (deps: SwitchDeps): Switches => ({
  turnOn: (id, engine) => Effect.gen(function*() {
    const door = deps.door()
    if (door === undefined) return REFUSED.chatOff
    const found = deps.instruction(id)
    if (found === undefined) return REFUSED.notInstruction
    if (found.rule === undefined) return REFUSED.invalid(found.title)
    if (found.chat !== null && !ownChat(found, deps.keeps)) return REFUSED.foreignChat(found.title)
    if (found.chat === null || found.chat.session === null) {
      const answer = yield* Effect.result(door.open({
        about: { kind: "node", id },
        engine: engine === "" ? door.engines()[0]?.id ?? "" : engine,
        say: armingOf(found.title, found.rule, deps.machine),
        teach: rulesFor(id),
        readOnly: { keeps: deps.keeps },
      }))
      const refusal = answer._tag === "Success" ? answer.success.refusal : reasonOf(answer.failure)
      if (refusal !== null) return refusal
    }
    return yield* deps.write({
      op: "update",
      id,
      props: { [ON_KEY]: deps.machine, [RAN_KEY]: stampOf(new Date(deps.now())) },
    })
  }),
  pause: (id) => Effect.suspend(() => {
    if (deps.instruction(id) === undefined) return Effect.succeed(REFUSED.notInstruction)
    return deps.write({ op: "update", id, props: { [ON_KEY]: null } })
  }),
})
