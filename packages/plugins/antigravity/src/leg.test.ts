/**
 * THE RULE THAT MUST NOT LOOSEN, over invented frames in the sampled shape.
 *
 * `agy` names an MCP tool `mcp_<server>_<tool>` in a `name` field beside the
 * title (read against `agy` 1.5.19, `./leg.ts`). What is held here is that the
 * leg recognises exactly that, off exactly that field, for exactly the servers
 * olai handed — and that every other spelling, a server olai did not hand, a
 * request with nothing to allow, and an unnamed call all reach a person.
 */

import { describe, expect, test } from "bun:test"
import type { PermissionOption } from "@agentclientprotocol/sdk"

import { ANTIGRAVITY, allowedWithoutAsking, mcpCall, toolNameIn } from "./leg.ts"
import { announced, OPTIONS, toolName } from "./testlib.ts"

const GIVEN = ["olai"]
const ALLOW_ALL: ReadonlyArray<PermissionOption> = [
  { optionId: "a1", name: "Permit", kind: "allow_once" },
  { optionId: "a2", name: "Permit always", kind: "allow_always" },
  { optionId: "r1", name: "Refuse", kind: "reject_once" },
]
const REFUSE_ONLY: ReadonlyArray<PermissionOption> = [
  { optionId: "r1", name: "Refuse", kind: "reject_once" },
  { optionId: "r2", name: "Refuse always", kind: "reject_always" },
]

describe("which tool a call is", () => {
  test("the name is read off the frame's `name` field", () => {
    expect(toolNameIn({}, announced("olai", "outlines_read", { id: "n1" }))).toBe("mcp_olai_outlines_read")
  })

  test("a frame with only a title is a call nobody named", () => {
    expect(toolNameIn({}, { title: "Run mcp_olai_outlines_read" })).toBeNull()
    expect(toolNameIn({}, { name: "" })).toBeNull()
    expect(toolNameIn({}, undefined)).toBeNull()
  })

  test("a call id names nothing", () => {
    expect(ANTIGRAVITY.toolNameOf("call_0001")).toBeNull()
  })
})

describe("which of olai's tools a row is (display)", () => {
  test("a handed server's tool, off the name", () => {
    expect(mcpCall(announced("olai", "outlines_done", { id: "n1" }), GIVEN)).toEqual([
      { server: "olai", tool: "outlines_done" },
    ])
  })

  test("a server olai did not hand is not ours", () => {
    expect(mcpCall(announced("elsewhere", "outlines_done", {}), GIVEN)).toEqual([])
  })

  test("the title is never read, even when it spells one of ours", () => {
    expect(mcpCall({ title: toolName("olai", "outlines_done") }, GIVEN)).toEqual([])
  })
})

describe("which permissions are answered without asking", () => {
  test("the sampled spelling of a handed server's tool is allowed, by the option's kind", () => {
    // Allow-first and reject-first lists alike: chosen by `kind`, never by place.
    expect(allowedWithoutAsking(toolName("olai", "outlines_done"), GIVEN, OPTIONS)).toBe("fake-permit")
    expect(allowedWithoutAsking(toolName("olai", "outlines_done"), GIVEN, [...ALLOW_ALL].reverse())).toBe("a2")
  })

  test("the same spelling for a server olai did not hand reaches a person", () => {
    expect(allowedWithoutAsking(toolName("elsewhere", "outlines_done"), GIVEN, ALLOW_ALL)).toBeNull()
  })

  test("every other agent's spelling, and Google's rule spelling, reaches a person", () => {
    for (const other of ["mcp__olai__outlines_done", "mcp__olai_outlines_done", "tools.olai.outlines_done", "olai/outlines_done", "olai_outlines_done"]) {
      expect(allowedWithoutAsking(other, GIVEN, ALLOW_ALL)).toBeNull()
    }
  })

  test("a builtin of agy's own reaches a person", () => {
    expect(allowedWithoutAsking("run_command", GIVEN, ALLOW_ALL)).toBeNull()
  })

  test("a request that offers nothing to allow reaches a person", () => {
    expect(allowedWithoutAsking(toolName("olai", "outlines_done"), GIVEN, REFUSE_ONLY)).toBeNull()
  })

  test("an unnamed call reaches a person", () => {
    expect(allowedWithoutAsking(null, GIVEN, ALLOW_ALL)).toBeNull()
  })

  test("with no server handed, nothing is ours", () => {
    expect(allowedWithoutAsking(toolName("olai", "outlines_done"), [], ALLOW_ALL)).toBeNull()
  })
})

describe("what the leg promises a person", () => {
  test("a mid-turn message is never promised a place in a queue, whatever the handshake says", () => {
    expect(ANTIGRAVITY.queues({ agentCapabilities: { _meta: { queue: { supported: true } } }, _meta: { queue: true } })).toBe(false)
    expect(ANTIGRAVITY.steering).toBeNull()
  })

  test("sign-in is a command run by hand: agy acp --login", () => {
    expect(ANTIGRAVITY.terminalAuth).toEqual({ byHand: ["acp", "--login"] })
  })

  test("a completed call carries no structured reply to draw", () => {
    expect(ANTIGRAVITY.replyIn("some text", [{ type: "content", content: { type: "text", text: "{\"a\":1}" } }])).toBeUndefined()
  })

  test("the header's model is the `model` option's own label, read exactly", () => {
    const models = ANTIGRAVITY.models
    expect(models?.config).toBe("model")
    const labels = new Map([["invented-model-a", "Invented Model A"]])
    expect(models?.nameIn(labels, "invented-model-a")).toBe("Invented Model A")
    expect(models?.nameIn(labels, "invented-model-b")).toBeNull()
  })
})
