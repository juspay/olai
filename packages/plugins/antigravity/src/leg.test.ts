/**
 * THE RULE THAT MUST NOT LOOSEN, over invented frames in the recorded shapes.
 *
 * ON DEMAND (`agy` 1.6.4, recorded): every MCP tool is called through the
 * builtin `call_mcp_tool`, whose `rawInput` names `ServerName` and `ToolName`
 * apart; the rule answers a call whose server olai handed, and leaves every
 * other call — and every frame that does not say both — to the person.
 *
 * UP FRONT (last recorded on `agy` 1.5.19, still documented by Google): the
 * tool is named `mcp_<server>_<tool>` and nothing else says the server. olai
 * hands its own tools under jointless names, so the name has ONE reading: the
 * rule answers a name with exactly one `_` after `mcp_` whose server olai
 * handed, and leaves every other name to the person.
 */

import { describe, expect, test } from "bun:test"
import type { PermissionOption } from "@agentclientprotocol/sdk"

import { ANTIGRAVITY, allowedWithoutAsking, calledOnDemand, mcpCall, reading, toolCalled, toolNameIn } from "./leg.ts"
import { completed, ESCALATED, LOOKUP_DIR, lookedUp, lookup, onDemand, OPTIONS, upFront, upFrontName } from "./testlib.ts"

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

/** The `{ title, rawInput, _meta }` kolu hands `allowedWithoutAsking` out of a
 *  permission request's `toolCall`. The request's own `_meta` sits beside the
 *  `toolCall`, not in it; staging it here too says it is never what decides. */
const asking = (frame: { title: string; rawInput: unknown }) => ({
  title: frame.title,
  rawInput: frame.rawInput,
  _meta: ESCALATED,
})

/** The session's directory, for a lookup's relative title. */
const CWD = "/home/someone/house"

describe("which tool a call is", () => {
  test("the name is read off the frame's `name` field", () => {
    expect(toolNameIn({}, onDemand("olai", "outlinesDone", { id: "n1" }))).toBe("call_mcp_tool")
    expect(toolNameIn({}, upFront("olai", "outlinesRead", { id: "n1" }))).toBe("mcp_olai_outlinesRead")
  })

  test("a frame with only a title is a call nobody named", () => {
    expect(toolNameIn({}, { title: "MCP Tool outlinesDone" })).toBeNull()
    expect(toolNameIn({}, { title: "Run mcp_olai_outlinesRead" })).toBeNull()
    expect(toolNameIn({}, { name: "" })).toBeNull()
    expect(toolNameIn({}, undefined)).toBeNull()
  })

  test("a call id names nothing", () => {
    expect(ANTIGRAVITY.toolNameOf("call_0001")).toBeNull()
  })
})

describe("what an on-demand call names", () => {
  test("server and tool are read apart, off `rawInput`", () => {
    const frame = onDemand("olai", "outlinesDone", { id: "n1" })
    expect(calledOnDemand(frame.rawInput)).toEqual({ server: "olai", tool: "outlinesDone" })
  })

  test("a missing, empty or non-string server or tool, or an input that is not an object, is read as nothing", () => {
    for (const rawInput of [
      onDemand(undefined, "outlinesDone", {}).rawInput,
      { Arguments: {}, ServerName: "olai" },
      { Arguments: {}, ServerName: "", ToolName: "outlinesDone" },
      { Arguments: {}, ServerName: "olai", ToolName: "" },
      { Arguments: {}, ServerName: 7, ToolName: "outlinesDone" },
      { Arguments: {}, ServerName: "olai", ToolName: ["outlinesDone"] },
      { Arguments: {}, ServerName: { name: "olai" }, ToolName: "outlinesDone" },
      ["olai", "outlinesDone"],
      "olai outlinesDone",
      null,
      undefined,
    ]) {
      expect(calledOnDemand(rawInput)).toBeNull()
    }
  })
})

describe("which server and tool a call names, either way", () => {
  test("`call_mcp_tool` is read by its input", () => {
    const frame = onDemand("olai", "outlinesDone", { id: "n1" })
    expect(toolCalled(frame.name, frame.rawInput)).toEqual({ server: "olai", tool: "outlinesDone" })
  })

  test("any other name is read by itself, whatever its input says", () => {
    const { rawInput } = onDemand("elsewhere", "outlinesDone", {})
    expect(toolCalled("mcp_olai_outlinesDone", rawInput)).toEqual({ server: "olai", tool: "outlinesDone" })
    for (const name of ["read_file", "call_mcp_tools", "Call_mcp_tool", "mcp_olai_outlines_done", "", null, undefined]) {
      expect(toolCalled(name, rawInput)).toBeNull()
    }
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
  test("olai's tool called on demand, read back to its catalogue name", () => {
    expect(mcpCall(onDemand("olai", "outlinesDone", { id: "n1" }), GIVEN)).toEqual([
      { server: "olai", tool: "outlines_done" },
    ])
  })

  test("every handed server's tool called on demand is recognised, not only olai's", () => {
    expect(mcpCall(onDemand("kolu", "agentSay", {}), GIVEN)).toEqual([{ server: "kolu", tool: "agent_say" }])
    expect(mcpCall(onDemand("browser", "open", {}), GIVEN)).toEqual([{ server: "browser", tool: "open" }])
  })

  test("an on-demand call of a server olai did not hand, or that states no server, is not ours", () => {
    expect(mcpCall(onDemand("elsewhere", "outlinesDone", {}), GIVEN)).toEqual([])
    expect(mcpCall(onDemand(undefined, "outlinesDone", {}), GIVEN)).toEqual([])
    expect(mcpCall({ name: "call_mcp_tool", rawInput: "olai" }, GIVEN)).toEqual([])
  })

  test("a title spelling one of ours over a foreign `ServerName` is not ours", () => {
    const frame = { ...onDemand("elsewhere", "outlinesDone", {}), title: `MCP Tool ${upFrontName("olai", "outlinesDone")}` }
    expect(mcpCall(frame, GIVEN)).toEqual([])
  })

  test("a lookup of a tool's description is a file read, not ours", () => {
    expect(mcpCall(lookup(`${LOOKUP_DIR}/olai/outlinesDone.json`, CWD), GIVEN)).toEqual([])
    expect(mcpCall(lookup(`${LOOKUP_DIR}/olai/instructions.md`, CWD), GIVEN)).toEqual([])
  })

  test("a handed server's tool under its jointless name, read back for the catalogue", () => {
    expect(mcpCall(upFront("olai", "markdownRead", {}), GIVEN)).toEqual([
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
    expect(mcpCall(upFront("elsewhere", "outlinesDone", {}), GIVEN)).toEqual([])
  })

  test("the title is never read, even when it spells one of ours", () => {
    expect(mcpCall({ title: upFrontName("olai", "outlinesDone") }, GIVEN)).toEqual([])
  })
})

describe("which on-demand calls are answered without asking", () => {
  const allow = (frame: { name: string; title: string; rawInput: unknown }, options: ReadonlyArray<PermissionOption> = ALLOW_ALL) =>
    allowedWithoutAsking(toolNameIn({}, frame), GIVEN, options, asking(frame))

  test("olai's own tool, by the allow option's id wherever it sits in the list", () => {
    const frame = onDemand("olai", "outlinesDone", { id: "n1" })
    expect(allow(frame)).toBe("a1")
    expect(allow(frame, REFUSAL_FIRST)).toBe("a1")
    expect(allow(frame, OPTIONS)).toBe("allow")
  })

  test("every handed server is answered, not only olai", () => {
    expect(allow(onDemand("kolu", "agentSay", {}))).toBe("a1")
    expect(allow(onDemand("browser", "open", {}))).toBe("a1")
  })

  test("a server olai did not hand is the person's", () => {
    expect(allow(onDemand("elsewhere", "outlinesDone", {}))).toBeNull()
    expect(allow(onDemand("olai_outlines", "done", {}))).toBeNull()
    expect(allow(onDemand("Olai", "outlinesDone", {}))).toBeNull()
  })

  test("a call that states no server or tool, or whose input is no object, is the person's", () => {
    for (const rawInput of [
      onDemand(undefined, "outlinesDone", {}).rawInput,
      { Arguments: {}, ServerName: "olai" },
      { Arguments: {}, ServerName: "", ToolName: "outlinesDone" },
      { Arguments: {}, ServerName: "olai", ToolName: "" },
      { Arguments: {}, ServerName: 1, ToolName: "outlinesDone" },
      { Arguments: {}, ServerName: "olai", ToolName: null },
      ["olai", "outlinesDone"],
      "olai",
      null,
    ]) {
      expect(allowedWithoutAsking("call_mcp_tool", GIVEN, ALLOW_ALL, { title: "MCP Tool outlinesDone", rawInput })).toBeNull()
    }
  })

  test("a request handed without its tool call is the person's", () => {
    expect(allowedWithoutAsking("call_mcp_tool", GIVEN, ALLOW_ALL)).toBeNull()
  })

  test("only a refusal offered is the person's", () => {
    const refuseOnly: ReadonlyArray<PermissionOption> = [{ optionId: "deny", name: "Deny", kind: "reject_once" }]
    expect(allow(onDemand("olai", "outlinesDone", {}), refuseOnly)).toBeNull()
  })

  test("a title spelling one of ours over a foreign `ServerName` is the person's", () => {
    const frame = { ...onDemand("elsewhere", "outlinesDone", {}), title: `MCP Tool ${upFrontName("olai", "outlinesDone")}` }
    expect(allow(frame)).toBeNull()
  })

  test("an on-demand input under any other name is the person's", () => {
    const { rawInput } = onDemand("olai", "outlinesDone", {})
    for (const name of ["execute", "read_file", "run_command", "mcp_olai", null]) {
      expect(allowedWithoutAsking(name, GIVEN, ALLOW_ALL, { title: "MCP Tool outlinesDone", rawInput })).toBeNull()
    }
  })

  test("a lookup of a tool's description is the person's, if it ever asks", () => {
    const frame = lookup(`${LOOKUP_DIR}/olai/outlinesDone.json`, CWD)
    expect(allowedWithoutAsking(toolNameIn({}, frame), GIVEN, ALLOW_ALL, asking(frame))).toBeNull()
  })
})

describe("which up-front calls are answered without asking", () => {
  test("olai's own tools under jointless names, by the allow option's id whatever its position", () => {
    for (const name of ["mcp_olai_markdownRead", "mcp_olai_vault-pluginsGuide", "mcp_olai_outlinesDone"]) {
      expect(allowedWithoutAsking(name, GIVEN, ALLOW_ALL)).toBe("a1")
      expect(allowedWithoutAsking(name, GIVEN, REFUSAL_FIRST)).toBe("a1")
      expect(allowedWithoutAsking(name, GIVEN, OPTIONS)).toBe("allow")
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

  test("an olai tool's answer is read out of the completion's text", () => {
    const answer = { id: "n1", summary: "done: an invented node", did: "outlines_done" }
    const { rawOutput, content } = completed({ content: [{ type: "text", text: JSON.stringify(answer, null, 2) }] })
    expect(ANTIGRAVITY.replyIn(rawOutput, content)).toEqual(answer)
  })

  test("a lookup's text, a JSON array or string, or an output that is not a string draws no reply", () => {
    const { rawOutput, content } = lookedUp(JSON.stringify({ name: "outlinesDone" }, null, 2))
    expect(ANTIGRAVITY.replyIn(rawOutput, content)).toBeUndefined()
    for (const output of ["some text", "[{\"a\":1}]", "\"a\"", "1", "null", "", { a: 1 }, [{ a: 1 }], null, undefined]) {
      expect(ANTIGRAVITY.replyIn(output, [{ type: "content", content: { type: "text", text: "{\"a\":1}" } }])).toBeUndefined()
    }
  })

  test("the header's model is the `model` option's own label, read exactly", () => {
    const models = ANTIGRAVITY.models
    expect(models?.config).toBe("model")
    const labels = new Map([["invented-model-a", "Invented Model A"]])
    expect(models?.nameIn(labels, "invented-model-a")).toBe("Invented Model A")
    expect(models?.nameIn(labels, "invented-model-b")).toBeNull()
  })
})
