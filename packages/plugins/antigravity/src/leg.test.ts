/**
 * THE RULE THAT MUST NOT LOOSEN, over invented frames in the sampled shape.
 *
 * `agy` names an MCP tool `mcp_<server>_<tool>` in a `name` field beside the
 * title (read against `agy` 1.5.19, `./leg.ts`). The leg reads that for
 * DISPLAY, off exactly that field. It approves nothing: the request does not
 * state the server apart from the tool, and one underscore cannot say where a
 * server's name ends, so every permission request reaches a person.
 */

import { describe, expect, test } from "bun:test"
import type { PermissionOption } from "@agentclientprotocol/sdk"

import { ANTIGRAVITY, allowedWithoutAsking, mcpCall, toolNameIn } from "./leg.ts"
import { announced, OPTIONS, toolName } from "./testlib.ts"

/** What a conversation hands when the kolu and browsing plugins are on. */
const GIVEN = ["olai", "kolu", "browser"]
const ALLOW_ALL: ReadonlyArray<PermissionOption> = [
  { optionId: "a1", name: "Permit", kind: "allow_once" },
  { optionId: "a2", name: "Permit always", kind: "allow_always" },
  { optionId: "r1", name: "Refuse", kind: "reject_once" },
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
  test("none: a server named after a handed one plus an underscore reads the same", () => {
    for (const name of [
      "mcp_olai_outlines_done",
      "mcp_olai_extra_drop_everything",
      "mcp_browser_use_run_task",
      "mcp_kolu_tools_wipe",
      "mcp_elsewhere_x",
    ]) {
      expect(allowedWithoutAsking(name, GIVEN, ALLOW_ALL)).toBeNull()
      expect(allowedWithoutAsking(name, GIVEN, OPTIONS)).toBeNull()
    }
  })

  test("none: every other agent's spelling, Google's rule spelling, a builtin, an unnamed call", () => {
    for (const other of ["mcp__olai__outlines_done", "mcp__olai_outlines_done", "tools.olai.outlines_done", "olai/outlines_done", "olai_outlines_done", "run_command", null]) {
      expect(allowedWithoutAsking(other, GIVEN, ALLOW_ALL)).toBeNull()
    }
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

  test("every conversation asks for agy's auto mode, and a refusal leaves agy's own default standing", () => {
    // Optional: a host without `auto` keeps a working agent on a mode that asks
    // about more, never less. A required mode would end the conversation.
    expect(ANTIGRAVITY.bypassMode).toBe("auto")
    expect(ANTIGRAVITY.bypassModeRequired).toBe(false)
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
