/**
 * pi-acp's bets, over values.
 *
 * The payloads are what pi-acp 0.0.36 sends, read from source at `v0.0.36`
 * ({@link ./leg.ts}'s header has the whole table), not recorded: call ids that
 * are the model provider's own, a tool's name in the announcement's title,
 * steering through `_session/steering`, and a `session/new` whose
 * `_meta.piAcp.startupInfo` is the exact text the adapter then doubles as one
 * ordinary chunk.
 *
 * The bridge reaches pi with real MCP tools. Display reads their declared
 * spelling; approval still belongs to pi's settings outside ACP.
 */

import { describe, expect, test } from "bun:test"

import { allowedWithoutAsking, PI, prologueIn } from "./leg.ts"
import { announced, wrapped } from "./testlib.ts"

describe("which tool a call is", () => {
  test("the call id names nothing: it is the model provider's own", () => {
    expect(PI.toolNameOf("fake-call-0001")).toBeNull()
    // An id that happens to look like a name is still the provider's id.
    expect(PI.toolNameOf("bash:0")).toBeNull()
  })

  test("nothing is read off a frame's `_meta`", () => {
    expect(PI.toolNameIn({ piAcp: { toolName: "bash" } })).toBeNull()
  })

  test("one of olai's tools is named by the announcement's title, for display", () => {
    const frame = announced("olai", "outlines_done", { id: "order" })
    expect(PI.mcpCall(frame, ["olai"])).toEqual([{ server: "olai", tool: "outlines_done" }])
    expect(PI.mcpCall(frame, ["foreign"])).toEqual([])
    // `bash`'s title is its command, and a command is not a tool of olai's.
    expect(PI.mcpCall({ title: "ls -la", rawInput: { server: "olai", tool: "outlines_done" } }, ["olai"])).toEqual([])
    expect(PI.mcpCall({ title: "olai_" }, ["olai"])).toEqual([])
    expect(PI.mcpCall({ title: "elsewhere_olai_outlines_done" }, ["olai"])).toEqual([])
  })
})

describe("which permissions are answered without asking", () => {
  test("NONE — pi's own settings govern its tools, not an answer on ACP", () => {
    expect(allowedWithoutAsking("olai_outlines_done", ["olai", "alpha"], [])).toBeNull()
    expect(allowedWithoutAsking("mcp__olai__outlines_done", ["olai"], [])).toBeNull()
    expect(allowedWithoutAsking(null, ["olai"], [])).toBeNull()
  })
})

describe("what an olai call answered", () => {
  test("the structured half is the bridge's `details`", () => {
    const reply = { id: "order", title: "order cabinets", file: "house.olai", sort: "done" }
    const result = { content: [{ type: "text" as const, text: JSON.stringify(reply) }], structuredContent: reply }
    expect(PI.replyIn(wrapped(result).rawOutput)).toEqual(reply)
  })

  test("a failed tool has no structured half to draw", () => {
    const failed = wrapped({ content: [{ type: "text", text: "permission denied" }], isError: true })
    expect(failed.status).toBe("failed")
    expect(PI.replyIn(failed.rawOutput)).toBeUndefined()
  })

  test("anything else answers nothing, and structuredContent is the fallback", () => {
    expect(PI.replyIn("permission denied")).toBeUndefined()
    expect(PI.replyIn({ stdout: "foreign tool" })).toBeUndefined()
    expect(PI.replyIn({ details: [] })).toBeUndefined()
    expect(PI.replyIn({ structuredContent: { file: "one.olai" } })).toEqual({ file: "one.olai" })
  })
})

describe("the prologue the open doubles", () => {
  test("is the response corner's own string, verbatim — sections and trailing blank and all", () => {
    // The banner's shape (the pin's `buildStartupInfo`): a version header, a
    // rule, then markdown sections for what it found, sent as ONE chunk. The
    // version is invented.
    const banner = "pi v0.0.0-fake\n---\n\n## Context\n- /served/AGENTS.md\n\n"
    expect(prologueIn({ sessionId: "01a", _meta: { piAcp: { startupInfo: banner } } })).toBe(banner)
  })

  test("a load's null is nothing to drop", () => {
    expect(prologueIn({ _meta: { piAcp: { startupInfo: null } } })).toBeNull()
  })

  test("nothing shaped like it anywhere else is nothing dropped", () => {
    expect(prologueIn({ sessionId: "01a" })).toBeNull()
    expect(prologueIn(null)).toBeNull()
    expect(prologueIn(undefined)).toBeNull()
    expect(prologueIn({ _meta: { piAcp: {} } })).toBeNull()
    expect(prologueIn({ _meta: { piAcp: { startupInfo: 42 } } })).toBeNull()
    expect(prologueIn({ _meta: { piAcp: { startupInfo: "" } } })).toBeNull()
    expect(prologueIn({ _meta: {} })).toBeNull()
  })
})

describe("steering", () => {
  test("goes through `_session/steering`, asking the adapter to leave an idle steer with olai", () => {
    expect(PI.steering?.method).toBe("_session/steering")
    expect(PI.steering?.meta).toEqual({ steering: { idleBehavior: "promptRequired" } })
  })

  test("only `injected` put the words into the running turn", () => {
    const taken = PI.steering!.taken
    expect(taken({ outcome: "injected" })).toBe(true)
    expect(taken({ outcome: "failed" })).toBe(false)
    expect(taken({ outcome: "promptRequired", reason: "noRunningTurn" })).toBe(false)
    expect(taken({ outcome: "startedNewTurn", detached: true })).toBe(false)
    expect(taken(null)).toBe(false)
  })

  test("signing in by hand is the wrapped `pi`, run bare", () => {
    // pi-acp's `--terminal-login` runs `PI_ACP_PI_COMMAND`, else the word `pi`,
    // with no arguments of its own.
    expect(PI.terminalAuth?.byHand).toEqual([])
    expect(PI.terminalAuth?.program?.({ PI_ACP_PI_COMMAND: "/home/alice/bin/pi" })).toBe("/home/alice/bin/pi")
    expect(PI.terminalAuth?.program?.({})).toBe("pi")
  })

  test("only the idle answer says no turn was running", () => {
    const noTurn = PI.steering!.noTurn!
    expect(noTurn({ outcome: "promptRequired", reason: "noRunningTurn" })).toBe(true)
    for (const outcome of ["injected", "failed", "startedNewTurn", "future"]) expect(noTurn({ outcome })).toBe(false)
    for (const answered of [null, "promptRequired"]) expect(noTurn(answered)).toBe(false)
  })

  test("is offered only on the handshake's own `_meta.steering.supported: true`", () => {
    const advertised = PI.steering!.advertised
    expect(advertised({ _meta: { steering: { supported: true } } })).toBe(true)
    expect(advertised({ _meta: { steering: { supported: "yes" } } })).toBe(false)
    expect(advertised({ agentCapabilities: { _meta: { steering: { supported: true } } } })).toBe(false)
    expect(advertised({})).toBe(false)
  })
})

describe("the queue", () => {
  test("a prompt sent mid-turn is held for its turn, on this leg's word", () => {
    // Nothing at `initialize` advertises it: the queue is the adapter's own,
    // announced as "Queued message (position n)." and answered in order.
    expect(PI.queues({ agentCapabilities: {} })).toBe(true)
  })
})

describe("what pi-acp does not do", () => {
  test("carries no attribution and registers no tasks", () => {
    expect(PI.parentToolUse({ piAcp: { parent: "x" } })).toBeNull()
    expect(PI.spawned({ piAcp: { subagent: true } }, { subagent_type: "Explore" })).toBeNull()
    expect(PI.backgroundTask({ piAcp: { backgroundTask: { taskId: "t" } } })).toBeNull()
  })

  test("has no bypass mode to ask for", () => {
    expect(PI.bypassMode).toBeNull()
  })

  test("forwards no messages of its own, and says nothing beyond the protocol about a stored conversation", () => {
    expect(PI.rawMessages).toBeNull()
    expect(PI.listedIn({})).toBeNull()
    expect(PI.listedIn(undefined)).toBeNull()
  })
})
