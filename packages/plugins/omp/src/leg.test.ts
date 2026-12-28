/**
 * omp's bets, over values — and the fail-safe rule, pinned.
 *
 * The payloads are what omp 19.8.6 actually sends, reduced (`./testlib.ts`): a
 * `bash` call named on its announcement, whose updates carry
 * `rawOutput.details.toolCommands` — one record per command the line ran so
 * far, each an execute or a help, an execute of an MCP tool carrying that
 * tool's own result under `inner` — and whose FINISHED result alone is read;
 * call ids that are the model provider's own; and permission options that
 * lead with an ALLOW.
 *
 * MOST OF THIS FILE IS ABOUT WHAT MUST NOT HAPPEN, deliberately. A reader that
 * recognised a call loosely would relabel somebody's ordinary command as one of
 * olai's tools, and the reading it feeds is the one that draws a reply, an
 * outline and a story — so the near misses are the subject: a line that only
 * asked for help, a line that also ran somebody else's tool, a name that is
 * the prefix with nothing after it. They are cheap as values and expensive to
 * stage.
 */

import type { PermissionOption } from "@agentclientprotocol/sdk"
import { describe, expect, test } from "bun:test"

import { allowedWithoutAsking, OMP } from "./leg.ts"
import { announced, commandFor, executed, finished, helped, live } from "./testlib.ts"

/** The servers a session is handed: olai's own, and an optional one when a
 *  probe answered — called `alpha`, because this package may not spell an
 *  appliance even in a fixture. What is being exercised is the auto-allow
 *  spelling `mcp__<server>_`, and any server name does that.
 *  `given` in `agent.ts` is exactly this list of names. */
const GIVEN = ["olai", "alpha"]

/** omp's own option list for a permission request, in its own order — ALLOW
 *  FIRST, which is the opposite of the Claude adapter's and the reason nothing
 *  here may read "the first option". */
const ASKED: ReadonlyArray<PermissionOption> = [
  { optionId: "allow_once", name: "Allow once", kind: "allow_once" },
  { optionId: "allow_always", name: "Always allow", kind: "allow_always" },
  { optionId: "reject_once", name: "Reject", kind: "reject_once" },
  { optionId: "reject_always", name: "Always reject", kind: "reject_always" },
]

describe("which tool a call is", () => {
  test("is the frame's own name, and the id says nothing", () => {
    // The announcement carries `name`; the id is the model provider's own
    // tool-use id, which names no tool.
    expect(OMP.toolNameIn(undefined, announced("ls"))).toBe("bash")
    expect(OMP.toolNameIn(undefined, { name: "ask", title: "ask" })).toBe("ask")
    expect(OMP.toolNameOf("call-7f3e")).toBeNull()
    expect(OMP.toolNameOf("bash:3")).toBeNull()
  })

  test("is nothing for a frame that does not say it", () => {
    // The updates carry `name: null`, and a permission request's `toolCall`
    // carries none: the client remembers the announcement's answer instead.
    expect(OMP.toolNameIn(undefined, { name: null, title: null })).toBeNull()
    expect(OMP.toolNameIn(undefined, { name: "" })).toBeNull()
    expect(OMP.toolNameIn(undefined, { title: "$ ls" })).toBeNull()
    expect(OMP.toolNameIn(undefined, undefined)).toBeNull()
    // The title is not a name, and neither is a `_meta` corner.
    expect(OMP.toolNameIn({ intent: "bash" }, { title: "bash" })).toBeNull()
  })
})

/** One of olai's answers, as its MCP server publishes it: the data, and the
 *  same object as text. */
const answer = (data: Record<string, unknown>) => ({
  content: [{ type: "text" as const, text: JSON.stringify(data) }],
  structuredContent: data,
})
const reply = { id: "order", title: "order cabinets", file: "house.olai", sort: "done" }

/** A FINISHED `bash` line as the client hands it to the leg: the remembered
 *  name, and the line's final result. */
const bash = (...records: Parameters<typeof finished>[1]) => ({
  name: "bash",
  rawOutput: finished("…", records, "").rawOutput,
})

/** ... and the same line while it still runs: an update with the records so
 *  far. */
const running = (...records: Parameters<typeof live>[1]) => ({
  name: "bash",
  rawOutput: live("…", records, "").rawOutput,
})

describe("an olai call, through the `bash` that ran it", () => {
  test("is named by the execute record the line left", () => {
    expect(OMP.mcpCall(bash(executed("olai", "outlines_done", { id: "order" }, answer(reply))), GIVEN))
      .toEqual([{ server: "olai", tool: "outlines_done" }])
    expect(OMP.mcpCall(bash(executed("alpha", "outlines_read", { id: "order" }, answer(reply))), GIVEN))
      .toEqual([{ server: "alpha", tool: "outlines_read" }])
  })

  test("names every tool a line ran, in order", () => {
    const frame = bash(
      executed("olai", "outlines_read", { id: "order" }, answer(reply)),
      executed("olai", "markdown_read", { id: "notes" }, answer(reply)),
    )
    expect(OMP.mcpCall(frame, GIVEN)).toEqual([
      { server: "olai", tool: "outlines_read" },
      { server: "olai", tool: "markdown_read" },
    ])
  })

  test("is read off the finished line only: a live update names nothing", () => {
    // omp sends an update per command with the records SO FAR, and the client
    // never takes back what a frame recognised — so the first record of a
    // line that goes on to run something else must name nothing.
    const read = executed("olai", "outlines_read", { id: "order" }, answer(reply))
    expect(OMP.mcpCall(running(read), GIVEN)).toEqual([])
    expect(OMP.mcpCall(running(read, executed("olai", "outlines_done", { id: "order" }, answer(reply))), GIVEN))
      .toEqual([])
    // ... and a line the shell moved to the background has not finished, even
    // carrying the finished line's fields.
    const backgrounded = { wallTimeNoticeEmitted: false, toolCommands: [read], async: { state: "running", jobId: "1", type: "bash" } }
    expect(OMP.mcpCall({ name: "bash", rawOutput: { details: backgrounded } }, GIVEN)).toEqual([])
    expect(OMP.mcpCall({ name: "bash", rawOutput: { details: { ...backgrounded, async: { state: "completed" } } } }, GIVEN))
      .toEqual([])
    // A `wallTimeNoticeEmitted` that is not the boolean the source writes is
    // not the mark.
    expect(OMP.mcpCall({ name: "bash", rawOutput: { details: { wallTimeNoticeEmitted: "no", toolCommands: [read] } } }, GIVEN))
      .toEqual([])
  })

  test("the finished line names all of what it ran, or none, whatever the live frames said", () => {
    // The sequence omp sends for `<olai tool>; <a tool command not olai's>`:
    // the live frame names nothing (so nothing is kept), and the finished one
    // names nothing because one record is not ours.
    const read = executed("olai", "outlines_read", { id: "order" }, answer(reply))
    const todo = { tool: "todo", mode: "execute" as const, exitCode: 0 }
    expect([running(read), running(read, todo), bash(read, todo)].map((frame) => OMP.mcpCall(frame, GIVEN)))
      .toEqual([[], [], []])
    // ... and for two of olai's tools, the row is named after both, once.
    const done = executed("olai", "outlines_done", { id: "order" }, answer(reply))
    expect([running(done), running(done, read), bash(done, read)].map((frame) => OMP.mcpCall(frame, GIVEN)))
      .toEqual([[], [], [{ server: "olai", tool: "outlines_done" }, { server: "olai", tool: "outlines_read" }]])
  })

  test("a help record is no call, beside one or alone", () => {
    // `mcp-olai --help; mcp-olai outlines read --id order`: the help printed a
    // usage, and the read is the registry name whatever the shell called it.
    const both = bash(helped("mcp-olai"), executed("olai", "outlines_read", { id: "order" }, answer(reply)))
    expect(OMP.mcpCall(both, GIVEN)).toEqual([{ server: "olai", tool: "outlines_read" }])
    expect(OMP.mcpCall(bash(helped("mcp__olai_outlines_read")), GIVEN)).toEqual([])
    expect(OMP.mcpCall(bash(helped("mcp-olai")), GIVEN)).toEqual([])
  })

  test("one record that is not ours makes the whole line not ours", () => {
    // A foreign server's tool, or one of omp's own commands, in the same line:
    // a row named after the part it recognised would hide the rest.
    const foreign = bash(
      executed("olai", "outlines_read", { id: "order" }, answer(reply)),
      executed("other", "read", {}, answer(reply)),
    )
    expect(OMP.mcpCall(foreign, GIVEN)).toEqual([])
    const builtin = bash(
      executed("olai", "outlines_read", { id: "order" }, answer(reply)),
      { tool: "todo", mode: "execute", exitCode: 0 },
    )
    expect(OMP.mcpCall(builtin, GIVEN)).toEqual([])
  })

  test("a list it cannot read in full names nothing", () => {
    const ours = executed("olai", "outlines_read", { id: "order" }, answer(reply))
    for (const odd of [{ tool: 7, mode: "execute" }, { tool: "mcp__olai_x", mode: "run" }, "mcp__olai_x", null]) {
      const frame = { name: "bash", rawOutput: { details: { wallTimeNoticeEmitted: false, toolCommands: [ours, odd] } } }
      expect(OMP.mcpCall(frame, GIVEN)).toEqual([])
    }
    expect(OMP.mcpCall({ name: "bash", rawOutput: { details: { wallTimeNoticeEmitted: false, toolCommands: "many" } } }, GIVEN))
      .toEqual([])
  })

  test("the announcement, and a plain command, name nothing", () => {
    // No records yet: the client keeps whatever a later frame recognises.
    const line = commandFor("olai", "outlines_read", { id: "order" })
    expect(OMP.mcpCall({ ...announced(line) }, GIVEN)).toEqual([])
    // A plain command's finished result carries no `toolCommands` at all.
    expect(OMP.mcpCall({ name: "bash", rawOutput: finished("ls", [], "notes.md\n").rawOutput }, GIVEN)).toEqual([])
  })

  test("never reads the command text, whatever it says", () => {
    // The title and the command are the model's words: a line that only typed
    // a tool's name ran nothing, and one that mixed a tool with plain shell is
    // named by the record alone.
    const typed = { ...announced("echo mcp__olai_outlines_done"), rawOutput: finished("…", [], "").rawOutput }
    expect(OMP.mcpCall(typed, GIVEN)).toEqual([])
    const mixed = {
      ...announced("mcp__olai_outlines_read --id order && echo ok"),
      ...bash(executed("olai", "outlines_read", { id: "order" }, answer(reply))),
    }
    expect(OMP.mcpCall(mixed, GIVEN)).toEqual([{ server: "olai", tool: "outlines_read" }])
  })

  test("... and by its own name when the session dispatches it top-level", () => {
    // The `tools.commands: false` shape: the call IS the minted name, which is
    // the shared rule, spelled once in `@kolu/acp/engine`.
    expect(OMP.mcpCall({ name: "mcp__olai_outlines_read", rawInput: { id: "order" } }, GIVEN))
      .toEqual([{ server: "olai", tool: "outlines_read" }])
  })

  test("and NOTHING else is — these are the near misses that must stay misses", () => {
    // A server we were never given, by either road.
    expect(OMP.mcpCall(bash(executed("other", "read", {}, answer(reply))), GIVEN)).toEqual([])
    expect(OMP.mcpCall({ name: "mcp__other_read" }, GIVEN)).toEqual([])
    // The prefix with NOTHING after it.
    expect(OMP.mcpCall(bash({ tool: "mcp__olai_", mode: "execute", exitCode: 0 }), GIVEN)).toEqual([])
    expect(OMP.mcpCall({ name: "mcp__olai_" }, GIVEN)).toEqual([])
    // A name that merely CONTAINS one of ours, and a longer server-shaped one.
    expect(OMP.mcpCall(bash({ tool: "x_mcp__olai_read", mode: "execute", exitCode: 0 }), GIVEN)).toEqual([])
    expect(OMP.mcpCall({ name: "elsewhere_mcp__olai_read" }, GIVEN)).toEqual([])
    expect(OMP.mcpCall({ name: "mcp__olaix_read" }, GIVEN)).toEqual([])
    // Records on a call that is not a `bash` are not this wire's.
    expect(OMP.mcpCall({ name: "eval", rawOutput: bash(executed("olai", "outlines_read", {}, answer(reply))).rawOutput }, GIVEN))
      .toEqual([])
    // With no servers handed over, nothing is ours.
    expect(OMP.mcpCall(bash(executed("olai", "outlines_done", {}, answer(reply))), [])).toEqual([])
  })
})

describe("what an olai call answered", () => {
  test("is the record's own data, where the tool returned it", () => {
    // `inner.structuredContent` is the data; the text beside it is the same
    // object serialized, and is not read when the data is there.
    const data = { ...answer(reply), content: [{ type: "text" as const, text: "{\"id\":\"other\"}" }] }
    expect(OMP.replyIn(bash(executed("olai", "outlines_done", { id: "order" }, data)).rawOutput)).toEqual(reply)
  })

  test("falls back to the text where there is no data that is a record", () => {
    const text = { content: [{ type: "text" as const, text: JSON.stringify(reply) }] }
    expect(OMP.replyIn(bash(executed("olai", "outlines_done", { id: "order" }, text)).rawOutput)).toEqual(reply)
    const listed = { ...text, structuredContent: [1, 2] as unknown as Record<string, unknown> }
    expect(OMP.replyIn(bash(executed("olai", "outlines_done", { id: "order" }, listed)).rawOutput)).toEqual(reply)
  })

  test("is nothing while the line runs", () => {
    expect(OMP.replyIn(running(executed("olai", "outlines_done", { id: "order" }, answer(reply))).rawOutput))
      .toBeUndefined()
  })

  test("is read from the one execute record's own content", () => {
    expect(OMP.replyIn(bash(executed("olai", "outlines_done", { id: "order" }, answer(reply))).rawOutput))
      .toEqual(reply)
    // A help beside it changes nothing: it answered nobody.
    const helpedFirst = bash(helped("mcp-olai"), executed("olai", "outlines_read", { id: "order" }, answer(reply)))
    expect(OMP.replyIn(helpedFirst.rawOutput)).toEqual(reply)
  })

  test("is nothing for a line that ran two tools, or none", () => {
    // Two answers, and which one a row should draw is not said.
    const two = bash(
      executed("olai", "outlines_read", { id: "order" }, answer(reply)),
      executed("olai", "markdown_read", { id: "notes" }, answer({ text: "notes" })),
    )
    expect(OMP.replyIn(two.rawOutput)).toBeUndefined()
    expect(OMP.replyIn(bash(helped("mcp-olai")).rawOutput)).toBeUndefined()
  })

  test("keeps the story an olai refusal tells", () => {
    const refused = {
      isError: true,
      content: [{ type: "text" as const, text: "surface-mcp: `mail_archive` was refused (usage): this thread is not in you@gmail.com" }],
    }
    expect(OMP.replyIn(bash(executed("olai", "mail_archive", {}, refused)).rawOutput))
      .toEqual({ kind: "usage", reason: "this thread is not in you@gmail.com" })
  })

  test("... and from a top-level completion, which nests it one level up", () => {
    // The `tools.commands: false` shape: no records, the tool's own blocks on
    // the result's details.
    const output = { content: [{ type: "text", text: JSON.stringify(reply) }], details: { rawContent: answer(reply).content } }
    expect(OMP.replyIn(output)).toEqual(reply)
  })

  test("is nothing at all for prose, a foreign tool, or anything unparseable", () => {
    const prose = { content: [{ type: "text" as const, text: "permission denied" }] }
    expect(OMP.replyIn(bash(executed("olai", "outlines_read", {}, prose)).rawOutput)).toBeUndefined()
    // A plain command's output, which is the shell's business.
    expect(OMP.replyIn({ content: [{ type: "text", text: "notes.md\n" }], details: { wallTimeMs: 6 } })).toBeUndefined()
    expect(OMP.replyIn("permission denied")).toBeUndefined()
    expect(OMP.replyIn(null)).toBeUndefined()
    expect(OMP.replyIn(bash({ tool: "mcp__olai_x", mode: "execute", exitCode: 0, inner: { rawContent: [] } }).rawOutput))
      .toBeUndefined()
    expect(OMP.replyIn(bash({ tool: "mcp__olai_x", mode: "execute", exitCode: 0, inner: { rawContent: [{ type: "image", data: "…" }] } }).rawOutput))
      .toBeUndefined()
    // JSON that is not an object is not a reply either: a row draws a record.
    expect(OMP.replyIn({ details: { rawContent: [{ type: "text", text: "[1,2,3]" }] } })).toBeUndefined()
  })
})

describe("which permissions are answered without asking", () => {
  test("a tool of a server we handed this session is allowed", () => {
    expect(allowedWithoutAsking("mcp__olai_outlines_done", GIVEN, ASKED)).toBe("allow_once")
    expect(allowedWithoutAsking("mcp__alpha_terminal_open", GIVEN, ASKED)).toBe("allow_once")
  })

  test("and NOTHING else is — this is the line that must never widen", () => {
    expect(allowedWithoutAsking("mcp__other_read", GIVEN, ASKED)).toBeNull()
    // Not ours at all — the bare server name, another engine's spelling, and
    // this wire's own mint with the separator doubled.
    expect(allowedWithoutAsking("olai", GIVEN, ASKED)).toBeNull()
    expect(allowedWithoutAsking("olai_outlines_done", GIVEN, ASKED)).toBeNull()
    // The OTHER engines' spellings, which this wire has never sent.
    expect(allowedWithoutAsking("olai_read", GIVEN, ASKED)).toBeNull()
    // A LONGER server-shaped name. This is the case that would slip through if
    // the match ever widened to the bare server name, which is the likeliest
    // way somebody would try to simplify this rule.
    expect(allowedWithoutAsking("mcp__olaix_read", GIVEN, ASKED)).toBeNull()
    // An ordinary builtin — and `bash`, which is the name a request about one
    // of olai's tools run as a command arrives under: a person's question.
    expect(allowedWithoutAsking("bash", GIVEN, ASKED)).toBeNull()
    expect(allowedWithoutAsking("edit", GIVEN, ASKED)).toBeNull()
    expect(allowedWithoutAsking("write", GIVEN, ASKED)).toBeNull()
  })

  test("a call nobody named is a call a person is asked about", () => {
    expect(allowedWithoutAsking(null, GIVEN, ASKED)).toBeNull()
  })

  test("with no servers handed over, nothing is ours", () => {
    expect(allowedWithoutAsking("mcp__olai_outlines_done", [], ASKED)).toBeNull()
  })

  test("the option is chosen by its KIND, not by its place in the list", () => {
    // omp leads with an allow and the Claude adapter leads with the refusal;
    // one rule, read off `kind`, is right on both wires.
    const refusalFirst: ReadonlyArray<PermissionOption> = [
      { optionId: "no", name: "Reject", kind: "reject_once" },
      { optionId: "yes", name: "Allow", kind: "allow_always" },
    ]
    expect(allowedWithoutAsking("mcp__olai_outlines_add", GIVEN, refusalFirst)).toBe("yes")
  })

  test("one of ours with no allow offered at all is still a person's", () => {
    const refusalsOnly: ReadonlyArray<PermissionOption> = [
      { optionId: "no", name: "Reject", kind: "reject_once" },
    ]
    expect(allowedWithoutAsking("mcp__olai_outlines_add", GIVEN, refusalsOnly)).toBeNull()
  })
})

describe("a question it asks", () => {
  test("is a form when the call is omp's `ask`, and nothing else is", () => {
    expect(OMP.asksThroughForm?.("ask")).toBe(true)
    // Every other call is drawn: a call hidden for looking like a question is
    // a transcript that lies about what the agent did.
    expect(OMP.asksThroughForm?.("bash")).toBe(false)
    expect(OMP.asksThroughForm?.("Ask")).toBe(false)
    expect(OMP.asksThroughForm?.("AskUserQuestion")).toBe(false)
    expect(OMP.asksThroughForm?.("mcp__olai_ask")).toBe(false)
  })
})

describe("a message sent while it works", () => {
  const steering = OMP.steering!

  test("is steered through omp's own extension, with nothing on the request", () => {
    expect(steering.method).toBe("_session/steering")
    expect(steering.meta).toBeUndefined()
  })

  test("is advertised only by the handshake's own `_meta.steering.supported: true`", () => {
    expect(steering.advertised({ protocolVersion: 1, _meta: { steering: { supported: true } } })).toBe(true)
    // Anything else is an agent that did not claim it: no gesture is drawn.
    expect(steering.advertised({ _meta: { steering: { supported: "yes" } } })).toBe(false)
    expect(steering.advertised({ _meta: { steering: true } })).toBe(false)
    expect(steering.advertised({ agentCapabilities: { _meta: { steering: { supported: true } } } })).toBe(false)
    expect(steering.advertised({})).toBe(false)
    expect(steering.advertised(undefined)).toBe(false)
  })

  test("went into the running turn only when omp says `injected`", () => {
    expect(steering.taken({ outcome: "injected", queue: "steering" })).toBe(true)
    // An idle session's answer, a failure, and anything unknown are not taken.
    expect(steering.taken({ outcome: "promptRequired", queue: "steering" })).toBe(false)
    expect(steering.taken({ outcome: "failed", queue: "steering", reason: "aborted" })).toBe(false)
    expect(steering.taken({ outcome: "queued" })).toBe(false)
    expect(steering.taken(null)).toBe(false)
    expect(steering.taken("injected")).toBe(false)
  })

  test("said no turn was running only when omp answers `promptRequired`, which carries no reason", () => {
    const noTurn = steering.noTurn!
    expect(noTurn({ outcome: "promptRequired", queue: "steering" })).toBe(true)
    // A failure and anything unknown leave the words on their row: omp keeps
    // no queue, and a prompt sent while its turn runs cancels that turn.
    expect(noTurn({ outcome: "failed", queue: "steering", reason: "aborted" })).toBe(false)
    for (const outcome of ["injected", "startedNewTurn", "queued"]) expect(noTurn({ outcome })).toBe(false)
    for (const answered of [null, "promptRequired"]) expect(noTurn(answered)).toBe(false)
  })
})

describe("what omp does not do", () => {
  test("carries no attribution, so nothing is drawn in a subagent's name", () => {
    expect(OMP.parentToolUse({ claudeCode: { parentToolUseId: "toolu_1" } })).toBeNull()
    expect(OMP.spawned({ claudeCode: { subagent: true } }, { subagent_type: "Explore" })).toBeNull()
    expect(OMP.backgroundTask({ claudeCode: { task: "monitor" } })).toBeNull()
    expect(OMP.taskNotification("<task-notification>x</task-notification>", null)).toBeNull()
  })

  test("has no bypass mode to ask for", () => {
    // `bypassPermissions` is refused with `-32603`, so olai never asks.
    expect(OMP.bypassMode).toBeNull()
  })

  test("does NOT hold a message sent while it is busy", () => {
    // omp's `prompt()` cancels the running turn when a second prompt arrives,
    // and no handshake claim moves that: a busy send goes through steering.
    expect(OMP.queues({ agentCapabilities: { promptQueueing: true } })).toBe(false)
    expect(OMP.queues(undefined)).toBe(false)
  })

  test("forwards no messages of its own", () => {
    expect(OMP.rawMessages).toBeNull()
    // A server that fails to connect is said as an ordinary message, in omp's
    // own words, and there is no per-server report to read anywhere.
    expect(OMP.serversInUpdate).toBeUndefined()
  })

  test("says how long a stored conversation is, and nothing about succession", () => {
    // omp's `_meta` corner is a real count — unlike the legs that infer one —
    // and no `/clear`-shaped pair, which is one adapter's patch and not a fact
    // this wire has ever carried.
    expect(OMP.listedIn({ messageCount: 7, size: 10240 })).toEqual({ messageCount: 7, supersededBy: null })
    // A corner that is not there is a question the agent did not answer: the
    // picker draws nothing rather than a zero.
    expect(OMP.listedIn(undefined)).toBeNull()
    expect(OMP.listedIn(null)).toBeNull()
    expect(OMP.listedIn({ size: 10240 })).toEqual({ messageCount: null, supersededBy: null })
    expect(OMP.listedIn({ messageCount: "many" })).toEqual({ messageCount: null, supersededBy: null })
  })

  test("does not double a prologue as utterance", () => {
    // What an open sends is `available_commands_update` and a
    // `session_info_update` about the session — never the session's own words
    // arriving twice, so nothing is ever dropped from the transcript.
    expect(OMP.prologueIn({ _meta: { piAcp: { startupInfo: "omp v19.8.6" } } })).toBeNull()
  })

  test("advertises no terminal-output extension the wire does not write", () => {
    // The corner this field names (`_meta.terminal_info` / `terminal_output` /
    // `terminal_exit`) is an extension pi's adapter writes; nothing in omp's
    // ACP mapper stamps it. Declaring it would make `olai-plugin-chat`'s
    // `agent.ts` promise `_meta.terminal_output: true` to an agent that will
    // never answer it. The commands ARE drawn — through the client-owned
    // terminals `terminal: true` buys, which needs no leg saying anything.
    expect(OMP.terminalOutput).toBeUndefined()
  })

  test("reads the model picker exactly, because its values ARE the ids", () => {
    expect(OMP.models).toEqual({ config: "model", nameIn: expect.any(Function) })
    const labels = new Map([["litellm/kimi-k3", "Kimi K3"]])
    expect(OMP.models?.nameIn(labels, "litellm/kimi-k3")).toBe("Kimi K3")
    expect(OMP.models?.nameIn(labels, "openai/gpt-5")).toBeNull()
  })
})

