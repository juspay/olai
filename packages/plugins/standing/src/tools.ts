/**
 * STANDING'S TWO TOOLS.
 *
 * `standing_list` reads: every instruction, as its chip says it. Its
 * description is where any agent learns what a standing instruction is and
 * how to write one, at the point of use rather than in every chat's opening
 * text. It changes nothing, so it widens nothing and a run's read-only chat
 * may call it too.
 *
 * `standing_report` is the one tool a standing run's agent ends with. It
 * changes something (the run's record), so it is a changing tool, and the
 * read-only chat keeps it because this plugin is the keeper.
 */
import { UsageFailure } from "@olai/format"
import { type CalledFrom, calls, type Tool } from "@olai/ops"
import { Effect, Schema } from "effect"

import type { Instruction } from "./instructions.ts"
import { ON_KEY, RAN_KEY, type RunState, RUN_KEY, WHEN_KEY } from "./kinds.ts"
import type { Turn } from "./turn.ts"
import { printWhen, WHEN_GRAMMAR } from "./when.ts"

/** One instruction, as `standing_list` answers it. */
export interface Listed {
  readonly id: string
  readonly title: string
  /** The rule, in the grammar's own spelling. */
  readonly rule: string
  /** What its chip says. */
  readonly chip: string
  /** How its newest run stands, or `null` before the first. */
  readonly lastRun: RunState | null
}

export const listedOf = (instruction: Instruction, chip: string): Listed => ({
  id: instruction.id,
  title: instruction.title,
  rule: printWhen(instruction.rule),
  chip,
  lastRun: instruction.runs[0]?.state ?? null,
})

export const listTool = (list: () => ReadonlyArray<Listed>): Tool =>
  calls(
    "list",
    "List standing instructions",
    "List the standing instructions here: each one's id, title, rule, what its chip says and how its newest run stands.\n\n"
      + "A STANDING INSTRUCTION is a row of its own, without a chat, that olai runs at a time: its title and note say what to do, and its "
      + `\`${WHEN_KEY}\` property says when, as one of ${WHEN_GRAMMAR}; the time, weekday and day are yours to choose. `
      + `To make one, write the row and set \`${WHEN_KEY}\`. `
      + "It stays off until the person presses Turn on in the row's menu, which no agent can do: "
      + `\`${ON_KEY}\`, \`${RAN_KEY}\` and \`${RUN_KEY}\` are not yours to write. Tell the person to press it. `
      + "Each run happens in the row's own chat, which can read and change nothing.",
    Schema.Struct({}),
    false,
    () => Effect.sync(() => ({ instructions: list() })),
  )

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

/** Accepted only from the run's own chat: a token read by anything else that
 *  watches conversations is refused in the same words as a run that is over. */
export const reportTool = (turn: Pick<Turn, "report">): Tool =>
  calls(
    "report",
    "Report a standing run",
    "End a standing instruction's run: say what you did and why, and what the person should read. Call it once, with the run token from the message; a second call replaces the first. Refused for a run that is over, and from any chat but the run's own.",
    Reported,
    true,
    (_client: unknown, args: typeof Reported.Type, caller: CalledFrom | null) => Effect.suspend(() => {
      const refused = turn.report(args.run, caller?.about ?? null, {
        did: args.did,
        why: args.why,
        ...(args.report === undefined ? {} : { report: args.report }),
      })
      return refused === null ? Effect.succeed({ recorded: true }) : Effect.fail(new UsageFailure({ reason: refused }))
    }),
  )
