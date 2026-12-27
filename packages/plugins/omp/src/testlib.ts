/**
 * Adapter fixtures shared by the leg bench and the executable e2e fake.
 *
 * TWO FILES AND ONE FIXTURE, which is the arrangement every engine here has and
 * for the reason the second file exists at all: a fake that builds its own
 * frames is a fake that can agree with the client by construction, and a bench
 * that builds its own is a bench measuring a shape nobody sends. What both
 * stage is the life of a `bash` call that ran tool commands on THIS wire —
 * {@link announced}, the call as its command line; {@link live}, an update
 * while the line runs, carrying the records so far; {@link finished}, the
 * line's final result, carrying them all; and the two records a line can
 * leave, {@link executed} and {@link helped}.
 *
 * The shapes are omp 19.8.6's, recorded live and reduced to the fields
 * something reads or a person sees: see `./leg.ts`'s header. What tells the
 * finished result from a live one — `details.wallTimeNoticeEmitted` — and what a
 * refused tool leaves (the record's `exitCode: 1`, the call `failed`) were read
 * from source at `v19.8.6`, not recorded.
 */

import type { ToolCall, ToolCallContent } from "@agentclientprotocol/sdk"

import { spelling } from "./leg.ts"

/** Structural `CallToolResult` subset used by these text-only fixtures. */
export interface CallToolResult {
  readonly content: { type: "text"; text: string }[]
  readonly structuredContent?: Record<string, unknown>
  readonly isError?: boolean
}

/** One entry of `rawOutput.details.toolCommands`, as omp records it. */
export interface ToolCommand {
  readonly tool: string
  readonly mode: "help" | "execute"
  readonly exitCode: number
  readonly args?: Record<string, unknown>
  readonly inner?: Record<string, unknown>
}

/** A shell word, quoted only when it has to be — the way a model writes one. */
const word = (value: string): string => /^[\w./:@-]+$/.test(value) ? value : `'${value.replaceAll("'", `'\\''`)}'`

/**
 * The command line that runs one MCP tool as a command of omp's shell:
 * `mcp__olai_outlines_read --id garden`. Every argument as `--flag value`,
 * which is what omp's tool CLI takes for every field (`docs/tools/bash.md`).
 * DISPLAY ONLY: nothing in olai parses a line, so this is what a person reads
 * in a title and nothing else.
 */
export const commandFor = (server: string, tool: string, args: Readonly<Record<string, unknown>>): string =>
  [
    `${spelling(server)}${tool}`,
    ...Object.entries(args).map(([key, value]) =>
      `--${key.replaceAll("_", "-")} ${word(typeof value === "string" ? value : JSON.stringify(value))}`
    ),
  ].join(" ")

/**
 * The ANNOUNCEMENT of a `bash` call: its `name`, the line as its title and
 * input, and the line again as its first content block — every field the
 * recorded frame carried but its id and status, which are the caller's.
 */
export const announced = (command: string): Partial<ToolCall> => ({
  name: "bash",
  kind: "execute",
  title: `$ ${command}`,
  rawInput: { command },
  content: [{ type: "content", content: { type: "text", text: `$ ${command}` } }],
})

/**
 * The record of one MCP tool the line EXECUTED. `tool` is the registry name —
 * the same whether the shell reached it by that name or as `mcp-<server>
 * <group> <command>` — and `inner` carries the tool's content blocks untouched,
 * beside the server and tool names omp's MCP bridge stamps. The tier and
 * read-only hint omp also records are left out: no reader here consults them.
 */
export const executed = (
  server: string,
  tool: string,
  args: Readonly<Record<string, unknown>>,
  result: CallToolResult,
): ToolCommand => ({
  tool: `${spelling(server)}${tool}`,
  mode: "execute",
  exitCode: result.isError === true ? 1 : 0,
  args: { ...args },
  inner: {
    serverName: server,
    mcpToolName: tool,
    rawContent: result.content,
    ...(result.isError === true ? { isError: true } : {}),
    ...(result.structuredContent === undefined ? {} : { structuredContent: result.structuredContent }),
    provider: "acp",
    providerName: "ACP Client",
  },
})

/** The record of a `--help` the line asked of a command — `mcp-olai --help`
 *  or `mcp__olai_outlines_read --help`. It printed a usage and ran nothing. */
export const helped = (command: string): ToolCommand => ({ tool: command, mode: "help", exitCode: 0 })

/** The frame's content: the command, then what the line printed so far. */
const contentOf = (command: string, output: string): ToolCallContent[] => [
  { type: "content", content: { type: "text", text: `$ ${command}` } },
  ...(output === "" ? [] : [{ type: "content" as const, content: { type: "text" as const, text: output } }]),
]

/**
 * An UPDATE of that call while the line RUNS: what it printed so far as the
 * result's text, and every record so far under `details.toolCommands`, in
 * invocation order. omp sends one of these per command; none of them is the
 * line's last word, and nothing in olai reads a name or an answer off one.
 */
export const live = (
  command: string,
  records: ReadonlyArray<ToolCommand>,
  output: string,
): { rawOutput: unknown; content: ToolCallContent[] } => ({
  rawOutput: { content: [{ type: "text", text: output }], details: { toolCommands: records } },
  content: contentOf(command, output),
})

/**
 * The line's FINAL result, which the call's last update (and its `completed`
 * or `failed`) carries: every record, and the fields only a finished line's
 * result has — `wallTimeNoticeEmitted` always, the timeout and the wall time,
 * and the line's non-zero `exitCode` when it failed. A line whose last command
 * was a refused tool exits 1 (read from source at `v19.8.6`).
 */
export const finished = (
  command: string,
  records: ReadonlyArray<ToolCommand>,
  output: string,
  exitCode = 0,
): { rawOutput: unknown; content: ToolCallContent[] } => ({
  rawOutput: {
    content: [{ type: "text", text: output }],
    details: {
      wallTimeNoticeEmitted: false,
      timeoutSeconds: 300,
      wallTimeMs: 50,
      ...(exitCode === 0 ? {} : { exitCode }),
      ...(records.length === 0 ? {} : { toolCommands: records }),
    },
  },
  content: contentOf(command, output),
})
