/**
 * Frame fixtures shared by the leg bench and the executable e2e fake.
 *
 * TWO FILES AND ONE FIXTURE, the arrangement every engine here has: a fake that
 * built its own frames could agree with the client by construction, and a bench
 * that built its own would measure a shape nobody sends. What both stage is the
 * call an olai tool makes on this wire.
 *
 * THE SHAPES are `agy` 1.5.19's, read in one sampled turn (`./leg.ts`'s header):
 * the tool's programmatic name in a `name` field beside the `title`, its
 * arguments under both `rawInput` and `args`, kind `other`, and the completion's
 * text under `rawOutput` and as one content block. An olai tool is announced
 * under the name olai LISTS at the address it hands — a jointless one, never
 * `outlines_done`. EVERY VALUE is invented.
 *
 * IT IS THE UP-FRONT SHAPE: `agy` 1.6.4 loads an editor's tools on demand by
 * default and calls them through `call_mcp_tool` (Google's MCP page and
 * changelog, not recorded). Nobody has recorded what that call sends, so no
 * fixture stages it.
 */

import type { PermissionOption } from "@agentclientprotocol/sdk"

import { spelling } from "./leg.ts"

/** Structural `CallToolResult` subset used by these text-only fixtures. */
export interface CallToolResult {
  readonly content: { type: "text"; text: string }[]
  readonly structuredContent?: Record<string, unknown>
  readonly isError?: boolean
}

/** The name `agy` gives tool `tool` of server `server`. */
export const toolName = (server: string, tool: string): string => `${spelling(server)}${tool}`

/**
 * The ANNOUNCEMENT of an MCP tool call, as `agy` sends it on the `tool_call`,
 * every `tool_call_update` and a permission request's `toolCall`. No call id and
 * no status: those are the caller's.
 */
export const announced = (server: string, tool: string, args: Record<string, unknown>) => ({
  name: toolName(server, tool),
  title: `Run ${toolName(server, tool)}`,
  kind: "other" as const,
  rawInput: args,
  args,
})

/** The COMPLETION's reading: the tool's text under `rawOutput` and as one
 *  content block. The structured answer, if the tool gave one, is not carried. */
export const completed = (result: CallToolResult) => {
  const text = result.content.map((part) => part.text).join("")
  return {
    rawOutput: text,
    content: result.content.map((part) => ({ type: "content" as const, content: part })),
  }
}

/** A permission request's options, in the sampled ORDER (allow first) and
 *  kinds; the ids and labels are invented. */
export const OPTIONS: ReadonlyArray<PermissionOption> = [
  { optionId: "fake-permit", name: "Permit", kind: "allow_once" },
  { optionId: "fake-refuse", name: "Refuse", kind: "reject_once" },
]

/** The file the stand-in writes in its directory the moment anybody starts it
 *  as `acp --login`, so a scenario can say no sign-in was started. Spelled once,
 *  here, for the stand-in and the step that reads it: a typo on either side
 *  would make that scenario pass for the wrong reason. */
export const LOGIN_MARKER = ".agy-login-ran"

/** The file that makes the stand-in refuse `session/set_mode`, standing in for a
 *  host whose `agy` has no `auto` mode. Spelled once, for the stand-in that reads
 *  it and the step that writes it. */
export const REFUSE_MODE_MARKER = ".agy-refuse-mode"
