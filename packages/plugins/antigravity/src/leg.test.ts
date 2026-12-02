/**
 * THE RULE THAT MUST NOT LOOSEN, over invented frames in the sampled shape.
 *
 * `agy` names an MCP tool `mcp_<server>_<tool>` in a `name` field beside the
 * title (read against `agy` 1.5.19, `./leg.ts`), and its permission request
 * carries that same name and nothing else about the server. olai hands its own
 * tools under jointless names, so the name has ONE reading: the rule answers a
 * name with exactly one `_` after `mcp_` whose server olai handed, and leaves
 * every other name to the person.
 */

import { describe, expect, test } from "bun:test"
import type { PermissionOption } from "@agentclientprotocol/sdk"

import { ANTIGRAVITY, allowedWithoutAsking, mcpCall, reading, toolNameIn } from "./leg.ts"
import { announced, OPTIONS, toolName } from "./testlib.ts"

/** What a conversation hands when the kolu and browsing plugins are on. */
const GIVEN = ["olai", "kolu", "browser"]
const ALLOW_ALL: ReadonlyArray<PermissionOption> = [
  { optionId: "a1", name: "Permit", kind: "allow_once" },
  { optionId: "a2", name: "Permit always", kind: "allow_always" },
  { optionId: "r1", name: "Refuse", kind: "reject_once" },
]
/** The same options with the refusal FIRST, because the rule reads `kind` and
 *  never position. */
const REFUSAL_FIRST: ReadonlyArray<PermissionOption> = [
  { optionId: "r1", name: "Refuse", kind: "reject_once" },
  { optionId: "a1", name: "Permit", kind: "allow_once" },
]

describe("which tool a call is", () => {
  test("the name is read off the frame's `name` field", () => {
    expect(toolNameIn({}, announced("olai", "outlinesRead", { id: "n1" }))).toBe("mcp_olai_outlinesRead")
  })

  test("a frame with only a title is a call nobody named", () => {
    expect(toolNameIn({}, { title: "Run mcp_olai_outlinesRead" })).toBeNull()
    expect(toolNameIn({}, { name: "" })).toBeNull()
    expect(toolNameIn({}, undefined)).toBeNull()
  })

  test("a call id names nothing", () => {
    expect(ANTIGRAVITY.toolNameOf("call_0001")).toBeNull()
  })
})

describe("the one reading of a name", () => {
  test("one underscore after `mcp_` splits into its server and tool", () => {
    expect(reading("mcp_olai_markdownRead")).toEqual({ server: "olai", tool: "markdownRead" })
    expect(reading("mcp_olai_outlines-done")).toEqual({ server: "olai", tool: "outlines-done" })
  })

  test("another underscore, an empty half, or the wrong prefix has no reading", () => {
    for (const name of [
      "mcp_olai_markdown_read",
      "mcp_olai_extra_x",
      "mcp__x",
      "mcp_olai_",
      "mcp_",
      "call_mcp_tool",
      "run_command",
    ]) {
      expect(reading(name)).toBeNull()
    }
  })
})

describe("which of olai's tools a row is (display)", () => {
  test("a handed server's tool under its jointless name, read back for the catalogue", () => {
    expect(mcpCall(announced("olai", "markdownRead", {}), GIVEN)).toEqual([
      { server: "olai", tool: "markdown_read" },
    ])
  })

  test("a stored conversation's ordinary spelling still draws as it did", () => {
    // No session can approve it (the name has two readings); what a person
    // watches a replayed call say should not change.
    expect(mcpCall({ name: "mcp_olai_markdown_read" }, GIVEN)).toEqual([
      { server: "olai", tool: "markdown_read" },
    ])
  })

  test("a server olai did not hand is not ours", () => {
    expect(mcpCall(announced("elsewhere", "outlinesDone", {}), GIVEN)).toEqual([])
  })

  test("the title is never read, even when it spells one of ours", () => {
    expect(mcpCall({ title: toolName("olai", "outlinesDone") }, GIVEN)).toEqual([])
  })
})

describe("which permissions are answered without asking", () => {
  test("olai's own tools under jointless names, by the allow option's id whatever its position", () => {
    for (const name of ["mcp_olai_markdownRead", "mcp_olai_vault-pluginsGuide", "mcp_olai_outlinesDone"]) {
      expect(allowedWithoutAsking(name, GIVEN, ALLOW_ALL)).toBe("a1")
      expect(allowedWithoutAsking(name, GIVEN, REFUSAL_FIRST)).toBe("a1")
      expect(allowedWithoutAsking(name, GIVEN, OPTIONS)).toBe("fake-permit")
    }
  })

  test("a name with another reading is the person's, even when it starts with a handed server", () => {
    for (const name of [
      "mcp_olai_markdown_read",
      "mcp_olai_extra_x",
      "mcp_olai_dot_z",
      "mcp_Olai_Up_w",
      "mcp_kolu_agent_say",
      "mcp_browser_use_run_task",
      "mcp_olai_",
      "mcp__x",
      "mcp__olai__outlines_done",
    ]) {
      expect(allowedWithoutAsking(name, GIVEN, ALLOW_ALL)).toBeNull()
    }
  })

  test("a name whose one reading is a server olai did not hand is the person's", () => {
    expect(allowedWithoutAsking("mcp_elsewhere_x", GIVEN, ALLOW_ALL)).toBeNull()
  })

  test("every handed server is answered, not just olai", () => {
    // The rule covers every server olai hands this conversation; `kolu` is one
    // of them, and its tool half here holds no underscore.
    expect(allowedWithoutAsking("mcp_kolu_open", GIVEN, ALLOW_ALL)).toBe("a1")
  })

  test("every other spelling, a builtin, an unnamed call is the person's", () => {
    for (const other of ["call_mcp_tool", "run_command", "tools.olai.outlinesRead", "olai/outlinesRead", null]) {
      expect(allowedWithoutAsking(other, GIVEN, ALLOW_ALL)).toBeNull()
    }
  })

  test("an own tool with only a refusal offered is the person's", () => {
    const refuseOnly: ReadonlyArray<PermissionOption> = [
      { optionId: "r1", name: "Refuse", kind: "reject_once" },
    ]
    expect(allowedWithoutAsking("mcp_olai_markdownRead", GIVEN, refuseOnly)).toBeNull()
  })
})

describe("the rule over every short spelling", () => {
  /** Every word of length 1 to 3 over the characters a server and a tool may
   *  legally hold, including the joint. */
  const words = (): ReadonlyArray<string> => {
    const all: string[] = []
    const build = (prefix: string): void => {
      if (prefix.length > 0) all.push(prefix)
      if (prefix.length === 3) return
      for (const letter of ["a", "_", "-"]) build(prefix + letter)
    }
    build("")
    return all
  }

  test("an ambiguous name is never read, and every reading names the pair that spelled it", () => {
    const spellers = new Map<string, Array<{ server: string; tool: string }>>()
    for (const server of words()) {
      for (const tool of words()) {
        const name = `mcp_${server}_${tool}`
        const pairs = spellers.get(name) ?? []
        pairs.push({ server, tool })
        spellers.set(name, pairs)
      }
    }
    for (const [name, pairs] of spellers) {
      const read = reading(name)
      if (pairs.length > 1) expect(read).toBeNull()
      else if (read !== null) expect(read).toEqual(pairs[0]!)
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
