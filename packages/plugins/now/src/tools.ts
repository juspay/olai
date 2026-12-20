/**
 * THE ADAPTER from the kit's tool definitions to olai tools: one tool per
 * widget in the catalogue it is handed, each taking the run's token beside the
 * widget's own fields. It changes something (the run's draft), so it is a
 * changing tool, and the read-only Now chat keeps it because this plugin is
 * the keeper.
 */
import { UsageFailure } from "@olai/format"
import { calls, type Tool } from "@olai/ops"
import { type Catalogue, toolsOf } from "@olai/widgets"
import { Effect, Schema } from "effect"

import type { Updater } from "./updater.ts"

export const toolsFor = (catalogue: Catalogue, updater: Pick<Updater, "call">): ReadonlyArray<Tool> =>
  toolsOf(catalogue).map((tool) => calls(
    tool.name,
    tool.title,
    `${tool.description} Pass the run token from the message as run. Optional width: full (default) or half; two halves sit side by side.`,
    Schema.Struct({ run: Schema.String, ...tool.input.fields }),
    true,
    (_client: unknown, args: { readonly run: string } & Record<string, unknown>) => Effect.suspend(() => {
      const { run, ...input } = args
      const answer = updater.call(tool.name, run, input)
      return answer.ok
        ? Effect.succeed({ accepted: true, widgets: answer.widgets })
        : Effect.fail(new UsageFailure({ reason: answer.refused }))
    }),
  ))
