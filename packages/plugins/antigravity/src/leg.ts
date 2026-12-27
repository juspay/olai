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
 * THREE THINGS ARE THIS FILE, each read against `agy` 1.5.19 in one sampled
 * turn, and each read off a PROGRAMMATIC FIELD, never off a title or a sentence:
 *
 *   - **an MCP tool is named in a `name` field on the frame**, spelled
 *     `mcp_<server>_<tool>`, on the `tool_call`, on every `tool_call_update`
 *     and on the `toolCall` of a `session/request_permission` alike. The
 *     `title` beside it is display text and is never read here.
 *   - **`agy` asks before calling a tool of an MCP server**, and its request
 *     names the tool by that same `name` alone: nothing in the request states
 *     the SERVER apart from the tool. olai hands its own tools under jointless
 *     names (`markdownRead` for `markdown_read`), so the tool half holds no
 *     `_` and `mcp_<server>_<tool>` has exactly one `_` after `mcp_` — one
 *     reading, which names the server. A name with another `_` has more than
 *     one reading, so {@link allowedWithoutAsking} leaves it to the person.
 *   - **the model is the one `configOptions` entry of category `model`**, and
 *     the model reported current is one of its values, so the header reads it
 *     exactly ({@link ANTIGRAVITY}'s `models`).
 *
 * ONE MODE IS ASKED FOR: `agy`'s `auto` execution mode, on every conversation
 * olai opens or reopens ({@link ANTIGRAVITY}'s `bypassMode`).
 *
 * WHAT `agy` 1.6.4 CHANGED SINCE, read from Google's pages and the 1.6.4
 * copy's own `agy changelog` on 2026-12-26, not recorded:
 *
 *   - **tools an editor hands over load ON DEMAND by default** (changelog
 *     1.5.26). Google's MCP page: a lazy tool is called through the built-in
 *     `call_mcp_tool`, passing `ServerName`, `ToolName` and `Arguments`; only a
 *     tool loaded up front is declared and called as `mcp_<server>_<tool>`,
 *     the one spelling this file reads. What a lazy call puts on the ACP wire
 *     (its `name`, its `rawInput`, a permission request's `toolCall`) is
 *     published nowhere and has not been recorded, so nothing here reads it: a
 *     call through `call_mcp_tool` is named by nothing and put to the person.
 *   - **saved permission rules apply to `agy acp`** (changelog 1.5.30), and an
 *     `ask` rule beats an `allow` rule for the same target (1.6.2).
 *   - **a question may arrive as a form**: Google's ACP page shows a client
 *     that supports elicitation forms a native one, and `agy` prompts for
 *     permission or elicitation on `ask_question` steps. olai advertises
 *     forms; not tried.
 *   - steering is still documented as a plain prompt sent mid-turn.
 *
 * EVERYTHING ELSE IS `null`, and each `null` is a corner nothing published or
 * sampled says anything about: no subagent stamp, no background task, no
 * `session/list` corner olai reads, no steering method (Google documents
 * steering as a plain prompt sent mid-turn). A `null` member reads nothing,
 * which is the direction every reader here fails in: a call nothing named is a
 * call a person is asked about.
 */

import { type Leg, allowFlavoured, mcpCallBy, namedExactly } from "@kolu/acp/engine"
import { jointed } from "@olai/plugin-api/tool-names"

// ── which tool a call is ───────────────────────────────────────────────

/** What `agy` puts in front of an MCP tool's name: `mcp_<server>_<tool>`. */
const PREFIX = "mcp_"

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
 * What `agy` calls the tools of the MCP server named `server`: the prefix of
 * the frame's `name`. Read against `agy` 1.5.19.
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
 * sampled carried a tool's name there.
 */
export const toolNameIn = (_meta: unknown, frame?: unknown): string | null => {
  const named = typeof frame === "object" && frame !== null && "name" in frame ? frame.name : undefined
  return typeof named === "string" && named !== "" ? named : null
}

const byPrefix = mcpCallBy(spelling)

/**
 * Which of olai's tools this frame is about — DISPLAY ONLY.
 *
 * Read off `name` alone. A name {@link reading} reads one way, whose server
 * this conversation was handed, is olai's own tool under its jointless name:
 * the tool is {@link jointed} back for the catalogue's title. Every other name
 * keeps the prefix reading — including an ambiguous one, which may be drawn
 * under the wrong server but is never approved by it.
 *
 * kolu's `mcpCallBy` falls back to the title when a frame has no name; on this
 * wire the title is display text (`Run …`), so a frame without `name` is
 * answered empty here rather than read out of a sentence.
 */
export const mcpCall: Leg["mcpCall"] = (frame, servers) => {
  if (typeof frame.name !== "string" || frame.name === "") return []
  const named = reading(frame.name)
  if (named !== null && servers.includes(named.server)) {
    return [{ server: named.server, tool: jointed(named.tool) ?? named.tool }]
  }
  return byPrefix({ name: frame.name }, servers)
}

// ── which permissions are answered without asking ──────────────────────

/**
 * The option a permission request is answered with WITHOUT asking a person —
 * and only when the name has exactly one reading that names a server olai
 * handed this conversation.
 *
 * THE WHOLE PATH GOES THROUGH {@link reading}: an ambiguous name has no value
 * of that type, so it cannot reach an allow. `mcp_olai_markdownRead` is olai's
 * `markdown_read` under its jointless name, and `mcp_olai_markdown_read` — the
 * same tool under its ordinary one, which another server can also hold — is
 * not. A request offering no allow-flavoured option is answered by nothing.
 *
 * `agy`'s own permission rules, which know each server exactly (Google's
 * `mcp(<server>/*)`), are where a person stops being asked at all.
 */
export const allowedWithoutAsking: Leg["allowedWithoutAsking"] = (tool, given, options) => {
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
  // The completed call carries the tool's TEXT, not its structured answer as an
  // object, so there is no fixed place to read a reply from: a row draws no
  // structured reply on this wire.
  replyIn: () => undefined,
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
