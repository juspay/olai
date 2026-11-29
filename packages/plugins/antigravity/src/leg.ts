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
 *   - **`agy` asks before calling a tool of a server olai handed**, with an
 *     allow-flavoured option in the request, so olai's own tools can be
 *     answered by {@link allowedWithoutAsking} under the shared rule.
 *   - **the model is the one `configOptions` entry of category `model`**, and
 *     the model reported current is one of its values, so the header reads it
 *     exactly ({@link ANTIGRAVITY}'s `models`).
 *
 * EVERYTHING ELSE IS `null`, and each `null` is a corner nothing published or
 * sampled says anything about: no subagent stamp, no background task, no
 * `session/list` corner olai reads, no steering method (Google documents
 * steering as a plain prompt sent mid-turn), no bypass mode. A `null` member
 * reads nothing, which is the direction every reader here fails in: a call
 * nothing named is a call a person is asked about.
 */

import { allowingOurs, type Leg, mcpCallBy, namedExactly } from "@kolu/acp/engine"

const record = (value: unknown): Record<string, unknown> | undefined =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : undefined

// ── which tool a call is ───────────────────────────────────────────────

/**
 * What `agy` calls the tools of the MCP server named `server`: the prefix of
 * the frame's `name`. Read against `agy` 1.5.19.
 *
 * A PREFIX, so it carries one known limit, and it is the same one every prefix
 * spelling in kolu's helpers carries: `agy` joins server and tool with an
 * underscore, so a server of the person's own named `<ours>_<more>` would spell
 * its tools inside ours. olai hands one server under its own name; the docs
 * page says so beside the rule.
 */
export const spelling = (server: string): string => `mcp_${server}_`

/**
 * The programmatic name of a tool, out of the FIELD the frame carries it in —
 * `name`, never `title`. Only a non-empty string is believed; a frame with no
 * `name` is a call this cannot name, which is a call a person is asked about.
 * The `_meta` argument is unread: nothing sampled carried a tool's name there.
 */
export const toolNameIn = (_meta: unknown, frame?: unknown): string | null => {
  const named = record(frame)?.["name"]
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
 * The option a permission request is answered with WITHOUT asking a person, or
 * `null` when it is a person's to answer.
 *
 * kolu's shared rule over this wire's spelling, and nothing wider: the tool is
 * named ({@link toolNameIn}), the name is `mcp_<server>_…` for a server WE
 * handed this session, and the request offers an allow-flavoured option, chosen
 * by its `kind` and never by its place. A builtin of `agy`'s own, a server of the
 * person's own configuring, an unnamed call — every one of those is a person's.
 */
export const allowedWithoutAsking: Leg["allowedWithoutAsking"] = allowingOurs(spelling)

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
  // Google limits `--dangerously-skip-permissions` to "a sandboxed or disposable
  // environment", and nothing public says which session mode is safe to force.
  bypassMode: null,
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
