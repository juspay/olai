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
 *     the SERVER apart from the tool. So the request cannot say which server a
 *     tool belongs to, and {@link allowedWithoutAsking} answers none of them.
 *   - **the model is the one `configOptions` entry of category `model`**, and
 *     the model reported current is one of its values, so the header reads it
 *     exactly ({@link ANTIGRAVITY}'s `models`).
 *
 * ONE MODE IS ASKED FOR: `agy`'s `auto` execution mode, on every conversation
 * olai opens or reopens ({@link ANTIGRAVITY}'s `bypassMode`).
 *
 * EVERYTHING ELSE IS `null`, and each `null` is a corner nothing published or
 * sampled says anything about: no subagent stamp, no background task, no
 * `session/list` corner olai reads, no steering method (Google documents
 * steering as a plain prompt sent mid-turn). A `null` member reads nothing,
 * which is the direction every reader here fails in: a call nothing named is a
 * call a person is asked about.
 */

import { type Leg, mcpCallBy, namedExactly } from "@kolu/acp/engine"

// ── which tool a call is ───────────────────────────────────────────────

/**
 * What `agy` calls the tools of the MCP server named `server`: the prefix of
 * the frame's `name`. Read against `agy` 1.5.19.
 *
 * DISPLAY ONLY. `agy` joins server and tool with one underscore and tool names
 * carry underscores too, so a server named `<handed>_<more>` spells its tools
 * inside a handed server's prefix: the name cannot say where the server ends.
 * A row may be drawn under the wrong server for that; nothing is approved by it.
 */
export const spelling = (server: string): string => `mcp_${server}_`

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
 * Read off `name` alone. kolu's `mcpCallBy` falls back to the title when a frame
 * has no name; on this wire the title is display text (`Run …`), so a frame
 * without `name` is answered empty here rather than read out of a sentence.
 */
export const mcpCall: Leg["mcpCall"] = (frame, servers) =>
  typeof frame.name === "string" && frame.name !== "" ? byPrefix({ name: frame.name }, servers) : []

// ── which permissions are answered without asking ──────────────────────

/**
 * The option a permission request is answered with WITHOUT asking a person —
 * never, on this wire.
 *
 * Positive recognition needs the request to say WHICH SERVER a tool belongs to,
 * exactly, and `agy`'s does not: the server is only the head of a name whose
 * joint is an underscore ({@link spelling}), so `mcp_olai_extra_x` could be
 * olai's `extra_x` or a tool of a server called `olai_extra`. Every request is
 * therefore the person's. `agy`'s own permission rules, which know each server
 * exactly (Google's `mcp(<server>/*)`), are where a person stops being asked.
 */
export const allowedWithoutAsking: Leg["allowedWithoutAsking"] = () => null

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
  // "Sign in with Google interactively in the terminal by pasting a code, then
  // exit." Whether it reads that code from a pipe is not tried, so the card
  // shows the command with the `agy` olai found in front of it and starts
  // nothing.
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
  // conversation olai opens or reopens. Google's permissions page: it approves
  // workspace file edits and runs commands in the terminal sandbox without
  // asking, judges a command that must leave the sandbox, and still asks before
  // risky or irreversible ones; unconfigured MCP tools still default to Ask.
  // Never `--dangerously-skip-permissions`, which the ACP page keeps to "a
  // sandboxed or disposable environment".
  bypassMode: "auto",
  // ... and a refusal is NOT fatal. Google calls `auto` the default "where
  // available", so a host can lack it; what stands then is `agy`'s default
  // mode, which asks about more, never less, and the refusal is said in the
  // conversation. A required mode would make `agy` unusable there for a mode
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
