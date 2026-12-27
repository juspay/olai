/**
 * WHAT A CALL READS AS, over the sequences of frames a call goes through.
 *
 * The harness hands every frame of a call to `readCall` with what it returned
 * for that call last, applies its OWN fold first (the call's input and output,
 * `@kolu/acp-client`'s `detailOf`; nothing said is "unchanged") and the
 * reading's fields after it, and holds a reading only when it says something.
 * {@link replay} is that, and nothing more, so a case below is the row a
 * person sees after each frame.
 */
import type { RowPatch, ToolFrame } from "@kolu/acp-harness"
import type { TerminalView } from "@kolu/acp/wire"
import { describe, expect, test } from "bun:test"
import type { ChatEntry } from "olai-plugin-chat/wire"

import { type Advertising, readCall } from "./read-call.ts"

type Held = RowPatch<ChatEntry, "tool">

/** One frame of a call: a tool frame with what it carried, or a pane list. */
type Frame =
  | { readonly kind: "tool"; readonly input?: unknown; readonly output?: unknown; readonly ours?: boolean }
  | { readonly kind: "panes"; readonly terminals: ReadonlyArray<TerminalView> }

/** What a person sees of the row: its fold, its panes as drawn, its name and
 *  its answer. */
interface Seen {
  readonly detail?: string
  readonly panes: ReadonlyArray<string>
  readonly text?: string
  readonly reply?: unknown
}

/** The one tool olai advertises here. */
const ADVERTISED: Advertising = (server, tool) =>
  server === "olai" && tool === "outlines_done" ? { title: "Mark done", owner: "outlines" } : null

const pane = (id: string): TerminalView => ({ id, output: "", truncated: false, exitCode: null, signal: null, running: true })

/** The harness's own fold for a frame: input, then output, as JSON. */
const harnessDetail = (input: unknown, output: unknown): string | undefined => {
  const parts = [input, output].filter((part) => part !== undefined && part !== null).map((part) => JSON.stringify(part, null, 2))
  return parts.length === 0 ? undefined : parts.join("\n\n")
}

const toolFrame = (frame: Extract<Frame, { kind: "tool" }>): ToolFrame => ({
  mcp: frame.ours === true ? [{ server: "olai", tool: "outlines_done" }] : [],
  asksThroughForm: undefined,
  input: frame.input,
  answer: frame.output,
  called: undefined,
  row: undefined,
  reply: undefined,
  terminals: undefined,
})

const paneFrame = (terminals: ReadonlyArray<TerminalView>): ToolFrame => ({
  mcp: [],
  asksThroughForm: undefined,
  input: undefined,
  answer: undefined,
  called: undefined,
  row: undefined,
  reply: undefined,
  terminals,
})

/** The row after each frame, the way the harness writes it. */
const replay = (frames: ReadonlyArray<Frame>): ReadonlyArray<Seen> => {
  let row: Held = {}
  let held: Held | undefined
  return frames.map((frame) => {
    if (frame.kind === "panes") {
      const said = readCall(paneFrame(frame.terminals), held, ADVERTISED)
      if (said?.extra !== undefined) {
        held = said.extra
        row = { ...row, ...said.extra }
      }
    } else {
      const detail = harnessDetail(frame.input, frame.output)
      const said = readCall(toolFrame(frame), held, ADVERTISED)
      if (said?.extra !== undefined) held = said.extra
      row = { ...row, ...(detail === undefined ? {} : { detail }), ...said?.extra }
    }
    return seen(row)
  })
}

const seen = (row: Held): Seen => ({
  ...(row.detail === undefined ? {} : { detail: row.detail }),
  panes: (row.terminals ?? []).map((one) => one.id),
  ...(row.text === undefined ? {} : { text: row.text }),
  ...(row.reply === undefined ? {} : { reply: row.reply }),
})

/** The same row with no reading of the fold at all and every pane list
 *  answered: what a call olai does not own read as before the fold was held
 *  across frames. */
const unread = (frames: ReadonlyArray<Frame>): ReadonlyArray<Seen> => {
  let row: Held = {}
  return frames.map((frame) => {
    if (frame.kind === "panes") row = { ...row, terminals: frame.terminals }
    else {
      const detail = harnessDetail(frame.input, frame.output)
      if (detail !== undefined) row = { ...row, detail }
    }
    return seen(row)
  })
}

const ARGS = { command: "mcp__olai_outlines_done --id order" }
const ANSWER = { id: "order", sort: "done" }
const LIVE = { details: { toolCommands: [] } }
const asked = JSON.stringify(ARGS, null, 2)

describe("an owned call whose ownership arrives after its arguments", () => {
  test("folds the arguments, through an empty pane list", () => {
    const rows = replay([
      { kind: "tool", input: ARGS },
      { kind: "panes", terminals: [] },
      { kind: "tool", output: ANSWER, ours: true },
    ])
    expect(rows.at(-1)).toEqual({ detail: asked, panes: [], text: "Mark done", reply: ANSWER })
  })

  test("folds the arguments through frames that carry output and no ownership", () => {
    // The order a line that runs olai's tool sends: the arguments, live
    // updates nobody owns yet (each answered by an empty pane list), and the
    // finished line, owned.
    const rows = replay([
      { kind: "tool", input: ARGS },
      { kind: "panes", terminals: [] },
      { kind: "tool", output: LIVE },
      { kind: "panes", terminals: [] },
      { kind: "tool", output: LIVE },
      { kind: "tool", output: ANSWER, ours: true },
      { kind: "panes", terminals: [] },
    ])
    expect(rows.at(-1)).toEqual({ detail: asked, panes: [], text: "Mark done", reply: ANSWER })
  })

  test("is LOST when a pane that is not empty arrives between: the owned fold is the engine's own", () => {
    // No wire this reads sends it: a pane replaces what was held, so the
    // owned frames find no arguments and the harness's fold, with the answer
    // in it, stays.
    const rows = replay([
      { kind: "tool", input: ARGS },
      { kind: "panes", terminals: [pane("t1")] },
      { kind: "tool", output: ANSWER, ours: true },
    ])
    expect(rows.at(-1)?.detail).toBe(harnessDetail(undefined, ANSWER))
  })
})

describe("a call olai does not own", () => {
  test("a plain command's pane is withdrawn when its completion names none, and its fold is as it was", () => {
    const frames: ReadonlyArray<Frame> = [
      { kind: "tool", input: { command: "ls" } },
      { kind: "panes", terminals: [] },
      { kind: "tool", output: LIVE },
      { kind: "panes", terminals: [pane("t1")] },
      { kind: "tool", output: { content: [{ type: "text", text: "notes.md\n" }] } },
      { kind: "panes", terminals: [] },
    ]
    const rows = replay(frames)
    expect(rows.at(-2)?.panes).toEqual(["t1"])
    expect(rows.at(-1)?.panes).toEqual([])
    expect(rows).toEqual(unread(frames))
  })

  test("reads the same on every frame as with nothing held across frames", () => {
    const frames: ReadonlyArray<Frame> = [
      { kind: "tool", input: ARGS },
      { kind: "panes", terminals: [] },
      { kind: "tool", output: LIVE },
      { kind: "tool", input: { command: "echo refined" } },
      { kind: "tool", output: ANSWER },
      { kind: "panes", terminals: [] },
    ]
    expect(replay(frames)).toEqual(unread(frames))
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
