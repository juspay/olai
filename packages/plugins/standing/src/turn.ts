/**
 * THE TURN — how a run's message is said into its chat and how the turn it
 * opens is watched, as one small value the runner drives.
 *
 * The runner hands it a run to start and is told, once, how the turn ended:
 * with the agent's report, without one, or because chat went. It owns the
 * delivery of the token the runner minted, the `delivered` event that makes a
 * turn RUNNING, the report tool's check, and chat coming and going; nothing
 * here knows about rows, cursors or the queue (`./runner.ts`).
 *
 * At most one turn is in hand. Its message is composed when it enters the
 * chat and dropped if the run is no longer wanted by then (`wanted`), and it
 * is keyed by the instruction, so a message that waits replaces the one before
 * it rather than stacking.
 */
import type { AgentItem } from "@olai/format"
import type { ConversationSeen, Deliveries } from "@olai/plugin-api/services"
import { Effect } from "effect"

import { OVER, type Report } from "./message.ts"

export type Door = Pick<Deliveries, "scopes" | "deliver">

/** A run to start, as the turn needs it. */
export interface Asked {
  /** The instruction: its row is the chat's item. */
  readonly id: string
  readonly token: string
  readonly engine: string
  readonly session: string
  /** The words, composed when they enter the chat. */
  readonly message: () => string
  /** Whether the message may still enter: the run is still the one in hand
   *  and its instruction still on here, in its own read-only chat. */
  readonly wanted: () => boolean
}

export type Ended =
  | { readonly kind: "reported"; readonly report: Report }
  | { readonly kind: "unreported" }
  | { readonly kind: "chat-gone" }

export interface TurnDeps {
  /** The plugin whose message and tools these are: this one. */
  readonly keeps: string
  readonly door: () => Door | undefined
  /** Whether a run's chat can be reached now: a delivery door is handed out. */
  readonly chatOn: () => boolean
  readonly changed: () => void
  /** How the turn in hand ended, said once. */
  readonly ended: (ended: Ended) => Effect.Effect<void>
}

export interface Turn {
  readonly state: () => "sent" | "running" | null
  /** Find the row's conversation and say the message: `null` once it is
   *  sent, or why it could not be (the chat has no conversation here). */
  readonly start: (asked: Asked) => Effect.Effect<string | null>
  /** Whether the row's conversation is among the recipients now. */
  readonly reachable: (engine: string, session: string) => boolean
  /** Let go of the turn in hand without an ending: its message, if it has
   *  not entered the chat, answers nothing. */
  readonly drop: () => void
  readonly seen: (event: ConversationSeen) => Effect.Effect<void>
  /** The conversations provider went (`false`) or arrived (`true`). */
  readonly conversationsChanged: (present: boolean) => Effect.Effect<void>
  /** The agent's report, from the chat of `from`: accepted only for the
   *  running turn's token, from that turn's own row. */
  readonly report: (token: string, from: AgentItem | null, report: Report) => string | null
}

interface InHand {
  readonly asked: Asked
  state: "sent" | "running"
  report: Report | null
}

export const makeTurn = (deps: TurnDeps): Turn => {
  let hand: InHand | null = null
  let providerThere = deps.chatOn()

  const end = (mine: InHand, ended: Ended): Effect.Effect<void> => Effect.suspend(() => {
    if (hand !== mine) return Effect.void
    hand = null
    deps.changed()
    return deps.ended(ended)
  })

  const recipient = (engine: string, session: string) =>
    deps.door()?.scopes().find((one) => one.agent === engine && one.session === session)

  return {
    state: () => hand?.state ?? null,
    reachable: (engine, session) => recipient(engine, session) !== undefined,
    start: (asked) => Effect.suspend(() => {
      const door = deps.door()
      const to = recipient(asked.engine, asked.session)
      if (door === undefined || to === undefined) return Effect.succeed<string | null>("no conversation")
      const mine: InHand = { asked, state: "sent", report: null }
      hand = mine
      deps.changed()
      return Effect.as(door.deliver(
        to,
        () => hand === mine && asked.wanted() ? asked.message() : null,
        { coalesce: `run:${asked.id}` },
      ), null)
    }),
    drop: () => {
      if (hand === null) return
      hand = null
      deps.changed()
    },
    seen: (event) => Effect.suspend(() => {
      const mine = hand
      if (mine === null) return Effect.void
      const { asked } = mine
      if (event.kind === "delivered") {
        if (
          mine.state === "sent" && event.from === deps.keeps && event.agent === asked.engine && event.session === asked.session
          && event.body.split("\n").some((line) => line.trim() === `Standing run: ${asked.token}`)
        ) {
          mine.state = "running"
          deps.changed()
        }
        return Effect.void
      }
      if (event.kind !== "turn" || event.status !== "done") return Effect.void
      if (mine.state !== "running" || event.agent !== asked.engine || event.session !== asked.session) return Effect.void
      return end(mine, mine.report === null ? { kind: "unreported" } : { kind: "reported", report: mine.report })
    }),
    conversationsChanged: (present) => Effect.suspend(() => {
      // GONE OR REPLACED: nothing the old provider promised survives it. A
      // provider arriving after an absence ends nothing.
      const lost = !present || providerThere
      providerThere = present
      const mine = hand
      return lost && mine !== null ? end(mine, { kind: "chat-gone" }) : Effect.void
    }),
    report: (token, from, report) => {
      const mine = hand
      if (mine === null || mine.state !== "running" || mine.asked.token !== token) return OVER
      if (from === null || from.kind !== "node" || from.id !== mine.asked.id) return OVER
      mine.report = report
      return null
    },
  }
}
