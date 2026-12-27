/**
 * Frame fixtures shared by the leg bench and the executable e2e fake.
 *
 * TWO FILES AND ONE FIXTURE, the arrangement every engine here has: a fake that
 * built its own frames could agree with the client by construction, and a bench
 * that built its own would measure a shape nobody sends. What both stage is the
 * call an olai tool makes on this wire, both ways `agy` makes one.
 *
 * ON DEMAND, `agy` 1.6.4's default, recorded in one turn on 2026-12-27
 * (`./leg.ts`'s header): before calling a tool, two `read_file` LOOKUPS of
 * `agy`'s own copy of the server's instructions and the tool's description
 * ({@link lookup}, {@link lookedUp}); then the builtin `call_mcp_tool`, kind
 * `execute`, titled `MCP Tool <tool>`, with `{ Arguments, ServerName, ToolName }`
 * under both `rawInput` and `args` ({@link onDemand}); a `pending` update and a
 * permission request each carrying {@link ESCALATED} as `_meta`; the completion
 * ({@link completed}).
 *
 * UP FRONT, last recorded on `agy` 1.5.19 and still documented by Google's MCP
 * page: the tool's programmatic name `mcp_<server>_<tool>` in a `name` field
 * beside the `title`, its arguments under both `rawInput` and `args`, kind
 * `other` ({@link upFront}).
 *
 * Either way an olai tool is named by the name olai LISTS at the address it
 * hands — a jointless one, never `outlines_done`. EVERY VALUE is invented;
 * field names, constants and statuses are as recorded.
 */

import { relative } from "node:path"

import type { PermissionOption } from "@agentclientprotocol/sdk"

/** Structural `CallToolResult` subset used by these text-only fixtures. */
export interface CallToolResult {
  readonly content: { type: "text"; text: string }[]
  readonly structuredContent?: Record<string, unknown>
  readonly isError?: boolean
}

// ── on demand (1.6.4, recorded) ─────────────────────────────────────────

/**
 * The ANNOUNCEMENT of an on-demand MCP tool call, as `agy` 1.6.4 sends it on
 * the `tool_call`, every `tool_call_update` and a permission request's
 * `toolCall`. No call id and no status: those are the caller's. `server`
 * `undefined` stages a call that states no server, which nothing recorded.
 */
export const onDemand = (server: string | undefined, tool: string, args: Record<string, unknown>) => {
  const input = server === undefined
    ? { Arguments: args, ToolName: tool }
    : { Arguments: args, ServerName: server, ToolName: tool }
  return {
    name: "call_mcp_tool",
    title: `MCP Tool ${tool}`,
    kind: "execute" as const,
    rawInput: input,
    args: input,
  }
}

/** The `_meta` on the `pending` update and beside a permission request's
 *  `toolCall` (not inside it): `agy`'s auto review handing the call to the
 *  client. Recorded verbatim; olai reads none of it. */
export const ESCALATED = {
  antigravity: { autoReview: { decision: "escalated", mode: "auto", trigger: { type: "default_fallback" } } },
} as const

/** The folder `agy` keeps each MCP server's tool descriptions under, in an
 *  invented home. */
const LOOKUP_DIR = "/home/someone/.gemini/antigravity-cli/mcp"

/** The two files `agy` read before calling tool `tool` of server `server`,
 *  in the order it read them: the server's instructions, then the tool's
 *  description. */
export const lookedUpFiles = (server: string, tool: string): readonly [string, string] => [
  `${LOOKUP_DIR}/${server}/instructions.md`,
  `${LOOKUP_DIR}/${server}/${tool}.json`,
]

/**
 * The ANNOUNCEMENT of one lookup: `agy`'s `read_file` of its own copy of a
 * tool's description, kind `read`, titled with the path relative to the
 * session's directory `cwd`. No call id and no status.
 */
export const lookup = (path: string, cwd: string) => {
  const input = { Path: path }
  return {
    name: "read_file",
    title: `File ${relative(cwd, path)}`,
    kind: "read" as const,
    locations: [{ path }],
    rawInput: input,
    args: input,
  }
}

/** A lookup's COMPLETION: the file's text behind a line count, under
 *  `rawOutput` and as one content block. */
export const lookedUp = (text: string) => {
  const lines = text.split("\n").length
  const output = `Showing lines 1-${lines} of ${lines}\n${text}`
  return {
    rawOutput: output,
    content: [{ type: "content" as const, content: { type: "text" as const, text: output } }],
  }
}

// ── up front (1.5.19, last recorded) ────────────────────────────────────

/** The name `agy` gives tool `tool` of server `server` when it is loaded up
 *  front. Spelled here and not taken from the leg, so the bench measures the
 *  leg against the wire rather than against itself. */
export const upFrontName = (server: string, tool: string): string => `mcp_${server}_${tool}`

/**
 * The ANNOUNCEMENT of an up-front MCP tool call, as `agy` 1.5.19 sent it on
 * the `tool_call`, every `tool_call_update` and a permission request's
 * `toolCall`. No call id and no status: those are the caller's.
 */
export const upFront = (server: string, tool: string, args: Record<string, unknown>) => ({
  name: upFrontName(server, tool),
  title: `Run ${upFrontName(server, tool)}`,
  kind: "other" as const,
  rawInput: args,
  args,
})

// ── both ways ───────────────────────────────────────────────────────────

/** The COMPLETION's reading, the same on 1.5.19 and 1.6.4: the tool's text
 *  under `rawOutput` and as one content block. The structured answer, if the
 *  tool gave one, is not carried apart from that text. */
export const completed = (result: CallToolResult) => {
  const text = result.content.map((part) => part.text).join("")
  return {
    rawOutput: text,
    content: result.content.map((part) => ({ type: "content" as const, content: part })),
  }
}

/** A permission request's options as 1.6.4 sent them: allow first, by these
 *  ids, labels and kinds. */
export const OPTIONS: ReadonlyArray<PermissionOption> = [
  { optionId: "allow", name: "Allow", kind: "allow_once" },
  { optionId: "deny", name: "Deny", kind: "reject_once" },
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
