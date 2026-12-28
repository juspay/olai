/**
 * What PI-ACP means by what it sends — the third leg (`@kolu/acp/engine`'s
 * `Leg`).
 *
 * Written against **pi-acp 0.0.36** driving **pi 1.12.0** as `pi --mode rpc
 * --no-themes`, read from source at `v0.0.36` (svkozak/pi-acp) and `v1.12.0`
 * (earendil-works/pi), not recorded. What was first captured live against
 * pi-acp 0.0.33 and pi 0.84.2 (the spike, 2026-08-28: the adapter spawned over
 * stdio and spoken to the way olai speaks) is kept below where the source at
 * the new tags says it still holds. It is ACP over stdio with the standard
 * frame kinds and most of it needs nothing said: the sessions, the model
 * picker, the edits and the queueing are the protocol's own and are read where
 * the protocol is read. THESE ARE NOT, and they are this file:
 *
 *   - **olai's MCP servers reach pi through the bridge.** pi 1.x has an MCP
 *     client of its own, and pi-acp still hands the session's servers nowhere
 *     (`mcpCapabilities: { http: false, sse: false }`), so the pin's patch and
 *     its bridge stay (`../acp/patches/README.md`). Its declared spelling is
 *     for display; pi's own settings still answer approval.
 *   - **nothing names a tool but the announcement's TITLE.** The call id is
 *     the model provider's own, passed through (`session.ts`: `toolCall.id`),
 *     so it says nothing about the tool, and {@link Leg.toolNameOf} answers
 *     `null`. For every call but `bash` the announcement's `title` is the
 *     tool's name (`title: toolName`), which is what kolu's `mcpCallBy` falls
 *     back to; `bash`'s title is its command.
 *   - **steering exists**: `initialize` answers
 *     `_meta.steering.supported: true`, and `_session/steering` takes
 *     `{ sessionId, prompt }` and answers `injected` while a turn runs,
 *     `failed` when pi would not take it, and — under the opt-in olai sends —
 *     `promptRequired` when idle ({@link PI}'s `steering`).
 *   - **there is no bypass mode.** `session/set_mode "bypassPermissions"` is
 *     refused (the modes are the thinking levels), so it is `null` here.
 *   - **a session's open DOUBLES its prologue as utterance.** `session/new`
 *     answers `_meta.piAcp.startupInfo` — a banner for an editor (pi's
 *     version, the sections it found) — and then emits THE SAME TEXT as one
 *     ordinary `agent_message_chunk` when the session is announced, so that
 *     clients that draw no such block still show it (`session.ts`'s
 *     `sendStartupInfoIfPending`). The caller drops the doubled chunk
 *     ({@link Leg.prologueIn}); the response's own field is what makes the
 *     match exact rather than a guess at prose.
 *
 * And the rest the capability claims below are the shape of:
 *
 *   - **queueing is the adapter's own, and nothing advertises it.** A
 *     `session/prompt` sent while a turn runs is held in the adapter's turn
 *     queue: it announces "Queued message (position n)." and a
 *     `session_info_update` carrying `_meta.piAcp.{queueDepth, running}`, and
 *     the REQUEST answers when its turn comes. {@link PI}'s `queues` is this
 *     leg's word for it.
 *   - **a failed turn is an error with pi's words**. A model error
 *     answers `session/prompt` with a JSON-RPC error (`prompt-error.ts`'s
 *     `toPromptError`): internal error with the provider's message, or
 *     auth-required with the sign-in methods when the message reads like a
 *     credential failure.
 *   - **usage is reported**: a `usage_update` after each turn, on
 *     `session/new` and on `session/load` (`session.ts`'s `toUsageUpdate`).
 *   - **shell output is read**: a `bash` call's content is a `terminal` block
 *     and its output rides the terminal corners (`terminal_info`,
 *     `terminal_output`, `terminal_exit`), which this leg reads
 *     ({@link PI}'s `terminalOutput`). pi's EDITS arrive as structured `diff`
 *     blocks with `path:line` locations.
 *   - **`session/list` is exact-cwd and says nothing extra.** The request's
 *     `cwd` is honoured by string equality, rows are the protocol's four
 *     fields and `_meta` is an empty object at response level, never a corner
 *     on a row. Titles are pi's own. The page size is the adapter's
 *     (`PAGE_SIZE = 50`, with `nextCursor` a real offset thereafter), and olai
 *     sends no limit and follows no cursor — a directory with more than fifty
 *     stored pi conversations draws the newest page and loses the rest. That
 *     is the AGREED posture, and `website/docs/chat.md` answers the
 *     size-of-the-page question the way the other pi characteristics live
 *     there.
 *   - **`session/load` replays — by the adapter's own map, not pi's store.**
 *     pi-acp keeps a session map of its own (`session-map.json` in its own
 *     directory) and PREFERS it, spawning a fresh `pi --session <file>` at the
 *     mapped path sight-unseen: a map hit whose file is gone is the adapter
 *     failing to start pi, which olai draws with its generic refusal face. A
 *     live load replays user and agent messages and completed tool rows, then
 *     answers with `configOptions` and a `null` prologue.
 *   - **nothing says whose a call was, or that one went BACKGROUND.** pi has
 *     no subagent stamp and no task registry on this wire, so {@link
 *     Leg.parentToolUse}, {@link Leg.spawned} and {@link Leg.backgroundTask}
 *     answer `null` for everything — the losing direction, as it is on omp's
 *     wire too.
 *
 * Authentication: an unauthenticated pi is refused AT `session/new`
 * (`-32000`, "Authentication required") — the panel's refused-conversation
 * face, with `reopen` — and `initialize` advertises one terminal
 * `authMethods` entry (`pi-acp --terminal-login`, which starts pi's own
 * screen), with a `_meta["terminal-auth"]` launch line when the client asks
 * for one. That method runs, in pi-acp 0.0.36's `src/index.ts`, the `pi` the
 * adapter wraps ({@link WRAPS}, else the word `pi`), bare. So the by-hand line
 * {@link PI}'s `terminalAuth` declares is that program with no further words:
 * the path of the pi olai runs, not `<adapter> --terminal-login`, which would
 * look for `pi` on the person's `PATH` and so fail for a downloaded pi.
 */

import { mcpCallBy, type Leg, namedExactly } from "@kolu/acp/engine"

/** The environment key pi-acp reads for the `pi` it wraps — the adapter's own
 *  name for it, spelled once: `./server.ts` fills it when it starts the
 *  adapter, and {@link PI}'s by-hand sign-in line reads it back. */
export const WRAPS = "PI_ACP_PI_COMMAND"

// ── which permissions are answered without asking ──────────────────────

/** The bridge spelling exists for display. Approval belongs to pi's settings,
 * outside ACP, so no permission is answered by recognising this spelling. */
export const spelling = (server: string) => `${server}_`
// Display spelling is not evidence for approval. Keep a bare null: an allow
// keyed on a guessed prefix is the failure this leg must prevent. Pi owns
// its permissions; do not replace this with allowingOurs(spelling).
export const allowedWithoutAsking: Leg["allowedWithoutAsking"] = () => null

// ── the prologue ───────────────────────────────────────────────────────

/** The adapter's own corner of an open response's `_meta`, or `undefined`. */
const piAcpIn = (opened: unknown): { readonly [key: string]: unknown } | undefined => {
  if (typeof opened !== "object" || opened === null) return undefined
  const meta = (opened as { readonly _meta?: unknown })._meta
  if (typeof meta !== "object" || meta === null) return undefined
  const corner = (meta as { readonly piAcp?: unknown }).piAcp
  return typeof corner === "object" && corner !== null
    ? corner as { readonly [key: string]: unknown }
    : undefined
}

/**
 * The banner a session's open announces it is about to double as one ordinary
 * chunk, or `null`. Read POSITIVELY — a non-string, an absent corner, the
 * `null` a `session/load` answers with, all answer `null` and nothing is
 * dropped.
 */
export const prologueIn = (opened: unknown): string | null => {
  const said = piAcpIn(opened)?.["startupInfo"]
  return typeof said === "string" && said !== "" ? said : null
}

// ── steering ───────────────────────────────────────────────────────────

/** The opt-in olai sends with every steer: a steer that finds no turn leaves
 *  the message with olai, which sends it as its own prompt. Without it pi-acp
 *  starts the turn itself (`startedNewTurn`, `detached: true`). */
const STEER_WHEN_IDLE = { steering: { idleBehavior: "promptRequired" } }

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : undefined
}

/**
 * Only `injected` put the message into the running turn. `failed` (pi would
 * not take it) and `promptRequired` (no turn was running, under
 * {@link STEER_WHEN_IDLE}) are not taken, and nor is anything unknown.
 */
export const steerTaken = (answered: unknown): boolean => record(answered)?.["outcome"] === "injected"

/**
 * Only `promptRequired` says no turn was running. pi queues a prompt sent
 * mid-turn, so olai sends a steer pi did not take as an ordinary prompt
 * whichever way it was answered: this changes nothing on pi's screen, and is
 * declared so the leg says what the answer means.
 */
export const steerNoTurn = (answered: unknown): boolean => record(answered)?.["outcome"] === "promptRequired"

/** The extension is advertised at the initialize response's top-level meta. */
export const steeringAdvertised = (initialized: unknown): boolean =>
  record(record(record(initialized)?.["_meta"])?.["steering"])?.["supported"] === true

// ── the leg ────────────────────────────────────────────────────────────

/**
 * pi-acp's answers, beside `olai-plugin-omp`'s `leg.ts`'s: nearest of the legs
 * to that one (plain ACP, steering through the same extension) and
 * deliberately not sharing its files. The `null` bypass is a request that
 * would otherwise be sent and refused, a `session/set_mode` per session.
 */
export const PI: Leg = {
  spelling,
  mcpCall: mcpCallBy(spelling),
  replyIn,
  // Nothing is read off a frame — the corners this adapter writes are its
  // terminal bookkeeping and its queue, and `title` on this wire is display
  // text that `mcpCall` alone reads, for display.
  toolNameIn: () => null,
  // The call id is the model provider's own, passed through, so it says
  // nothing about the tool. Reading one would name a call after a number.
  toolNameOf: () => null,
  allowedWithoutAsking,
  // No attribution, no spawn flag, no task registry: a fan-out renders flat
  // and a background-looking call is a call that finished.
  parentToolUse: () => null,
  spawned: () => null,
  backgroundTask: () => null,
  taskNotification: () => null,
  // `session/list` rows are the protocol's four fields and no corner — the
  // picker says nothing beyond them, never a zero.
  listedIn: () => null,
  prologueIn,
  // The handed servers REACH pi: the pin's adapter ships the bridge —
  // pi-acp (patched, `../acp/patches/README.md`'s `pi-mcp-servers` section)
  // spawns every session's pi with `-e <bridge>` and the session's servers
  // in its env, and pi's own registerTool API makes them real, callable
  // tools. Standing here is therefore the same as the other legs': what
  // olai handed, pi holds. What NO lane can answer is a foreign adapter
  // (the `OLAI_ACP_PI` override lane) — its capability flags are
  // its own claim, and olai's banner is exactly as strong as them, which
  // is the conversation every leg has with its adapter.
  // auto-approval for pi lives in its own settings, outside ACP.
  bypassMode: null,
  // SIGNING IN BY HAND is pi's own screen: the wrapped `pi`, run bare, as
  // pi-acp's `--terminal-login` does (`getPiCommand`, default `pi`).
  terminalAuth: { byHand: [], program: (env) => env[WRAPS] ?? "pi" },
  steering: {
    method: "_session/steering",
    meta: STEER_WHEN_IDLE,
    timeout: "30 seconds",
    taken: steerTaken,
    noTurn: steerNoTurn,
    advertised: steeringAdvertised,
  },
  // YES, and it is THIS LEG'S WORD: nothing at `initialize` advertises a
  // queue. The queue is the adapter's own, and it announces and answers in
  // order.
  queues: () => true,
  // pi-acp forwards no agent-private channel: the model is the `configOptions`
  // picker's, and a change comes back in the method response and a
  // `config_option_update` — the reading below, needed by no subscription here.
  rawMessages: null,
  terminalOutput: true,
  // THE PICKER, READ EXACTLY. pi-acp puts the model in the entry every agent
  // olai talks to puts it in, and its values ARE the ids it reports — so the
  // alias arithmetic one engine over (`@kolu/acp-claude`'s `models.ts`, whose
  // picker offers `sonnet` for `claude-sonnet-5`) is not this adapter's and is
  // not on the path a pi conversation's model name is read through.
  models: { config: "model", nameIn: namedExactly },
}

export function replyIn(rawOutput: unknown): Record<string, unknown> | undefined {
  const outer = record(rawOutput)
  return record(outer?.["details"]) ?? record(outer?.["structuredContent"])
}
