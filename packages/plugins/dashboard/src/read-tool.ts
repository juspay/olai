/**
 * THE `read` VERB — one tool, taking nothing, answering with the reading
 * `./outside.ts` composes.
 *
 * IT ONLY READS WHAT THE SERVER ALREADY HOLDS: no source is read, no update is
 * started, and a pause stays a pause, because the only thing this handler
 * calls is the getter the server hands it. So a bar may call it on its own
 * timer, as often as it likes, and the page behaves as if nobody had.
 *
 * `mutates: false` is what makes it a read everywhere it is published:
 * `dashboard_read` at `/mcp`, `olai surface dashboard read` from a terminal,
 * admitted by that door's own rule.
 */
import { UsageFailure } from "@olai/format"
import { calls, type Tool } from "@olai/ops"
import { Effect, Schema } from "effect"

import type { Outside } from "./outside.ts"

export const READ_TOOL = "read"

export const NOT_SERVING =
  "The Now page is not running in this process; call this verb on a running olai."

/**
 * The verb over a getter of the current reading.
 *
 * WITH NO GETTER it is the DECLARATION ALONE — its name, its empty input and
 * its `mutates` — which is what a caller's own process holds when it projects
 * the verb to call it somewhere else (`@olai/bundle`'s sibling table, whose
 * handler `remoteFrom` replaces with the call over `/mcp`). Called where
 * nothing holds a dashboard, it says so rather than inventing one.
 */
export const readToolFor = (reading?: () => Outside): Tool =>
  calls(
    READ_TOOL,
    "Now",
    "What the Now page holds: what is waiting on you, the dashboard the agent composed over it, and how its updates stand, as one JSON value. Takes nothing. It reads no source and starts no update, so a program may call it on a timer and compare revision.",
    Schema.Struct({}),
    false,
    (_client: unknown, _args: Record<string, never>) =>
      reading === undefined
        ? Effect.fail(new UsageFailure({ reason: NOT_SERVING }))
        : Effect.sync(reading),
  )

/** THIS ROW'S VERBS as a caller's process holds them, for the sibling table
 *  `olai surface` projects (`@olai/bundle`'s `agent-face.ts`). The server
 *  registers its own, over the dashboard it is holding. */
export const tools: ReadonlyArray<Tool> = [readToolFor()]
