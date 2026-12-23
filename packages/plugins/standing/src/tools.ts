/**
 * `standing_report` — the one tool a standing run's agent ends with. It
 * changes something (the run's record), so it is a changing tool, and the
 * read-only chat keeps it because this plugin is the keeper.
 */
import { UsageFailure } from "@olai/format"
import { calls, type Tool } from "@olai/ops"
import { Effect, Schema } from "effect"

import type { Runner } from "./runner.ts"

const Line = (max: number, what: string) =>
  Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(max), Schema.isPattern(/^[^\n]*$/)).annotate({ description: what })

export const Reported = Schema.Struct({
  run: Schema.String.annotate({ description: "The run token, from the `Standing run:` line of the message." }),
  did: Line(200, "What you did, in one sentence on one line (1 to 200 characters). It becomes the title of the run's row."),
  why: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(400)).annotate({
    description: "Why, in one sentence (1 to 400 characters).",
  }),
  report: Schema.optionalKey(Schema.String.check(Schema.isMaxLength(4000)).annotate({
    description: "What the person should read, up to 4000 characters of Markdown. It becomes the run row's note.",
  })),
})

export const reportTool = (runner: Pick<Runner, "report">): Tool =>
  calls(
    "report",
    "Report a standing run",
    "End a standing instruction's run: say what you did and why, and what the person should read. Call it once, with the run token from the message; a second call replaces the first. Refused for a run that is over.",
    Reported,
    true,
    (_client: unknown, args: typeof Reported.Type) => Effect.suspend(() => {
      const refused = runner.report(args.run, {
        did: args.did,
        why: args.why,
        ...(args.report === undefined ? {} : { report: args.report }),
      })
      return refused === null ? Effect.succeed({ recorded: true }) : Effect.fail(new UsageFailure({ reason: refused }))
    }),
  )
