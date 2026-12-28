/**
 * WHAT A CALL READS AS, over the sequences of frames a call goes through.
 *
 * The fold under a row is kolu's, worked out from the arguments and the answer
 * it keeps and from whether olai said it draws the answer
 * (`@kolu/acp-harness`'s `Transcript.tool`). So these drive kolu's real
 * `Transcript` the way the harness does: each frame is handed to `readCall`
 * with what it last said about the call, and the transcript is handed the
 * frame's two halves with what the reader said. A case below is the row a
 * person sees after each frame.
 */
import { type RowPatch, Transcript, toolKey, type ToolFrame, type ToolReading } from "@kolu/acp-harness"
import type { TerminalView, ToolStatus } from "@kolu/acp/wire"
import { describe, expect, test } from "bun:test"
import type { ChatEntry, ToolEntry } from "olai-plugin-chat/wire"

import { clock } from "./clock.testlib.ts"
import { type Advertising, readCall } from "./read-call.ts"

type Held = RowPatch<ChatEntry, "tool">

/** Whose a frame's call is: nobody's, one of olai's tools, or two of them. */
type Whose = "none" | "olai" | "olai twice"

/** One frame of a call: a tool frame with what it carried, or a pane list. */
type Frame =
  | {
    readonly kind: "tool"
    readonly input?: unknown
    readonly output?: unknown
    readonly whose?: Whose
    readonly status?: ToolStatus
  }
  | { readonly kind: "panes"; readonly terminals: ReadonlyArray<TerminalView> }

/** What a person sees of the row: its fold, its panes as drawn, its name and
 *  its answer. */
interface Seen {
  readonly detail?: string
  readonly panes: ReadonlyArray<string>
  readonly text: string
  readonly reply?: unknown
}

/** The two tools olai advertises here. */
const ADVERTISED: Advertising = (server, tool) =>
  server !== "olai"
    ? null
    : tool === "outlines_done"
    ? { title: "Mark done", owner: "outlines" }
    : tool === "outlines_add"
    ? { title: "Add node", owner: "outlines" }
    : null

const MCP: Record<Whose, ToolFrame["mcp"]> = {
  none: [],
  olai: [{ server: "olai", tool: "outlines_done" }],
  "olai twice": [{ server: "olai", tool: "outlines_done" }, { server: "olai", tool: "outlines_add" }],
}

const pane = (id: string): TerminalView => ({ id, output: "", truncated: false, exitCode: null, signal: null, running: true })

const toolFrame = (frame: Extract<Frame, { kind: "tool" }>): ToolFrame => ({
  mcp: MCP[frame.whose ?? "none"],
  asksThroughForm: undefined,
  input: frame.input,
  answer: frame.output,
  called: undefined,
  terminals: undefined,
})

const paneFrame = (terminals: ReadonlyArray<TerminalView>): ToolFrame => ({
  mcp: [],
  asksThroughForm: undefined,
  input: undefined,
  answer: undefined,
  called: undefined,
  terminals,
})

/** A half of a call as kolu's client folds it. */
const folded = (value: unknown): string | undefined =>
  value === undefined || value === null ? undefined : JSON.stringify(value, null, 2)

const ID = "call-1"

/** The row after each frame, the way the harness writes it, with every
 *  reading the reader made. */
const replay = (frames: ReadonlyArray<Frame>) => {
  const transcript = new Transcript<ChatEntry>({ now: clock("2026-12-01T09:00:00.000Z").now, firstSeq: "zero" })
  let held: Held | undefined
  const said: Array<ToolReading<ChatEntry> | undefined> = []
  const rows = frames.map((frame): Seen => {
    if (frame.kind === "panes") {
      const reading = readCall(paneFrame(frame.terminals), held, ADVERTISED)
      said.push(reading)
      if (reading !== undefined && (reading.extra !== undefined || reading.drawsAnswer !== undefined)) {
        if (reading.extra !== undefined) held = reading.extra
        transcript.tool(ID, { extra: reading.extra, drawsAnswer: reading.drawsAnswer })
      }
    } else {
      const reading = readCall(toolFrame(frame), held, ADVERTISED)
      said.push(reading)
      if (reading?.extra !== undefined) held = reading.extra
      transcript.tool(ID, {
        title: "Run",
        status: frame.status ?? (frame.output === undefined ? "in_progress" : "completed"),
        asked: folded(frame.input),
        answered: folded(frame.output),
        extra: reading?.extra,
        untilNamed: reading?.untilNamed,
        drawsAnswer: reading?.drawsAnswer,
      })
    }
    const row = transcript.entries().get(toolKey(ID)) as ToolEntry
    return {
      ...(row.detail === undefined ? {} : { detail: row.detail }),
      panes: (row.terminals ?? []).map((one) => one.id),
      text: row.text,
      ...(row.reply === undefined ? {} : { reply: row.reply }),
    }
  })
  return { rows, said }
}

const ARGS = { command: "mcp__olai_outlines_done --id order" }
const ARGS_AGAIN = { command: "mcp__olai_outlines_done --id order --quiet" }
const ANSWER = { id: "order", sort: "done" }
const LIVE = { details: { toolCommands: [] } }
const asked = folded(ARGS)!
const both = (input: unknown, output: unknown) => `${folded(input)}\n\n${folded(output)}`

describe("a call of olai's own", () => {
  test("folds the arguments alone, and draws the answer as its reply", () => {
    const { rows } = replay([
      { kind: "tool", input: ARGS, whose: "olai" },
      { kind: "tool", output: ANSWER, whose: "olai" },
    ])
    expect(rows.at(-1)).toEqual({ detail: asked, panes: [], text: "Mark done", reply: ANSWER })
  })

  test("whose ownership arrives after its arguments and live output folds the arguments alone", () => {
    // The order a line that runs olai's tool sends: the arguments, live
    // updates nobody owns yet (each answered by an empty pane list), and the
    // finished line, owned.
    const { rows } = replay([
      { kind: "tool", input: ARGS },
      { kind: "panes", terminals: [] },
      { kind: "tool", output: LIVE },
      { kind: "panes", terminals: [] },
      { kind: "tool", output: LIVE },
      { kind: "tool", output: ANSWER, whose: "olai" },
      { kind: "panes", terminals: [] },
    ])
    expect(rows.at(-3)).toEqual({ detail: both(ARGS, LIVE), panes: [], text: "Run" })
    expect(rows.at(-1)).toEqual({ detail: asked, panes: [], text: "Mark done", reply: ANSWER })
  })

  test("keeps its arguments and its pane when a pane arrives before the ownership", () => {
    const { rows } = replay([
      { kind: "tool", input: ARGS },
      { kind: "panes", terminals: [pane("t1")] },
      { kind: "tool", output: ANSWER, whose: "olai" },
    ])
    expect(rows.at(-1)).toEqual({ detail: asked, panes: ["t1"], text: "Mark done", reply: ANSWER })
  })

  test("asked again after its answer folds the new arguments alone", () => {
    const { rows } = replay([
      { kind: "tool", input: ARGS, whose: "olai" },
      { kind: "tool", output: ANSWER, whose: "olai" },
      { kind: "tool", input: ARGS_AGAIN, whose: "olai" },
    ])
    expect(rows.at(-1)?.detail).toBe(folded(ARGS_AGAIN))
  })

  test("that stated no arguments has no fold, and draws its reply", () => {
    const { rows } = replay([{ kind: "tool", output: ANSWER, whose: "olai" }])
    expect(rows.at(-1)).toEqual({ panes: [], text: "Mark done", reply: ANSWER })
  })

  test("that failed without saying why folds both halves, the only place its error is", () => {
    const { rows } = replay([
      { kind: "tool", input: ARGS, whose: "olai" },
      { kind: "tool", output: ANSWER, whose: "olai", status: "failed" },
    ])
    expect(rows.at(-1)?.detail).toBe(both(ARGS, ANSWER))
  })
})

describe("a call that ran two of olai's tools", () => {
  test("folds both halves under the composed title, and draws no reply", () => {
    const { rows, said } = replay([
      { kind: "tool", input: ARGS, whose: "olai twice" },
      { kind: "tool", output: ANSWER, whose: "olai twice" },
    ])
    expect(rows.at(-1)).toEqual({ detail: both(ARGS, ANSWER), panes: [], text: "Mark done · Add node" })
    expect(said.map((one) => one?.drawsAnswer)).toEqual([undefined, undefined])
  })
})

describe("a call olai does not own", () => {
  test("a plain command's pane is withdrawn when its completion names none", () => {
    const { rows } = replay([
      { kind: "tool", input: { command: "ls" } },
      { kind: "panes", terminals: [] },
      { kind: "tool", output: LIVE },
      { kind: "panes", terminals: [pane("t1")] },
      { kind: "tool", output: { content: [{ type: "text", text: "notes.md\n" }] } },
      { kind: "panes", terminals: [] },
    ])
    expect(rows.at(-2)?.panes).toEqual(["t1"])
    expect(rows.at(-1)?.panes).toEqual([])
  })

  test("asked again after its answer folds the new arguments and the answer, and the reader said nothing", () => {
    const { rows, said } = replay([
      { kind: "tool", input: ARGS },
      { kind: "tool", output: ANSWER },
      { kind: "tool", input: ARGS_AGAIN },
    ])
    expect(rows.at(-1)).toEqual({ detail: both(ARGS_AGAIN, ANSWER), panes: [], text: "Run" })
    expect(said).toEqual([undefined, undefined, undefined])
  })
})

describe("frames about nothing", () => {
  test("a pane list for a call nothing was said about: an empty one says nothing, a pane is drawn", () => {
    expect(readCall(paneFrame([]), undefined, ADVERTISED)).toBeUndefined()
    expect(readCall(paneFrame([pane("t1")]), undefined, ADVERTISED)).toEqual({ extra: { terminals: [pane("t1")] } })
  })

  test("a report for a call never announced is answered nothing, so it mints no card", () => {
    expect(readCall(toolFrame({ kind: "tool" }), undefined, ADVERTISED)).toBeUndefined()
  })
})
