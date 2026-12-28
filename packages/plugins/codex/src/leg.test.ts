import { describe, expect, test } from "bun:test"

import { CODEX } from "./leg.ts"

const HANDSHAKE = {
  protocolVersion: 1,
  agentInfo: { name: "@agentclientprotocol/codex-acp", title: "Codex", version: "2.18.0" },
  agentCapabilities: { loadSession: true, mcpCapabilities: { http: true } },
  _meta: { steering: { supported: true } },
}

describe("Codex steering", () => {
  const steering = CODEX.steering

  test("is offered only from the adapter's positive advertisement", () => {
    expect(steering?.advertised(HANDSHAKE)).toBe(true)
    expect(steering?.advertised({ _meta: { steering: {} } })).toBe(false)
    expect(steering?.advertised({ agentCapabilities: { steering: { supported: true } } }))
      .toBe(false)
    expect(steering?.advertised(null)).toBe(false)
  })

  test("opts into the host-owned idle fallback and counts only an injected message", () => {
    expect(steering).toMatchObject({ method: "_session/steering", timeout: "30 seconds",
      meta: { steering: { idleBehavior: "promptRequired" } } })
    expect(steering?.taken({ outcome: "injected" })).toBe(true)
    // The adapter's idle answer under the opt-in: the words are still olai's.
    expect(steering?.taken({ outcome: "promptRequired", reason: "noRunningTurn" })).toBe(false)
    for (const outcome of ["failed", "startedNewTurn", "future"]) {
      expect(steering?.taken({ outcome })).toBe(false)
    }
    for (const answered of [null, {}, "injected"]) expect(steering?.taken(answered)).toBe(false)
    expect(CODEX.queues(HANDSHAKE)).toBe(false)
  })

  test("only the idle answer says no turn was running, so only its words are sent as a prompt", () => {
    const noTurn = steering!.noTurn!
    expect(noTurn({ outcome: "promptRequired", reason: "noRunningTurn" })).toBe(true)
    for (const outcome of ["injected", "failed", "startedNewTurn", "future"]) expect(noTurn({ outcome })).toBe(false)
    for (const answered of [null, "promptRequired"]) expect(noTurn(answered)).toBe(false)
  })
})

describe("Codex's conservative wire readings", () => {
  test("never infers a programmatic tool name or auto-approves a call", () => {
    const meta = { is_mcp_tool_call: true, codex: { tool: "olai.outlines_read" } }
    expect(CODEX.toolNameIn(meta)).toBeNull()
    expect(CODEX.toolNameOf("opaque-call-id")).toBeNull()
    expect(CODEX.allowedWithoutAsking("olai.outlines_read", ["olai"], [
      { optionId: "yes", name: "Allow", kind: "allow_once" },
    ])).toBeNull()
  })

  test("claims neither guessed subagent lanes nor prompt queueing", () => {
    expect(CODEX.parentToolUse({ codex: { collaboration: { senderThreadId: "one" } } }))
      .toBeNull()
    expect(CODEX.spawned({ codex: { subagent: { threadId: "two" } } }, {})).toBeNull()
    expect(CODEX.queues(HANDSHAKE)).toBe(false)
    expect(CODEX.bypassMode).toBe("agent-full-access")
    expect(CODEX.bypassModeRequired).toBe(true)
  })

  test("reads the model picker by exact model id", () => {
    expect(CODEX.models?.config).toBe("model")
    expect(CODEX.models?.nameIn(new Map([["gpt-5.3-codex", "GPT-5.3 Codex"]]), "gpt-5.3-codex"))
      .toBe("GPT-5.3 Codex")
  })
})

describe("Codex MCP startup reports", () => {
  // The adapter's own frame: a unique `.<uuid>` after the encoded server name.
  const failed = {
    sessionUpdate: "tool_call", toolCallId: "mcp_startup.my%20server.0b7e4c52-3f0e-4a8f-9d61-2c5a7e9f1b30",
    title: "mcp__my server__startup", kind: "other", status: "failed",
    content: [{ type: "content", content: { type: "text", text: "connection refused" } }],
  }
  test("preserves the server and actual startup error", () => {
    expect(CODEX.serversInUpdate?.(failed)).toEqual([
      { name: "my server", attached: false, said: "connection refused" },
    ])
    // A dot in a name is not encoded, so the name is the title's.
    expect(CODEX.serversInUpdate?.({ ...failed, title: "mcp__docs.v2__startup",
      toolCallId: "mcp_startup.docs.v2.0b7e4c52-3f0e-4a8f-9d61-2c5a7e9f1b30" }))
      .toEqual([{ name: "docs.v2", attached: false, said: "connection refused" }])
  })
  test("does not interpret ordinary failed tools, malformed ids, or silence as connection failure", () => {
    for (const update of [null, {}, { ...failed, toolCallId: "ordinary" },
      { ...failed, title: "mcp__my server__read" }, { ...failed, status: "completed" },
      { ...failed, toolCallId: "mcp_startup.my%20server." }, { ...failed, title: "mcp____startup" },
      { ...failed, toolCallId: "mcp_startup.other.0b7e4c52-3f0e-4a8f-9d61-2c5a7e9f1b30" }]) {
      expect(CODEX.serversInUpdate?.(update)).toBeNull()
    }
  })
})

// The e2e agent emits these same adapter fixtures.
import { announced, wrapped } from "./testlib.ts"

test("MCP display reads this adapter's announcement and completion", () => {
  const reply = { id: "order", title: "order cabinets", file: "house.olai", sort: "done" }
  const result = { content: [{ type: "text" as const, text: JSON.stringify(reply) }], structuredContent: reply }
  const frame = { ...announced("olai", "outlines_done", { id: "order" }), name: CODEX.toolNameOf("olai_outlines_done:1") }
  expect(CODEX.mcpCall(frame, ["olai"])).toEqual([{ server: "olai", tool: "outlines_done" }])
  expect(CODEX.mcpCall(frame, ["foreign"])).toEqual([])
  expect(CODEX.mcpCall({ title: "bash", rawInput: { server: "olai", tool: "outlines_done" } }, ["olai"])).toEqual([])
  expect(CODEX.replyIn(wrapped(result).rawOutput)).toEqual(reply)
  expect(CODEX.replyIn("permission denied")).toBeUndefined()
  expect(CODEX.replyIn({ stdout: "foreign tool" })).toBeUndefined()
  expect(CODEX.replyIn(wrapped({ content: [{ type: "text", text: "permission denied" }], isError: true }).rawOutput)).toBeUndefined()
})

test("titles alone never identify an MCP call", () => {
  expect(CODEX.mcpCall({ title: "olai: outlines_done" }, ["olai"])).toEqual([])
  expect(CODEX.mcpCall({ title: "mcp.olai.outlines_done" }, ["olai"])).toEqual([])
  expect(CODEX.mcpCall({ _meta: { is_mcp_tool_call: true }, rawInput: { server: "olai", tool: 7 } }, ["olai"])).toEqual([])
  expect(CODEX.replyIn({ result: { structuredContent: [] } })).toBeUndefined()
})
