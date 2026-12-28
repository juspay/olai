import { refusalIn } from "@olai/surface"
/**
 * What OH-MY-PI means by what it sends — the fifth leg (`@kolu/acp/engine`'s
 * `Leg`).
 *
 * Every reading here was recorded live against **omp 19.8.6** — the copy
 * agent-distro published on 2026-12-26 — running `omp --approval-mode yolo
 * acp` with the client capabilities olai really sends: the handshake,
 * `session/new`, `session/list`, `session/set_mode`, `_session/steering` idle
 * and mid-turn, a server nothing listens on, and turns through a stub `olai`
 * MCP server of three tools and of fourteen. What was READ from omp's source at
 * tag `v19.8.6` rather than recorded is marked so where it is used.
 *
 * It is plain ACP over stdio and most of it needs nothing said: the sessions,
 * the permission round trip and the model picker are the protocol's own. The
 * terminals are the protocol's too, on the CLIENT'S side: because olai
 * advertises `terminal: true`, an ordinary command is run through
 * `terminal/create` and the call's first update carries a `{ type: "terminal",
 * terminalId }` block, so the output a person watches is olai's own process.
 * omp writes none of the `_meta.terminal_*` corner pi's adapter writes, so this
 * leg declares no `terminalOutput`.
 *
 * THREE THINGS ARE NOT, and they are this file:
 *
 *   - **olai's MCP tools RIDE omp's OWN `bash`.** With omp's default
 *     `tools.commands` on, an MCP tool is a command of omp's embedded shell
 *     named `mcp__<server>_<tool>` — or, for a server of more than twelve tools,
 *     a sub-command of one `mcp-<server>` command. A call of ours is therefore a
 *     `bash` call whose command names the tool:
 *     `tool_call { name: "bash", title: "$ mcp__olai_outlines_read --id garden",
 *     rawInput: { command: … } }`. What it ran is on the result, not the
 *     command: every update after the announcement carries
 *     `rawOutput.details.toolCommands`, one record per invocation in order —
 *     `{ tool, mode: "help" | "execute", exitCode, args?, tier?, readOnlyHint?,
 *     inner? }`, where `tool` is the tool's registry name
 *     (`mcp__olai_outlines_read`, also when it was reached through
 *     `mcp-olai outlines read`) and `inner` the MCP tool's own result: its
 *     content blocks and its `structuredContent`. So a call of ours is named by
 *     its RECORDS ({@link mcpCall}) and what it answered is read out of its one
 *     record ({@link replyIn}). The COMMAND TEXT IS NEVER PARSED: a line that
 *     mixes one of olai's tools with plain shell (`… && echo ok`) records only
 *     the tool, and the row is named after it.
 *
 *     THE RECORDS ARE READ OFF THE FINISHED LINE ONLY. omp sends an update per
 *     command, each carrying the records SO FAR (recorded), and the client keeps
 *     what a frame recognised and never takes it back (`@kolu/acp-client`'s
 *     `calls.ts`: a frame refines, never retracts) — so a reading taken off a
 *     live frame is one a later frame cannot correct: a line's first record
 *     would name the row and draw its answer whatever the line ran next. The
 *     finished line's result is told positively by `details.wallTimeNoticeEmitted`,
 *     which `tools/bash.ts`'s `#buildCompletedResult` always sets and a live
 *     frame (`withLiveDetails`: the trace and the records so far) never carries;
 *     a line moved to the background carries `details.async` and has not
 *     answered its call (read from source at `v19.8.6`, not recorded; the
 *     recorded frames agree: only the frames carrying the line's final result
 *     had the field). Until the line ends, the row is the plain command.
 *
 *     Both readers also take the shape a session
 *     with `tools.commands: false` sends — a top-level `mcp__<server>_<tool>`
 *     call whose result carries `details.rawContent` — because that is a setting
 *     on somebody else's machine. Such a line never goes to a client terminal:
 *     omp keeps it on its embedded shell, so no `terminal/create` is sent.
 *   - **the name rides the frame, the id is the provider's.** `tool_call`
 *     carries `name` beside the title; the updates carry none, and the
 *     `toolCall` inside `session/request_permission` carries none (read from
 *     source at `v19.8.6`, `acp-client-bridge.ts`). The call id is the model
 *     provider's own opaque id, which says nothing about the tool,
 *     so the name is REMEMBERED off the announcement ({@link toolNameIn}) and
 *     nothing is read off the id. No `_meta` rode any recorded call frame; omp
 *     stamps `_meta.intent` only when the model wrote an intent (read from
 *     source), and nothing here reads it.
 *   - **there is no bypass mode**, and there IS a refusal worth reading:
 *     `session/set_mode "bypassPermissions"` answers `-32603` with
 *     `data.details "Unsupported ACP mode: bypassPermissions"` (the modes are
 *     `default` and `plan`), so this is `null` here rather than a request that
 *     fails per session.
 *
 * And one that decides where a message sent mid-turn goes: **omp steers, and
 * it does not queue.** `initialize` answers `_meta.steering.supported: true`,
 * and `_session/steering` during a turn answered `{ outcome: "injected", queue:
 * "steering" }` and the running turn said the steered words ({@link STEERING}).
 * A plain `session/prompt` arriving while a client-owned turn streams is the
 * other thing it does: omp fails the running call, kills its terminal and
 * answers the first prompt `stopReason: "cancelled"`. So a busy send must go
 * through steering, and with steering advertised and no queue promised
 * ({@link Leg.queues} `false`), that is what olai's client does with every one.
 *
 * And one that is deliberately nothing: omp's **fan-outs carry no parent
 * attribution** — nothing on any of its frames names who spawned what — so
 * {@link Leg.parentToolUse} and {@link Leg.spawned} answer `null` for
 * everything and a fan-out renders flat. A call drawn in the main agent's
 * column is a call nobody is misattributed for, and no permission form is drawn
 * in a subagent's name that is not one.
 */

import {
  allowingOurs,
  mcpCallBy,
  type Leg,
  type ListedFacts,
  type Meta,
  namedExactly,
} from "@kolu/acp/engine"

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : undefined
}

// ── which tool a call is ───────────────────────────────────────────────

/**
 * The programmatic name of a tool, out of the FIELD the frame carries it in.
 *
 * omp's `tool_call` carries `name` beside the title — `bash`, `ask`, or the
 * minted `mcp__<server>_<tool>` of a session that dispatches MCP tools
 * top-level — and the title is not it: a command's title is `$ <command>`, and
 * a tool's is display text. Only the announcement says it; the updates carry
 * `name: null` and a permission request's `toolCall` carries no `name`, which
 * is why the client REMEMBERS what this answers per call
 * (`@kolu/acp-client`'s `calls.ts`) rather than asking each frame.
 *
 * Only a non-empty string is believed; a frame with no `name` is a call this
 * cannot name, which is a call a person is asked about ({@link Leg.toolNameIn}).
 * The `_meta` argument is unread: the only corner a call frame of omp's can
 * carry is `intent`, which is the model's sentence and not a name.
 */
export const toolNameIn = (_meta: unknown, frame?: unknown): string | null => {
  const named = record(frame)?.["name"]
  return typeof named === "string" && named !== "" ? named : null
}

// ── an olai call, out of the records of the `bash` that ran it ──────────

/** The builtin every tool command rides — omp's `TOOL_COMMAND_TRANSPORT_TOOLS`
 *  is this one name. */
const BASH = "bash"

/**
 * The programmatic prefix an MCP server's tools carry on this wire.
 *
 * `mcp__<server>_<tool>` — a DOUBLE underscore after `mcp`, and a SINGLE one
 * between the server and the tool. `mcp__olai_outlines_read` is olai's
 * `outlines_read`; the server name is the name olai itself handed over, never
 * one a person or an agent chose. It is the registry name of the tool, which is
 * what a record's `tool` says and what a top-level call's `name` says — and it
 * stays the registry name when the server is large enough that the shell
 * reaches it as `mcp-<server> <group> <command>`.
 *
 * omp FOLDS the name it mints — lowercase, anything outside `[a-z_]` becomes
 * `_`, a tool whose own name already begins `<server>_` has that prefix
 * stripped, and the whole thing is capped at 64 characters with a hash — which
 * is why this is spelled as a prefix on the SERVER rather than derived from the
 * tool's own name. Every server olai hands is already lowercase, and the tool
 * names olai contributes are already lowercase with underscores, so the folding
 * is the identity on everything this rule is about.
 */
export const spelling = (server: string) => `mcp__${server}_`

/** The shared rule: a name is ours when it begins `spelling(server)` for a
 *  server this session was handed AND continues past it. Read here over a
 *  record's `tool` and over a top-level call's `name`. */
const byName = mcpCallBy(spelling)

/**
 * The `details` of a `bash` line that has FINISHED, or `undefined` for any
 * other frame: a live update of a line still running, a line moved to the
 * background, a frame of any other shape.
 *
 * TOLD POSITIVELY, by the one field only a finished line's result carries:
 * `wallTimeNoticeEmitted`, a boolean `tools/bash.ts`'s `#buildCompletedResult`
 * always sets, and `withLiveDetails` never does; and no `async`, which a line
 * the shell moved to the background carries on every later frame (read from
 * source at `v19.8.6`, not recorded). A frame this cannot tell is a frame that
 * names nothing, which costs a row its friendly name until the line ends and
 * never more.
 */
const finishedIn = (rawOutput: unknown): Record<string, unknown> | undefined => {
  const details = record(record(rawOutput)?.["details"])
  if (details === undefined) return undefined
  if (typeof details["wallTimeNoticeEmitted"] !== "boolean" || "async" in details) return undefined
  return details
}

/**
 * The EXECUTE records of a FINISHED `bash` line, in invocation order — or
 * `null` for a frame that is not a finished line ({@link finishedIn}), or one
 * whose list this cannot read in full. A finished line that ran no tool
 * command carries no list, which is no records.
 *
 * `help` records are left out: `mcp__olai_outlines_read --help` or `mcp-olai
 * --help` printed a usage and ran nothing, which is not a call of anybody's.
 * A list with one entry that is not a record of the recorded shape — a `tool`
 * string and a `mode` of the two — is unreadable as a whole, because naming a
 * row after the part of a list that looked familiar is claiming the rest did
 * not happen.
 */
const executedIn = (rawOutput: unknown): ReadonlyArray<{ tool: string; inner: unknown }> | null => {
  const details = finishedIn(rawOutput)
  if (details === undefined) return null
  const list = details["toolCommands"] ?? []
  if (!Array.isArray(list)) return null
  const ran: { tool: string; inner: unknown }[] = []
  for (const entry of list) {
    const one = record(entry)
    const tool = one?.["tool"]
    if (typeof tool !== "string") return null
    if (one!["mode"] === "execute") ran.push({ tool, inner: one!["inner"] })
    else if (one!["mode"] !== "help") return null
  }
  return ran
}

/**
 * Which of olai's tools this frame is about — every one of them, in the order
 * the line ran them, and empty for a call that is not one of ours.
 *
 * DISPLAY ONLY. {@link allowedWithoutAsking} is the approval rule and is asked
 * a different question; this one decides what a row is CALLED. A call nothing
 * here recognises is drawn as the ordinary command it looks like, which is the
 * losing direction this can afford.
 *
 * TWO SHAPES, and both are omp's:
 *
 *   - **a finished `bash` line's records**, the DEFAULT one: the execute
 *     records on the line's final result, each ours when its `tool` is
 *     `mcp__<server>_<tool>` for a server this session was handed. ALL OF THEM
 *     OR NONE — a line that also ran a foreign server's tool, or an omp tool
 *     command of its own, is not a row of olai's. Only the FINISHED line is
 *     read: the client never takes back what a frame recognised, so a live
 *     frame's records so far — the first tool of two — would be an answer no
 *     later frame could correct. The row is the plain command until the line
 *     ends.
 *   - **the top-level name**, which a session with `tools.commands: false`
 *     sends: a call named `mcp__olai_outlines_read` whose `rawInput` is the
 *     tool's arguments — the shape the shared rule reads, spelled once in
 *     `@kolu/acp/engine`.
 *
 * WHAT RAN, NEVER WHAT WAS TYPED: the command text is the model's and is not
 * parsed, so `mcp__olai_outlines_read --id x && echo ok` is named after the
 * one tool its records report — the shell around it ran nothing anybody's MCP
 * server answered.
 */
export const mcpCall: Leg["mcpCall"] = (frame, servers) => {
  if (frame.name !== BASH) return byName(frame, servers)
  const ran = executedIn(frame.rawOutput)
  if (ran === null || ran.length === 0) return []
  const called: { server: string; tool: string }[] = []
  for (const one of ran) {
    const ours = byName({ name: one.tool }, servers)
    if (ours.length === 0) return []
    called.push(...ours)
  }
  return called
}

// ── what an olai call answered ─────────────────────────────────────────

/** The reply in a tool's first text block: the JSON olai's MCP server writes
 *  beside its `structuredContent`, or olai's own refusal in prose. */
const textReply = (blocks: unknown): Record<string, unknown> | undefined => {
  const text = Array.isArray(blocks) ? record(blocks[0])?.["text"] : undefined
  if (typeof text !== "string") return undefined
  try {
    return record(JSON.parse(text))
  } catch {
    // olai's refusals are prose, and carry no structuredContent.
    return refusalIn(text)
  }
}

/**
 * What one of olai's tools answered, out of the frame of the `bash` call that
 * ran it — or `undefined` for a frame that carries no such thing.
 *
 * THE ONE EXECUTE RECORD OF THE FINISHED LINE. A tool command's record carries
 * the MCP tool's own result under `inner`, and the reply a panel draws is its
 * data:
 *
 *   `rawOutput.details.toolCommands[i].inner.structuredContent`
 *
 * — recorded, where the tool returned it — and otherwise the first text block
 * of `inner.rawContent`, parsed as JSON, which is where a refusal of olai's is
 * (prose, with no structuredContent; {@link refusalIn} reads it). A live frame
 * answers nothing ({@link finishedIn}), and a line that ran TWO tools has two
 * answers and which one a row should draw is not said, so more than one
 * execute record — or none — answers `undefined`.
 *
 * Any other frame is read as the `tools.commands: false` shape, which has no
 * records: the call is top-level and its result's `details.rawContent` is the
 * tool's own blocks, read as text. A `bash` frame carries no `rawContent`, so
 * a live line falls through to nothing; the one test is {@link finishedIn}.
 *
 * Read POSITIVELY at every step for the reason every reader here is: a shape
 * that is not the one this expects answers `undefined` rather than a guess.
 */
export function replyIn(rawOutput: unknown): Record<string, unknown> | undefined {
  const ran = executedIn(rawOutput)
  if (ran === null) return textReply(record(record(rawOutput)?.["details"])?.["rawContent"])
  if (ran.length !== 1) return undefined
  const inner = record(ran[0]!.inner)
  return record(inner?.["structuredContent"]) ?? textReply(inner?.["rawContent"])
}

// ── which permissions are answered without asking ──────────────────────

/**
 * The option a permission request is answered with WITHOUT asking a person, or
 * `null` when it is a person's to answer.
 *
 * The shared rule in omp's spelling, and nothing more: the tool is named, the
 * name begins `mcp__<server>_` for one of the MCP servers WE handed this
 * session, and the request offers an allow-flavoured option. Any of those three
 * missing and a person is asked.
 *
 * `mcp__<server>_` is a strong separator and this rule leans on that: a
 * builtin would have to be called `mcp__olai_something` to collide, and the
 * server half is olai's own name rather than a tool's. The
 * bounds every leg keeps are nevertheless kept here: the match is a PREFIX
 * rather than a contains, and the server names are the ones olai itself handed
 * over — olai's own and whatever a probe answered with, never a name a person
 * or an agent chose.
 *
 * ALLOW-FLAVOURED, NEVER FIRST. omp's own options lead with an allow
 * (`allow_once`, `allow_always`, `reject_once`, `reject_always`), so a client
 * that took "the first option" would deny every one of olai's tools here — one
 * rule, read off the option's own `kind`, is right on every wire olai speaks.
 *
 * IN PRACTICE A PERSON IS RARELY ASKED ON THIS WIRE AT ALL, and that is not
 * this rule's doing: olai starts omp with `--approval-mode yolo`, which skips
 * omp's own prompts and the ACP client gate except where a critical command, an
 * explicit prompt pattern, a person's own `tools.approval` rule or the
 * delete/move/rename gate asks for one. But this is not dead code either, and
 * the shape it is live for is worth being exact about: a request that DOES
 * arrive for one of olai's tools run as a command arrives about a call named
 * `bash`, which is nobody's MCP tool and therefore a person's question — the
 * rule is not widened to read the line, because the line is the model's text.
 * What this rule can still answer is the `tools.commands: false` shape, where
 * the call's own name IS the minted `mcp__<server>_<tool>`. Writing it for the
 * default shape anyway is the point rather than an oversight: the rule is the
 * leg's declaration about what an approval may be granted on, and it must not
 * depend on which of an agent's settings a person happens to have.
 */
export const allowedWithoutAsking = allowingOurs(spelling)

// ── what a stored conversation says about itself ───────────────────────

/**
 * The two facts a `session/list` entry carries about its conversation, off the
 * entry's own `_meta` corner.
 *
 * omp stamps `{ messageCount, size }` there, and the count is a REAL count
 * rather than an inference — which is why the picker's row can say how long a
 * stored conversation is without opening it. The successor half is `null`:
 * this agent supersedes nothing in a listing, and a `/clear`-shaped pair is a
 * fact only one adapter's patch has ever reported.
 *
 * A row with no corner answers `null` — the picker's own signal of a question
 * the agent did not answer, which draws nothing rather than a zero.
 */
export const listedIn = (meta: Meta): ListedFacts | null => {
  const corner = record(meta)
  if (corner === undefined) return null
  const count = corner["messageCount"]
  return { messageCount: typeof count === "number" ? count : null, supersededBy: null }
}

// ── a message sent while it works ──────────────────────────────────────

/**
 * omp's steering extension, as recorded.
 *
 * ADVERTISED at the top of the `initialize` answer — `_meta: { steering: {
 * supported: true } }` — and read exactly there and positively: anything else
 * is an agent that did not claim it, which draws no gesture.
 *
 * TAKEN only for `outcome: "injected"`, the one answer that says the words
 * went into the running turn. NO TURN only for `outcome: "promptRequired"`,
 * what an idle session always answers (the turn ended under the steer), with
 * no `reason`; olai sends those words as an ordinary prompt, the next turn.
 * `failed` carries a `reason`, and it and anything unknown are neither. omp
 * keeps no queue, and a plain prompt mid-turn makes it cancel that turn, so
 * those words stay on their row, not sent, for a person to send again.
 *
 * NO `_meta` on the request: omp's idle answer is `promptRequired` without
 * being asked for it, which is the opt-in codex-acp needs and omp does not.
 */
const STEERING: NonNullable<Leg["steering"]> = {
  method: "_session/steering",
  meta: undefined,
  timeout: "30 seconds",
  taken: (answered) => record(answered)?.["outcome"] === "injected",
  noTurn: (answered) => record(answered)?.["outcome"] === "promptRequired",
  advertised: (initialized) =>
    record(record(record(initialized)?.["_meta"])?.["steering"])?.["supported"] === true,
}

// ── the leg ────────────────────────────────────────────────────────────

/**
 * omp's answers, beside `olai-plugin-opencode`'s so the difference can be read
 * in one screen: both rows are found rather than shipped, both are plain ACP,
 * both name a tool on the frame, both steer, and both carry olai's tools inside
 * one builtin whose own report says what ran — opencode's Code Mode `execute`,
 * omp's `bash`. Where they part is that opencode runs child sessions, and this
 * row does not.
 *
 * Every `null` here is a request that would otherwise be sent and refused, or
 * a corner nothing writes: a `session/set_mode` refused per session, a `_meta`
 * subscription nothing subscribes to.
 */
export const OMP: Leg = {
  spelling,
  mcpCall,
  replyIn,
  // The announcement's own `name`, remembered for the frames and the question
  // that do not carry it (`@kolu/acp-client`'s `calls.ts`).
  toolNameIn,
  // The id is the model provider's own opaque id and names nothing.
  toolNameOf: () => null,
  // omp's sign-in is its own TUI: the `terminal` method it lists for a client
  // advertising `auth.terminal` launches omp's setup screens (`Setup step 1
  // of 5`, a provider picker driven by arrow keys), which a pipe and a paste
  // box cannot drive. So the card shows the command instead of running it:
  // the copy olai resolved, then these words, which open that setup in a
  // terminal (checked on 19.8.6 in a throwaway home). The method's own
  // `args` are omp's launch flag alone; the subcommand is what makes it this
  // engine's setup.
  terminalAuth: { byHand: ["acp", "--acp-terminal-auth"] },
  // omp's `ask` puts its question to olai as ONE `elicitation/create` in form
  // mode (olai advertises `elicitation.form`): a field per question, a
  // `<name>__other` string beside a choice. The form is the question, so the
  // call's own row is not drawn as a second card. The form arrives before the
  // call is announced and names no call; the name decides, not the order.
  asksThroughForm: (name) => name === "ask",
  allowedWithoutAsking,
  // Nothing on an omp frame says who made a call, so nothing here says it
  // either. A fan-out renders flat.
  parentToolUse: () => null,
  spawned: () => null,
  // ... nor whether a call left something RUNNING behind it. omp's own
  // background work, if it grows any, will need a fact on this wire before the
  // panel can draw one: a client that inferred a live task from a tool's name
  // would be putting a ticking clock on somebody's ordinary call.
  backgroundTask: () => null,
  // ... nor a harness-injected task-notification: omp has no such turns, so a
  // user chunk on this wire is a person speaking.
  taskNotification: () => null,
  listedIn,
  // ... and its `session/new` says nothing it will repeat as a chunk. What an
  // open DOES send is `available_commands_update` and then
  // `session_info_update`, after a short race-guard delay — an update about the
  // session, never the session's own words arriving twice.
  prologueIn: () => null,
  // `-32603`, `"Unsupported ACP mode: bypassPermissions"`: the modes are
  // `default` and `plan`. Unattended approval for omp is the `--approval-mode
  // yolo` on its command line (`./server.ts`), which olai chose at SPAWN time —
  // not something this end widens at session time.
  bypassMode: null,
  steering: STEERING,
  // NO. omp advertises no queue, and a `session/prompt` arriving while a turn
  // streams makes it cancel that turn (`acp-agent.ts`'s `prompt()`). With
  // steering advertised and no queue, olai's client steers every busy send.
  queues: () => false,
  // omp forwards no agent-private channel, so there is nothing about its own
  // MCP connections to read off one. A server that fails to connect no longer
  // fails `session/new`: the session opens, and omp says so as an ordinary
  // message in the conversation (`MCP server "olai" failed to connect: …`).
  // That is the agent's words, drawn as its words; the servers strip stays at
  // *handed* for every row.
  rawMessages: null,
  // THE PICKER, READ EXACTLY. omp puts the model in the entry every agent olai
  // talks to puts it in, its values ARE the `provider/id` strings it reports,
  // and the row's display name is the picker's own label — so the alias
  // arithmetic one engine over (`@kolu/acp-claude`'s `models.ts`) is not this
  // adapter's. A change comes back as a `config_option_update`, and
  // `session/set_mode` mirrors `current_mode_update`.
  models: { config: "model", nameIn: namedExactly },
}
