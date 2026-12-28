#!/usr/bin/env bun
/**
 * A `pi-acp` adapter, shaped the way the real one is on the wire.
 *
 * The suite's third scripted agent, and what makes it a WITNESS rather than a
 * mode of one of the others: every frame shape below is **pi-acp 0.0.36
 * driving pi 1.12.0**, read from source at `v0.0.36` and `v1.12.0` (not
 * recorded), where it changed what the 0.0.33 spike captured live
 * (`packages/plugins/pi/src/leg.ts` carries the whole table). None of it is
 * shared with the other engines' fakes:
 *
 *   - **a call id is the model provider's own**, passed through, so this
 *     stand-in mints an invented opaque one (`fake-call-0001`). For every call
 *     but `bash` the announcement's `title` is the tool's name — olai's tools
 *     are registered by the bridge as `<server>_<tool>` — and a call whose
 *     result says `isError` ends `failed`. A bash call's `_meta` corners are
 *     its terminal bookkeeping (`terminal_info`, `terminal_output`,
 *     `terminal_exit`).
 *   - **a `session/new` DOUBLES a prologue as utterance.** The answer's
 *     `_meta.piAcp.startupInfo` is a banner for an editor, and then the SAME
 *     TEXT arrives as one ordinary `agent_message_chunk` — olai is expected to
 *     drop it: the response's own field is what makes the match exact. The
 *     banner's version line is the stand-in pi's (`pi --version`), as pi-acp
 *     reads the version of the pi it runs. A `session/load` answers `null`.
 *   - **the handed `mcpServers` reach pi through the pin's bridge** —
 *     pi-acp patched the way packages/plugins/pi/acp/patches/README.md's
 *     `pi-mcp-servers` section describes: every session spawns with
 *     `PI_ACP_MCP_SERVERS` in its env and a bridge on its `-e` line that
 *     registers them as pi tools. A fake never RUNS pi — the wire shape it
 *     carries from that world is the CAPABILITY answer
 *     (`mcpCapabilities: {http,sse}: true`) and the round trip's frames; the
 *     protocol-true half is `packages/plugins/pi/acp/mcp-bridge/roundtrip.test.js`.
 *   - **it steers**: `initialize` answers
 *     `_meta.steering.supported: true`; `_session/steering` answers
 *     `injected` while a turn runs and, under the opt-in olai sends,
 *     `promptRequired` when idle. The source shows only that injected words
 *     go into the running run (`proc.steer`); that this turn then SAYS them
 *     is the stand-in's staging, so a scenario can see they arrived.
 *     `fail steering` and `slow steering` arm the two other answers.
 *   - **a mid-turn `session/prompt` is held, announced, and answered in
 *     order** — for real, one at a time: "Queued message (position 1).", a
 *     `session_info_update` carrying `_meta.piAcp.{queueDepth, running}`,
 *     "Starting queued message. (n remaining)" when its turn comes
 *     (`session.ts`'s `startNextQueuedTurn`), and the request answered then.
 *   - **a failed turn is a JSON-RPC error with pi's words**
 *     (`toPromptError`), and a `usage_update` follows every turn, `session/new`
 *     and `session/load`.
 *   - **no bypass mode**: `session/set_mode` answers `-32602` (the modes are
 *     pi's thinking levels).
 *   - **the model is a `configOptions` select** (`id: "model"`) beside a
 *     thought-level one, and a change comes back in the method RESPONSE.
 *
 * `OLAI_FAKE_PI_STORED` works the way the other agents' does: unset means
 * nothing is stored; set means `session/list` answers (scoped EXACTLY to the
 * request's `cwd`, as the real one filters) and `session/load` replays.
 *
 * It lives beside a stub `pi` in a directory of its own because the row is a
 * PAIR — the adapter from `OLAI_ACP_PI`, the agent from `OLAI_PI` (or from
 * the copy agent-distro downloads under the name `pi`) — and whether this
 * machine "has pi" is a property of the scenario, not of the laptop the run
 * is on. The stub answers `--version` and nothing else: the adapter is handed
 * its path as `PI_ACP_PI_COMMAND` and a scripted adapter spawns nothing.
 *
 * Behaviour is keyed on the prompt text:
 *
 *   hello          one chunk of prose and an `end_turn`
 *   slow           a bash call with the real one's terminal corners, HELD
 *                  until a scenario says when; what is steered into it is
 *                  said, or done, while it runs
 *   silent         an empty answer: a `usage_update` and `end_turn`, nothing
 *                  said
 *   fail           a model error: the turn answers with a JSON-RPC error in
 *                  the provider's own (invented) words
 *   mcp read title <node> / mcp done <node> / mcp fail
 *                  one of olai's tools through the bridge; `mcp fail` asks for
 *                  a node that is not there, so the tool fails
 *   fail steering  every `_session/steering` from here on answers `failed`
 *   slow steering  every `_session/steering` from here on is answered only
 *                  once the turn it arrived in has stopped
 *   anything       `pi says: <text>`
 */

import { announced, wrapped, type CallToolResult } from "olai-plugin-pi/testlib";
import { randomUUID } from "node:crypto";
import { realpathSync, writeFileSync } from "node:fs";

import { commandLine } from "@olai/tests/agent/command.ts";
import { readMessages } from "@olai/tests/harness/ndjson.ts";
import { emitter, released, speaking } from "@olai/tests/harness/scripted.ts";
import { LOGIN_RAN } from "./marks.ts";

/** STARTED AS ITS OWN SIGN-IN — the `--terminal-login` the `terminal` method
 *  names. The real one runs pi's own screen, which needs a person at a
 *  terminal; olai only ever SHOWS a command for it, so this copy LEAVES A MARK
 *  in the directory it was started in, and a scenario can pass only if olai
 *  never starts it. */
if (process.argv.includes("--terminal-login")) {
  try {
    writeFileSync(`${process.cwd()}/${LOGIN_RAN}`, process.argv.join(" "));
  } catch {
    // A directory that cannot be written to is not this fake's business.
  }
  process.exit(1);
}

const emit = emitter(process.stdout);
const { notify, refuse, respond, take } = speaking(emit, "pi");

/**
 * WHICH `pi` THIS ADAPTER WAS HANDED, read the way codex's fake reads its
 * codex: the row is a PAIR, and the half olai downloads is the agent, not the
 * adapter. The wrapper a downloaded copy is exports `OLAI_FAKE_COPY` into the
 * program it wraps — which is `pi`, a stub this adapter never runs except for
 * this one question — so the copy number arrives here only through `pi
 * --version`, and a conversation can say which copy of pi it is running. The
 * same answer names the version the banner prints, as pi-acp asks the pi it
 * runs (`PI_ACP_PI_COMMAND`) for it.
 */
const handed = process.env["PI_ACP_PI_COMMAND"];
let piVersion: string | null = null;
if (handed !== undefined && handed !== "") {
  const version = Bun.spawnSync([handed, "--version"]).stdout.toString();
  const copy = /copy (\S+)/.exec(version)?.[1];
  if (copy !== undefined && copy !== "none") process.env["OLAI_FAKE_COPY"] = copy;
  piVersion = /^pi (\S+)/.exec(version)?.[1] ?? null;
}

const cwd = process.cwd();

/** The request names THIS DIRECTORY? `getcwd(2)` answers the PHYSICAL
 *  spelling — `/var/folders/…` is `/private/var/folders/…` on darwin — and a
 *  client may ask in whichever spelling started it ({@link cwd} is this
 *  process's own answer already). One tree, either spelling, the other side
 *  of the wire's string-equality contract read generously. */
const thisTree = (candidate: unknown): boolean =>
  typeof candidate === "string" &&
  (candidate === cwd || realpathSync(candidate) === cwd);

/** A turn that gave up because somebody pressed cancel. */
class Cancelled extends Error {}

/** A turn pi ended with a model error: answered as a JSON-RPC error carrying
 *  the provider's words (`toPromptError`, internal error). */
class Failed extends Error {}

const STORED = process.env.OLAI_FAKE_PI_STORED ?? "";

/** The one stored conversation, when a scenario asked for one. */
const STORED_SESSION = "pi_stored_session";

let sessionId = "";
let mcp: { url: string; headers: Record<string, string>; name: string } | null = null;

let nextCall = 0;

/** An opaque call id, invented: the real one is the model provider's own. */
const callId = (): string => `fake-call-${String(++nextCall).padStart(4, "0")}`;

// ── talking to olai's own MCP server ───────────────────────────────────

const callMcp = async (
  method: string,
  params: unknown,
): Promise<Record<string, unknown>> => {
  if (mcp === null) throw new Error("no MCP server was configured");
  const response = await fetch(mcp.url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...mcp.headers,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++nextCall, method, params }),
  });
  if (response.status === 202) return {};
  const body = (await response.json()) as { result?: Record<string, unknown> };
  return body.result ?? {};
};

// ── the frames ─────────────────────────────────────────────────────────

const update = (value: Record<string, unknown>): void => {
  notify("session/update", { sessionId, update: value });
};

const say = (text: string): void => {
  update({ sessionUpdate: "agent_message_chunk", content: { type: "text", text } });
};

/** The banner, spelled once: the response announces it and one chunk doubles
 *  it, byte for byte — the exactness IS the protocol detail under test.
 *
 *  THE SHAPE IS THE REAL ONE'S — `buildStartupInfo` in the pin's source: a
 *  version header (the pi it runs), a rule, then markdown SECTIONS for
 *  whatever it found, the whole thing trimmed with a trailing blank line and
 *  sent as ONE chunk. The sections are invented. */
const banner = (): string =>
  `${piVersion === null ? "" : `pi v${piVersion}\n---\n\n`}## Context\n- /served/AGENTS.md\n\n`;

/** What pi reports of the context after a turn, as pi-acp sends it
 *  (`toUsageUpdate`): the tokens held and the window. Invented numbers. */
const usage = (): void => {
  update({ sessionUpdate: "usage_update", used: 12_345, size: 200_000 });
};

/** Running or not, as the real adapter says it: a `session_info_update` whose
 *  only content is the queue corner. */
const info = (running: boolean, queueDepth: number): void => {
  update({ sessionUpdate: "session_info_update", _meta: { piAcp: { queueDepth, running } } });
};

/** One of olai's tools, through the bridge: announced under its tool name as
 *  title, then completed with pi's tool result, `failed` when it says
 *  `isError`. */
const bridged = async (tool: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
  const toolCallId = callId();
  update({ sessionUpdate: "tool_call", toolCallId, ...announced(mcp?.name ?? "olai", tool, args), status: "in_progress" });
  const result = await callMcp("tools/call", { name: tool, arguments: args });
  update({ sessionUpdate: "tool_call_update", toolCallId, ...wrapped(result as unknown as CallToolResult) });
  return result;
};

// ── turns ──────────────────────────────────────────────────────────────

/** What one turn is: the state a `session/cancel` or a steer reaches in. */
interface Turn {
  cancelled: boolean;
  /** What has been steered into this turn and not yet acted on, in order. */
  readonly steered: string[];
  /** Settled when the turn has stopped — ended, or been cancelled — which is
   *  what a `slow steering` answer waits on. */
  readonly stopped: PromiseWithResolvers<void>;
}

/** The turn running now, or `null` between turns. */
let current: Turn | null = null;

/** Whether `_session/steering` answers `failed` from here on. */
let steerFails = false;

/** Whether `_session/steering` waits for the turn it arrived in to stop. */
let steerSlow = false;

/**
 * Act on what was steered in, INSIDE the turn that is still running: the turn
 * says the words, or for `done <node>` runs olai's write, before it looks for
 * its release again.
 */
const takeSteering = async (mine: Turn): Promise<void> => {
  for (const text of mine.steered.splice(0)) {
    const said = commandLine(text);
    if (said.startsWith("done ")) {
      const node = said.slice("done ".length).trim();
      await bridged("outlines_done", { id: node });
      say(` — steered mid-turn: marked \`${node}\` done.`);
      continue;
    }
    say(` — steered mid-turn: ${text}`);
  }
};

const turn = async (text: string, mine: Turn): Promise<string> => {
  const said = commandLine(text);

  // WHICH FETCHED COPY THIS CONVERSATION IS RUNNING. agent-distro's copy is
  // reached through a wrapper that exports `OLAI_FAKE_COPY`; `none` is the
  // adapter run directly, as `OLAI_ACP_PI` names it.
  if (said.includes("which copy")) {
    say(`copy: ${process.env.OLAI_FAKE_COPY ?? "none"}`);
    return "end_turn";
  }

  if (said === "slow") {
    // The bash call as the real one announces it: a terminal content block,
    // the terminal corner, the command as title — and then held, so a mid-turn
    // message lands on a turn that is visibly running.
    const toolCallId = callId();
    update({
      sessionUpdate: "tool_call",
      toolCallId,
      title: "sleep 30",
      kind: "execute",
      status: "in_progress",
      rawInput: { command: "sleep 30" },
      content: [{ type: "terminal", terminalId: toolCallId }],
      _meta: { terminal_info: { terminal_id: toolCallId, cwd } },
    });
    update({ sessionUpdate: "tool_call_update", toolCallId,
      _meta: { terminal_output: { terminal_id: toolCallId, data: "pi command started\n" } } });
    await released(cwd, async () => {
      if (mine.cancelled) throw new Cancelled();
      await takeSteering(mine);
    });
    await takeSteering(mine);
    update({
      sessionUpdate: "tool_call_update",
      toolCallId,
      status: "completed",
      _meta: {
        terminal_output: { terminal_id: toolCallId, data: "(no output)" },
        terminal_exit: { terminal_id: toolCallId, exit_code: 0, signal: null },
      },
    });
    say("done dawdling");
    return "end_turn";
  }

  if (said === "silent") {
    // AN EMPTY ANSWER: the model finished and said nothing. Not an error —
    // pi-acp makes those an error answer (`fail`) — so the turn ends
    // `end_turn` with only its usage report.
    return "end_turn";
  }

  if (said === "fail") {
    // A MODEL ERROR, as pi-acp answers it: the prompt fails with the
    // provider's own words. The words are invented.
    throw new Failed("The invented provider is out of credit for this model");
  }

  if (said === "fail steering") {
    steerFails = true;
    say("steering fails from here on.");
    return "end_turn";
  }

  if (said === "slow steering") {
    steerSlow = true;
    say("steering will answer slowly from here on.");
    return "end_turn";
  }

  if (said.startsWith("mcp read title ") || said.startsWith("mcp done ") || said === "mcp fail") {
    const read = said.startsWith("mcp read title ");
    const node = said === "mcp fail"
      ? "no-such-node"
      : said.slice(read ? "mcp read title ".length : "mcp done ".length).trim();
    const result = await bridged(read ? "outlines_read" : "outlines_done", { id: node });
    say(JSON.stringify(result));
    return "end_turn";
  }

  if (said.startsWith("done ")) {
    // An ordinary prompt asking for the write: what a failed steer's words
    // become once olai sends them as a prompt, which pi queues mid-turn.
    const node = said.slice("done ".length).trim();
    await bridged("outlines_done", { id: node });
    say(`marked ${node} done`);
    return "end_turn";
  }

  if (said === "hello") {
    say("pi says: hello");
    return "end_turn";
  }

  say(`pi says: ${said}`);
  return "end_turn";
};

// ── the protocol ───────────────────────────────────────────────────────

let currentModel = "litellm/kimi-k3";

/** The pickers, as the real answer carries them: the model the panel's header
 *  follows, and a THOUGHT-LEVEL select beside it — the two facts a reader of
 *  "the model is the `model` select" has to survive reading past. */
const configOptions = () => [
  {
    type: "select",
    id: "model",
    category: "model",
    name: "Model",
    currentValue: currentModel,
    options: [
      { value: "litellm/kimi-k3", name: "litellm/kimi-k3" },
      { value: "litellm/claude-opus-4-6", name: "litellm/claude-opus-4-6" },
    ],
  },
  {
    type: "select",
    id: "thought_level",
    category: "thought_level",
    name: "Thinking",
    currentValue: "medium",
    options: [
      { value: "off", name: "Thinking: off" },
      { value: "medium", name: "Thinking: medium" },
      { value: "high", name: "Thinking: high" },
    ],
  },
];

const modes = () => ({
  currentModeId: "medium",
  availableModes: [
    { id: "off", name: "Thinking: off" },
    { id: "medium", name: "Thinking: medium" },
    { id: "high", name: "Thinking: high" },
  ],
});

/** ONE TURN AT A TIME — the chain is the claim, the same shape the other
 *  fake's is for the same reason. */
let queue: Promise<unknown> = Promise.resolve();

/** THE TWO FACTS THE ANNOUNCEMENT IS READ OFF, kept apart: the RUNNING turn
 *  is not in the WAITING count, and an arriving prompt's POSITION is one past
 *  how many already wait. */
let waiting = 0;

/** Somebody pressed cancel: what is running gives up, what is waiting answers
 *  `cancelled`. Reset once the chain drains. */
let cancelled = false;

const promptText = (params: Record<string, unknown>): string =>
  ((params["prompt"] ?? []) as ReadonlyArray<Record<string, unknown>>)
    .map((block) => (block["type"] === "text" ? String(block["text"] ?? "") : ""))
    .join("");

const handle = async (message: Record<string, unknown>): Promise<void> => {
  const id = message["id"];
  const method = message["method"];
  const params = (message["params"] ?? {}) as Record<string, unknown>;

  if (method === undefined) {
    take(id)?.(message["result"] ?? null);
    return;
  }

  switch (method) {
    case "initialize": {
      // The sign-in method as pi-acp sends it (`auth.ts`'s `getAuthMethods`):
      // one `terminal` entry, with a `_meta["terminal-auth"]` launch line when
      // the client asks for one. That line names the adapter itself only when
      // it was started by `node` with a `.js` file (`terminalAuthLaunchSpec`:
      // argv0, argv1, `--terminal-login`); started any other way it names a
      // bare `pi-acp`. olai's build starts it by `node` with its
      // `dist/index.js`, so the real line names the adapter. This copy runs
      // under bun, and names itself anyway to stand in for that case: a client
      // that ran the method would start THIS file, and it would leave its mark.
      const capabilities = (params["clientCapabilities"] ?? {}) as Record<string, unknown>;
      const corner = (capabilities["_meta"] ?? {}) as Record<string, unknown>;
      respond(id, {
        protocolVersion: 1,
        agentInfo: { name: "pi-acp", title: "pi ACP adapter", version: "0.0.36" },
        authMethods: [
          {
            id: "pi_terminal_login",
            name: "Launch pi in the terminal",
            description: "Start pi in an interactive terminal to configure API keys or login",
            type: "terminal",
            args: ["--terminal-login"],
            env: {},
            ...(corner["terminal-auth"] === true
              ? { _meta: { "terminal-auth": { command: process.argv[0], args: [process.argv[1], "--terminal-login"], label: "Launch pi" } } }
              : {}),
          },
        ],
        _meta: { steering: { supported: true } },
        agentCapabilities: {
          loadSession: true,
          mcpCapabilities: { http: true, sse: true },
          promptCapabilities: { image: true, audio: false, embeddedContext: false },
          sessionCapabilities: { list: {}, close: {}, delete: {} },
        },
      });
      return;
    }

    case "session/new": {
      const servers = (params["mcpServers"] ?? []) as ReadonlyArray<Record<string, unknown>>;
      const http = servers.find((server) => server["type"] === "http");
      if (http !== undefined) {
        const headers = (http["headers"] ?? []) as ReadonlyArray<{ name: string; value: string }>;
        mcp = {
          url: String(http["url"]),
          name: String(http["name"]),
          headers: Object.fromEntries(headers.map((header) => [header.name, header.value])),
        };
      }
      // NEW EVERY TIME, as a real agent's is: every chat runs a process of
      // its own, and olai remembers what it told a conversation by its id.
      sessionId = `pi_new_${randomUUID()}`;
      const said = banner();
      respond(id, {
        sessionId,
        configOptions: configOptions(),
        models: {
          availableModels: [{ modelId: currentModel, name: currentModel }],
          currentModelId: currentModel,
        },
        modes: modes(),
        _meta: { piAcp: { startupInfo: said } },
      });
      // The doubling, delivered exactly the way the real one delivers it: the
      // byte-same string, as ONE chunk, behind the response — and then the
      // usage report a new session gets.
      setTimeout(() => {
        say(said);
        usage();
      }, 0);
      return;
    }

    case "session/list":
      // Scoped to the request's OWN directory — the real one reads pi's own
      // store and compares the string; this one says it about a DIRECTORY
      // (see {@link thisTree}), and answers the row in the REQUEST's
      // spelling, whose spelling the store would carry is something a fake
      // cannot know.
      respond(id, {
        sessions:
          STORED === "" || !thisTree(params["cwd"])
            ? []
            : [{
              sessionId: STORED_SESSION,
              cwd: String(params["cwd"]),
              title: "a pi conversation",
              updatedAt: "2026-08-21T09:00:00Z",
            }],
        nextCursor: null,
        _meta: {},
      });
      return;

    case "session/load": {
      sessionId = String(params["sessionId"]);
      // History first, the answer after — which is also the real one's order.
      update({ sessionUpdate: "user_message_chunk", content: { type: "text", text: "what did we say" } });
      update({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: "pi remembers this conversation" } });
      usage();
      respond(id, {
        configOptions: configOptions(),
        models: {
          availableModels: [{ modelId: currentModel, name: currentModel }],
          currentModelId: currentModel,
        },
        modes: modes(),
        _meta: { piAcp: { startupInfo: null } },
      });
      return;
    }

    case "session/set_mode":
      // The thinking levels and nothing else — which is why olai's pi leg
      // asks for no permission mode at all.
      refuse(id, -32602, `Unknown modeId: ${String(params["modeId"])}`);
      return;

    case "session/set_config_option": {
      const configId = String(params["configId"]);
      if (configId !== "model" && configId !== "thought_level") {
        refuse(id, -32602, `Unknown config option: ${configId}`);
        return;
      }
      if (configId === "model") currentModel = String(params["value"]);
      respond(id, { configOptions: configOptions() });
      return;
    }

    case "_session/steering": {
      // WHETHER A TURN IS RUNNING IS READ WHEN THE ANSWER IS SENT, which with
      // `slow steering` armed is after the turn the steer arrived in has
      // stopped — so the answer is decided by order. `promptRequired` is the
      // answer to the opt-in olai sends (`_meta.steering.idleBehavior`);
      // without it pi-acp starts the turn itself (`startedNewTurn`).
      const words = promptText(params);
      const meta = (params["_meta"] ?? {}) as Record<string, unknown>;
      const idleBehavior = ((meta["steering"] ?? {}) as Record<string, unknown>)["idleBehavior"];
      const answer = (aimedStopped = false): void => {
        if (steerFails) {
          respond(id, { outcome: "failed" });
          return;
        }
        if (aimedStopped || current === null || current.cancelled) {
          respond(id, idleBehavior === "promptRequired"
            ? { outcome: "promptRequired", reason: "noRunningTurn" }
            : { outcome: "startedNewTurn", detached: true });
          return;
        }
        current.steered.push(words);
        respond(id, { outcome: "injected" });
      };
      const aimed = current;
      if (steerSlow && aimed !== null) void aimed.stopped.promise.then(() => answer(true));
      else answer();
      return;
    }

    case "session/prompt": {
      const text = promptText(params);
      if (current !== null || waiting > 0) {
        // HELD, ANNOUNCED, ANSWERED WHEN ITS TURN COMES. The position counts
        // the running turn's country too: one ahead is one wait.
        waiting += 1;
        say(`Queued message (position ${waiting}).`);
        info(true, waiting);
      }
      queue = queue
        .then(async () => {
          const queued = waiting > 0;
          if (queued) waiting -= 1;
          if (cancelled) {
            info(false, waiting);
            respond(id, { stopReason: "cancelled" });
            return;
          }
          if (queued) say(`Starting queued message. (${waiting} remaining)`);
          const mine: Turn = { cancelled: false, steered: [], stopped: Promise.withResolvers<void>() };
          current = mine;
          try {
            const stopReason = await turn(text, mine);
            usage();
            respond(id, { stopReason });
          } catch (cause) {
            if (cause instanceof Failed) refuse(id, -32603, cause.message);
            else respond(id, { stopReason: "cancelled" });
          } finally {
            mine.stopped.resolve();
            current = null;
            // With nothing waiting the queue says it is empty; otherwise the
            // next turn's "Starting queued message" is what follows
            // (`startNextQueuedTurn`).
            if (waiting === 0) info(false, 0);
          }
        });
      return;
    }

    case "session/cancel":
      cancelled = true;
      if (current !== null) current.cancelled = true;
      // A cancel clears what waits, and says so (`session.ts`'s `cancel`).
      if (waiting > 0) {
        say("Cleared queued prompts.");
        info(current !== null, 0);
      }
      void queue.then(() => {
        cancelled = false;
      });
      return;

    default:
      if (id !== undefined) refuse(id, -32601, `method not found: ${String(method)}`);
      return;
  }
};

readMessages<Record<string, unknown>>(process.stdin, (message) => {
  void handle(message);
});
