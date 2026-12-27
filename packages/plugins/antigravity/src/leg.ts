/**
 * What ANTIGRAVITY CLI means by what it sends — `agy acp`'s leg
 * (`@kolu/acp/engine`'s `Leg`).
 *
 * `agy acp` is plain ACP over stdio (Google's page,
 * <https://antigravity.google/docs/ide/extensions/acp>: "speaks ACP protocol
 * version 1 over `stdio`"). Sessions, the MCP handing, the permission round
 * trip and the session pickers are the protocol's own and are read where the
 * protocol is read.
 *
 * WHAT `agy` 1.6.4 SENDS, recorded in one turn on 2026-12-27 (olai's tools
 * handed at the jointless address, mode `auto`), each read off a PROGRAMMATIC
 * FIELD, never off a title or a sentence:
 *
 *   - **olai's tools load ON DEMAND.** Before a tool's first use `agy` reads
 *     its own copy of the server's instructions and of that tool's description
 *     with its `read_file` builtin — ordinary file reads, drawn as such, never
 *     asked about. Nothing here reads a path.
 *   - **the call is the builtin `call_mcp_tool`**, named in the frame's `name`
 *     field, and it names server and tool SEPARATELY: `rawInput` (equal to
 *     `args`) is `{ Arguments, ServerName, ToolName }`, `ToolName` being the
 *     name olai lists (`outlinesDone`). The `title` (`MCP Tool outlinesDone`)
 *     is display text and is never read here ({@link calledOnDemand}).
 *   - **in `auto`, `agy` asks before an MCP call**: a `pending` update, then a
 *     `session/request_permission` whose `toolCall` carries the same `name`
 *     and `rawInput`, offering an `allow_once` and a `reject_once` option.
 *     The `_meta.antigravity.autoReview` beside both says why it escalated and
 *     is not read: the rule is olai's, over the server the call names.
 *   - **the completion's `rawOutput` is the tool's text** — for olai's tools
 *     the pretty-printed JSON of the answer — and the one content block holds
 *     the same string, which is where the answer is read ({@link replyIn}).
 *   - **the model is the one `configOptions` entry of category `model`**, and
 *     the model reported current is one of its values, so the header reads it
 *     exactly ({@link ANTIGRAVITY}'s `models`). Also read on 1.5.19.
 *
 * THE UP-FRONT SPELLING, last recorded on `agy` 1.5.19; Google's MCP page
 * still documents it for a tool marked `"eager": true` and for every tool of a
 * server whose schema files `agy` could not write: **the tool is named
 * `mcp_<server>_<tool>` in the `name` field**, on the `tool_call`, every
 * `tool_call_update` and a permission request's `toolCall` alike, and nothing
 * else states the SERVER apart from the tool. olai hands its own tools under
 * jointless names (`markdownRead` for `markdown_read`), so the tool half holds
 * no `_` and `mcp_<server>_<tool>` has exactly one `_` after `mcp_` — one
 * reading, which names the server ({@link reading}). A name with another `_`
 * has more than one reading, so {@link allowedWithoutAsking} leaves it to the
 * person.
 *
 * ONE MODE IS ASKED FOR: `agy`'s `auto` execution mode, on every conversation
 * olai opens or reopens ({@link ANTIGRAVITY}'s `bypassMode`).
 *
 * WHAT GOOGLE SAYS AND NOBODY HAS RECORDED, from Google's pages and the 1.6.4
 * copy's own `agy changelog` on 2026-12-26:
 *
 *   - **saved permission rules apply to `agy acp`** (changelog 1.5.30), and an
 *     `ask` rule beats an `allow` rule for the same target (1.6.2).
 *   - **a question may arrive as a form**: Google's ACP page shows a client
 *     that supports elicitation forms a native one, and `agy` prompts for
 *     permission or elicitation on `ask_question` steps. olai advertises
 *     forms; not tried.
 *   - steering is still documented as a plain prompt sent mid-turn.
 *
 * NOT RECORDED on 1.6.4, and read here as the recorded call's shape or the
 * protocol's plain one: a refused question, a failing tool, a read-only tool,
 * a mode other than `auto`, a second call of one tool in a session, and the
 * up-front `mcp_<server>_<tool>` call.
 *
 * EVERYTHING ELSE IS `null`, and each `null` is a corner nothing published or
 * recorded says anything about: no subagent stamp, no background task, no
 * `session/list` corner olai reads, no steering method (Google documents
 * steering as a plain prompt sent mid-turn). A `null` member reads nothing,
 * which is the direction every reader here fails in: a call nothing named is a
 * call a person is asked about.
 */

import { type Leg, allowFlavoured, mcpCallBy, namedExactly } from "@kolu/acp/engine"
import { jointed } from "@olai/plugin-api/tool-names"

// ── which tool a call is ───────────────────────────────────────────────

/** What `agy` puts in front of an MCP tool's name when the tool was loaded up
 *  front: `mcp_<server>_<tool>`. */
const PREFIX = "mcp_"

/** The builtin `agy` 1.6.4 calls an on-demand MCP tool through (recorded). */
const CALL_MCP_TOOL = "call_mcp_tool"

/**
 * THE SERVER AND TOOL AN ON-DEMAND CALL NAMES, or `null` when the frame is not
 * one or does not say both.
 *
 * Only a call whose `name` is exactly `call_mcp_tool` is read, and only out of
 * its `rawInput`: a plain object whose `ServerName` and `ToolName` are both
 * non-empty strings (recorded on `agy` 1.6.4). Server and tool arrive in
 * fields of their own, so there is nothing to split and one reading only.
 * Everything that names an on-demand call — the row and the auto-allow — goes
 * through here, so the two cannot read one call two ways.
 */
export const calledOnDemand = (
  name: string | null | undefined,
  rawInput: unknown,
): { readonly server: string; readonly tool: string } | null => {
  if (name !== CALL_MCP_TOOL) return null
  if (typeof rawInput !== "object" || rawInput === null || Array.isArray(rawInput)) return null
  const { ServerName: server, ToolName: tool } = rawInput as Record<string, unknown>
  if (typeof server !== "string" || server === "" || typeof tool !== "string" || tool === "") return null
  return { server, tool }
}

/**
 * THE ONE READING `mcp_<server>_<tool>` HAS, or `null` when it has another.
 *
 * A name with exactly one `_` after `mcp_` and a non-empty half either side
 * splits one way, and no other (server, tool) pair spells it. One with another
 * `_` — a server named after a handed one plus a word, an olai tool under its
 * underscore name — can be read more than one way, and none of the readings may
 * be trusted.
 */
export const reading = (name: string): { readonly server: string; readonly tool: string } | null => {
  if (!name.startsWith(PREFIX)) return null
  const rest = name.slice(PREFIX.length)
  const at = rest.indexOf("_")
  if (at <= 0 || at === rest.length - 1 || rest.includes("_", at + 1)) return null
  return { server: rest.slice(0, at), tool: rest.slice(at + 1) }
}

/**
 * What `agy` calls the tools of the MCP server named `server` when they are
 * loaded up front: the prefix of the frame's `name`. Last recorded on `agy`
 * 1.5.19; Google's MCP page still documents it.
 *
 * DISPLAY ONLY. `agy` joins server and tool with one underscore and tool names
 * carry underscores too, so a server named `<handed>_<more>` spells its tools
 * inside a handed server's prefix: the name cannot say where the server ends.
 * A row may be drawn under the wrong server for that; nothing is approved by it.
 */
export const spelling = (server: string): string => `${PREFIX}${server}_`

/**
 * The programmatic name of a tool, out of the FIELD the frame carries it in —
 * `name`, never `title`. Only a non-empty string is believed; a frame with no
 * `name` is a call this cannot name. The `_meta` argument is unread: nothing
 * recorded carried a tool's name there. An on-demand call is named
 * `call_mcp_tool` here, and which tool it runs is {@link calledOnDemand}'s.
 */
export const toolNameIn = (_meta: unknown, frame?: unknown): string | null => {
  const named = typeof frame === "object" && frame !== null && "name" in frame ? frame.name : undefined
  return typeof named === "string" && named !== "" ? named : null
}

const byPrefix = mcpCallBy(spelling)

/**
 * Which of olai's tools this frame is about — DISPLAY ONLY.
 *
 * AN ON-DEMAND CALL (`call_mcp_tool`, recorded on 1.6.4) is the tool
 * {@link calledOnDemand} reads when its server is one this conversation was
 * handed, and nobody's otherwise; the tool is {@link jointed} back for the
 * catalogue's title when it is a jointless name.
 *
 * AN UP-FRONT CALL is read off `name` alone. A name {@link reading} reads one
 * way, whose server this conversation was handed, is olai's own tool under its
 * jointless name. Every other name keeps the prefix reading — including an
 * ambiguous one, which may be drawn under the wrong server but is never
 * approved by it.
 *
 * kolu's `mcpCallBy` falls back to the title when a frame has no name; on this
 * wire the title is display text (`MCP Tool …`, `Run …`), so a frame without
 * `name` is answered empty here rather than read out of a sentence.
 */
export const mcpCall: Leg["mcpCall"] = (frame, servers) => {
  if (typeof frame.name !== "string" || frame.name === "") return []
  if (frame.name === CALL_MCP_TOOL) {
    const called = calledOnDemand(frame.name, frame.rawInput)
    if (called === null || !servers.includes(called.server)) return []
    return [{ server: called.server, tool: jointed(called.tool) ?? called.tool }]
  }
  const named = reading(frame.name)
  if (named !== null && servers.includes(named.server)) {
    return [{ server: named.server, tool: jointed(named.tool) ?? named.tool }]
  }
  return byPrefix({ name: frame.name }, servers)
}

// ── what an olai call answered ─────────────────────────────────────────

/**
 * What one of olai's tools answered, out of the completion's `rawOutput` — or
 * `undefined` for anything else.
 *
 * `agy` 1.6.4 completes an MCP call with the tool's TEXT as a string under
 * `rawOutput` (and the same string as the one content block); olai's tools
 * answer pretty-printed JSON, so a string holding a JSON OBJECT is the
 * record. A lookup's `Showing lines …` text, a JSON array or string, and an
 * output that is not a string answer `undefined`, which draws no reply. kolu
 * draws a reply only on a row {@link mcpCall} recognised as one of ours.
 */
export const replyIn: Leg["replyIn"] = (rawOutput) => {
  if (typeof rawOutput !== "string") return undefined
  let parsed: unknown
  try {
    parsed = JSON.parse(rawOutput)
  } catch {
    return undefined
  }
  return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
    ? parsed as Record<string, unknown>
    : undefined
}

// ── which permissions are answered without asking ──────────────────────

/**
 * The option a permission request is answered with WITHOUT asking a person —
 * and only when the request names, in one reading, a server olai handed this
 * conversation. Two names reach a rule, and no other:
 *
 *   - `call_mcp_tool`, the on-demand call recorded on 1.6.4: THE WHOLE PATH
 *     GOES THROUGH {@link calledOnDemand} over the request's own `toolCall`,
 *     whose `ServerName` must be a handed server. A request with no `toolCall`
 *     to read (`asked` missing) is a person's.
 *   - `mcp_<server>_<tool>`, the up-front spelling (last recorded on 1.5.19;
 *     Google's page still documents it): THE WHOLE PATH GOES THROUGH
 *     {@link reading}, so an ambiguous name has no value of that type and
 *     cannot reach an allow. `mcp_olai_markdownRead` is olai's `markdown_read`
 *     under its jointless name, and `mcp_olai_markdown_read` — the same tool
 *     under its ordinary one, which another server can also hold — is not.
 *
 * `_meta.antigravity.autoReview` is not read: it says why `agy` asked, not
 * which server the call is for. A request offering no allow-flavoured option
 * is answered by nothing. `agy`'s own permission rules, which know each server
 * exactly (Google's `mcp(<server>/*)`), are where a person stops being asked
 * at all.
 */
export const allowedWithoutAsking: Leg["allowedWithoutAsking"] = (tool, given, options, asked) => {
  if (tool === CALL_MCP_TOOL) {
    const called = asked === undefined ? null : calledOnDemand(tool, asked.rawInput)
    if (called === null || !given.includes(called.server)) return null
    return allowFlavoured(options)
  }
  const named = tool === null ? null : reading(tool)
  if (named === null || !given.includes(named.server)) return null
  return allowFlavoured(options)
}

// ── the leg ────────────────────────────────────────────────────────────

/**
 * Antigravity CLI's answers. Positive recognition only: every member that is
 * not read against a sampled field answers nothing.
 */
export const ANTIGRAVITY: Leg = {
  spelling,
  mcpCall,
  replyIn,
  // THE ONE SIGN-IN COMMAND GOOGLE DOCUMENTS FOR A TERMINAL: `agy acp --login`,
  // "Sign in with a personal Google Account interactively in the terminal by
  // pasting a code, then exit. Works over SSH." Google's page lists it beside
  // the `terminal-login` method, "Only offered to clients that support ACP
  // terminal authentication". Whether it reads that code from a pipe is not
  // tried, so the card shows the command with the `agy` olai found in front of
  // it and starts nothing.
  terminalAuth: { byHand: ["acp", "--login"] },
  toolNameIn,
  // A call id says nothing about its tool on this wire; reading one would name
  // a call after a number.
  toolNameOf: () => null,
  allowedWithoutAsking,
  // No `_meta` corner names a parent call, a spawn, a background task, a task
  // notification or a listing fact; nothing published says one exists.
  parentToolUse: () => null,
  spawned: () => null,
  backgroundTask: () => null,
  taskNotification: () => null,
  listedIn: () => null,
  prologueIn: () => null,
  // `agy`'s `auto` execution mode, asked for with `session/set_mode` on every
  // conversation olai opens or reopens. Google's ACP page lists `default`,
  // `accept-edits`, `auto` and `plan`, and offers `auto` "when Auto mode and
  // the OS terminal sandbox are available for your environment and account".
  // Google's permissions page: it approves workspace file edits and runs
  // commands in the terminal sandbox without asking, judges a command that
  // must leave the sandbox, and still asks before risky or irreversible ones;
  // unconfigured MCP tools still default to Ask.
  // Never `--dangerously-skip-permissions`, which the ACP page keeps to "a
  // sandboxed or disposable environment".
  bypassMode: "auto",
  // ... and a refusal is NOT fatal. Google's modes page has `agy` start in
  // `auto` only where it is available, so a host can lack it; what stands
  // then is `agy`'s default mode, which asks about more, never less, and the
  // refusal is said in the conversation. A required mode would make `agy`
  // unusable there for a mode
  // that only saves questions — unlike Codex, whose full access olai's
  // orchestrator is built on.
  bypassModeRequired: false,
  // Google documents steering as an ordinary prompt sent while a turn runs, not
  // as a method of its own, so there is no request to send for one.
  steering: null,
  // Google's page says a mid-turn prompt STEERS; it does not say it is held. A
  // composer promising that a message waits its turn would be promising
  // something nobody has said.
  queues: () => false,
  rawMessages: null,
  // The model is the one `configOptions` entry of category `model`, and the
  // value it reports as current is one of that entry's own values, so the
  // header reads the label exactly.
  models: { config: "model", nameIn: namedExactly },
}
