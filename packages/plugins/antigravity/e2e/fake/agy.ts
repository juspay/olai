#!/usr/bin/env bun
/**
 * An `agy acp` server, shaped the way the real one is on the wire.
 *
 * WHERE THE SHAPES COME FROM (`packages/plugins/antigravity/src/leg.ts`'s
 * header; the frames themselves are `olai-plugin-antigravity/testlib`'s).
 *
 * **`agy` 1.6.4, one turn recorded on 2026-12-27** — an MCP tool loaded on
 * demand, which is how `agy` loads olai's tools by default:
 *
 *   - before the call, two `read_file` lookups of `agy`'s own copy of the
 *     server's `instructions.md` and the tool's `<tool>.json`, announced
 *     together and completed together (`lookup`, `lookedUp`), not asked about
 *     in `auto`. The one recorded turn called one tool once, so every call
 *     here makes them;
 *   - the call itself through the builtin `call_mcp_tool`, kind `execute`,
 *     with `{ Arguments, ServerName, ToolName }` under `rawInput` and `args`
 *     (`onDemand`), in this order: `in_progress`; `pending` with `ESCALATED`
 *     as `_meta`; a `session/request_permission` whose `toolCall` carries the
 *     same frame, with `ESCALATED` beside it and `OPTIONS` (**Allow**, then
 *     **Deny**); on an allow `in_progress` again, then `completed` with the
 *     tool's text under `rawOutput` and as one content block (`completed`);
 *   - `session/new` answers `configOptions` with a `model` select (category
 *     `model`), a thought-level select and a mode select, beside `models` and
 *     `modes` objects; `session/set_mode` to `auto` is answered.
 *
 * **`agy` 1.5.19, last recorded** and still documented by Google's MCP page
 * for a tool loaded up front: the call named `mcp_<server>_<tool>` in its
 * `name` field, kind `other`, arguments under `rawInput` and `args`
 * (`upFront`), asked about with the same frame; `initialize` advertising
 * `mcpCapabilities.http`, `loadSession` and `sessionCapabilities.list`, and
 * listing a `terminal-login` method of type `terminal` among its sign-in
 * methods (the method ids are Google's page's).
 *
 * THE ACP SPECIFICATION'S PLAIN SHAPE, because nothing recorded them: a
 * refused question ending the call `failed`, a failing tool ending it
 * `failed`, `session/load` and its replay, `session/cancel`, a refused
 * `session/set_mode`, a call that states no server, and a prompt sent while a
 * turn runs. This fake does not act out Google's mid-turn steering.
 *
 * EVERY VALUE IS INVENTED: ids, model names, labels, text.
 *
 * It refuses loudly unless started as `acp --process-per-session`, the one
 * command line olai's engine uses, so a spawn that drops the flag fails here.
 * Started as `acp --login`, it writes `LOGIN_MARKER` (`testlib`) in its
 * directory first, so a scenario can say that nothing started a sign-in.
 *
 * `OLAI_FAKE_ANTIGRAVITY_STORED`: unset means nothing is stored; set means
 * `session/list` answers one conversation and `session/load` replays it.
 *
 * Behaviour is keyed on the prompt text:
 *
 *   hello               one chunk of prose
 *   done <node>         on demand: calls olai's `outlinesDone` through
 *                       `call_mcp_tool`, asking first, and runs it if allowed
 *   foreign             on demand: the same call with a `ServerName` olai did
 *                       not hand; reaches nothing
 *   nameless            on demand: a `call_mcp_tool` that states no server;
 *                       reaches nothing
 *   eager done <node>   up front: calls `mcp_olai_outlinesDone`, asking first
 *   eager shadow <node> up front: announces `mcp_olai_outlines_done` — a name
 *                       another server can hold — and calls nothing of olai's
 *   settings            says the session's current option values
 *   anything            `agy says: <text>`
 */

import { randomUUID } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import {
  completed,
  ESCALATED,
  LOGIN_MARKER,
  lookedUp,
  lookedUpFiles,
  lookup,
  onDemand,
  OPTIONS,
  REFUSE_MODE_MARKER,
  upFront,
  type CallToolResult,
} from "olai-plugin-antigravity/testlib";

import { commandLine } from "@olai/tests/agent/command.ts";
import { readMessages } from "@olai/tests/harness/ndjson.ts";
import { emitter, speaking } from "@olai/tests/harness/scripted.ts";

const args = process.argv.slice(2);

/** THE FIRST THING A FETCHED COPY IS ASKED, and so the first thing this file
 *  answers — before the command-line refusal below, which is about how olai
 *  starts a CONVERSATION. agent-distro runs `<program> --version` on a copy it
 *  has just put in the store and takes a line on stdout and exit 0 as the copy
 *  working (`olai-plugin-agent-distro`'s `steps.ts`).
 *
 *  IT NAMES WHICH DOWNLOADED COPY IT IS, because olai draws this line on the
 *  agent line: two copies with one version make "the newer copy's version is
 *  on screen" unassertable. `OLAI_FAKE_COPY` is exported by the wrapper a
 *  published copy is (`olai-plugin-agent-distro/testlib`), so the program
 *  `OLAI_AGY` names — which has no wrapper — prints the plain line. */
if (args.includes("--version")) {
  const copy = process.env["OLAI_FAKE_COPY"];
  process.stdout.write(`agy 0.0.0-fake${copy === undefined ? "" : ` copy ${copy}`}\n`);
  process.exit(0);
}

if (args[0] === "acp" && args.includes("--login")) {
  writeFileSync(join(process.cwd(), LOGIN_MARKER), args.join(" "));
  process.stderr.write("the fake agy does not sign anybody in\n");
  process.exit(1);
}

if (args.length !== 2 || args[0] !== "acp" || args[1] !== "--process-per-session") {
  process.stderr.write(
    `fake agy: started as \`agy ${args.join(" ")}\`; olai must start \`agy acp --process-per-session\`\n`,
  );
  process.exit(2);
}

const emit = emitter(process.stdout);
const { notify, refuse, request, respond, take } = speaking(emit, "agy");

const STORED = process.env.OLAI_FAKE_ANTIGRAVITY_STORED ?? "";
const STORED_SESSION = "fake-agy-stored";

let sessionId = "";
let nextCall = 0;
let mcp: { url: string; headers: Record<string, string>; name: string } | null = null;

// ── the session's options ──────────────────────────────────────────────

const values: Record<string, string> = {
  model: "invented-model-a",
  thought_level: "middling",
  mode: "standard",
};

/** Each model and mode once: the `configOptions` selects and the `models` /
 *  `modes` objects beside them are two readings of the same list. */
const MODELS = [
  { value: "invented-model-a", name: "Invented Model A" },
  { value: "invented-model-b", name: "Invented Model B" },
];
/** `auto` is the one id olai asks for (`../../src/leg.ts`'s `bypassMode`); the
 *  session opens in `standard`, so a session found in `auto` is one olai moved. */
const MODES = [
  { value: "standard", name: "Standard", description: "An invented ordinary mode." },
  { value: "auto", name: "Auto", description: "An invented description of the auto mode." },
  { value: "careful", name: "Careful", description: "An invented cautious mode." },
];

const configOptions = () => [
  { id: "model", name: "Model", category: "model", type: "select", currentValue: values["model"], options: MODELS },
  {
    id: "thought_level",
    name: "Thinking",
    category: "thought_level",
    type: "select",
    currentValue: values["thought_level"],
    options: [
      { value: "light", name: "Light" },
      { value: "middling", name: "Middling" },
      { value: "deep", name: "Deep" },
    ],
  },
  { id: "mode", name: "Mode", category: "mode", type: "select", currentValue: values["mode"], options: MODES },
];

const opening = () => ({
  configOptions: configOptions(),
  models: {
    availableModels: MODELS.map(({ value, name }) => ({ modelId: value, name })),
    currentModelId: values["model"],
  },
  modes: {
    currentModeId: values["mode"],
    availableModes: MODES.map(({ value, name }) => ({ id: value, name })),
  },
});

// ── talking to olai's own MCP server ───────────────────────────────────

const callMcp = async (method: string, params: unknown): Promise<Record<string, unknown>> => {
  if (mcp === null) throw new Error("no MCP server was configured");
  const response = await fetch(mcp.url, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...mcp.headers },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++nextCall, method, params }),
  });
  if (response.status === 202) return {};
  const body = (await response.json()) as { result?: Record<string, unknown> };
  return body.result ?? {};
};

// ── the frames ─────────────────────────────────────────────────────────

const say = (text: string): void => {
  notify("session/update", { sessionId, update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text } } });
};

/** A permission's answer, as the client sends it. */
const allowed = (answer: unknown): boolean => {
  const outcome = (answer as { outcome?: { outcome?: string; optionId?: string } } | null)?.outcome;
  return outcome?.outcome === "selected" && outcome.optionId === OPTIONS[0]?.optionId;
};

/**
 * The two lookups `agy` 1.6.4 made before calling a tool on demand: its own
 * copy of the server's instructions and of the tool's description, announced
 * together and completed together, not asked about in `auto`.
 */
const lookUp = (server: string, tool: string): void => {
  const [instructions, description] = lookedUpFiles(server, tool);
  const reads = [
    { path: instructions, text: "# Invented instructions\n\nAn invented line about this server." },
    { path: description, text: JSON.stringify({ name: tool, description: "An invented description." }, null, 2) },
  ].map((read) => ({ ...read, toolCallId: `call_fake_${++nextCall}`, frame: lookup(read.path, process.cwd()) }));
  for (const { toolCallId, frame } of reads) {
    notify("session/update", { sessionId, update: { sessionUpdate: "tool_call", toolCallId, ...frame, status: "in_progress" } });
  }
  for (const { toolCallId, frame, text } of reads) {
    notify("session/update", {
      sessionId,
      update: { sessionUpdate: "tool_call_update", toolCallId, ...frame, status: "completed", ...lookedUp(text) },
    });
  }
};

/** A call's announcement, whichever way it was loaded (`onDemand`, `upFront`). */
interface Announced {
  readonly name: string;
  readonly title: string;
  readonly kind: string;
  readonly rawInput: unknown;
  readonly args: unknown;
}

/** The olai tool a call to `server` runs here: the stand-in knows, and the real
 *  agent does not, that the server `session/new` handed is reached at its URL
 *  under the tool's jointless name. A call to any other server, or to none,
 *  reaches nothing here. */
const reaching = (server: string | undefined, tool: string, args: Record<string, unknown>) =>
  server !== undefined && server === mcp?.name ? { tool, args } : null;

/**
 * One MCP tool call, the part both ways share: announce, ask, and only on an
 * allow call the tool and complete. A refusal ends the call `failed`. `meta`
 * is what the way it was loaded puts on the `pending` update and beside the
 * request's `toolCall`.
 */
const askThenComplete = async (
  frame: Announced,
  meta: { readonly _meta?: typeof ESCALATED },
  reaches: { tool: string; args: Record<string, unknown> } | null,
): Promise<Record<string, unknown> | null> => {
  const toolCallId = `call_fake_${++nextCall}`;
  notify("session/update", { sessionId, update: { sessionUpdate: "tool_call", toolCallId, ...frame, status: "in_progress" } });
  notify("session/update", { sessionId, update: { sessionUpdate: "tool_call_update", toolCallId, ...frame, status: "pending", ...meta } });
  const answer = await request("session/request_permission", {
    sessionId,
    toolCall: { sessionUpdate: "tool_call", toolCallId, ...frame, status: "pending" },
    options: OPTIONS,
    ...meta,
  });
  if (!allowed(answer)) {
    notify("session/update", { sessionId, update: { sessionUpdate: "tool_call_update", toolCallId, ...frame, status: "failed" } });
    return null;
  }
  notify("session/update", { sessionId, update: { sessionUpdate: "tool_call_update", toolCallId, ...frame, status: "in_progress" } });
  // ANOTHER SERVER'S TOOL IS NOBODY'S HERE. The real `agy` would send it
  // elsewhere, and olai's own server is the only one this stand-in has: calling
  // it with the other server's tool name would be a shape the real agent never
  // produces and a call the scenario is not about. It still COMPLETES, because
  // a person allowed it; what it does not do is reach olai.
  if (reaches === null) {
    notify("session/update", { sessionId, update: { sessionUpdate: "tool_call_update", toolCallId, ...frame, status: "completed" } });
    return {};
  }
  const result = await callMcp("tools/call", { name: reaches.tool, arguments: reaches.args });
  notify("session/update", {
    sessionId,
    update: {
      sessionUpdate: "tool_call_update",
      toolCallId,
      ...frame,
      status: result["isError"] === true ? "failed" : "completed",
      ...completed(result as unknown as CallToolResult),
    },
  });
  return result;
};

/** A call ON DEMAND, as `agy` 1.6.4 was recorded making one: the lookups (for a
 *  call that names a server to look up), then `call_mcp_tool` with
 *  `ESCALATED` as its `_meta`. */
const callOnDemand = (server: string | undefined, tool: string, args: Record<string, unknown>) => {
  if (server !== undefined) lookUp(server, tool);
  return askThenComplete(onDemand(server, tool, args), { _meta: ESCALATED }, reaching(server, tool, args));
};

/** A call UP FRONT, as `agy` 1.5.19 made one and Google's page still documents
 *  for an eager tool: `mcp_<server>_<tool>`, no lookups, no `_meta`. */
const callUpFront = (server: string, tool: string, args: Record<string, unknown>) =>
  askThenComplete(upFront(server, tool, args), {}, reaching(server, tool, args));

// ── turns ──────────────────────────────────────────────────────────────

const turn = async (text: string): Promise<string> => {
  const said = commandLine(text);

  // WHICH FETCHED COPY THIS CONVERSATION IS RUNNING. agent-distro's copy is
  // reached through a wrapper that exports `OLAI_FAKE_COPY`; `none` is this
  // file run directly, as `OLAI_AGY` names it.
  if (said.includes("which copy")) {
    say(`copy: ${process.env.OLAI_FAKE_COPY ?? "none"}`);
    return "end_turn";
  }

  if (said === "hello") {
    say("agy says: hello");
    return "end_turn";
  }

  // ON DEMAND, as 1.6.4 calls olai's tools by default, naming the handed
  // server.
  if (said.startsWith("done ")) {
    const node = said.slice("done ".length).trim();
    const result = await callOnDemand(mcp?.name ?? "olai", "outlinesDone", { id: node });
    say(result === null ? `not allowed to mark ${node} done` : `marked ${node} done`);
    return "end_turn";
  }

  if (said === "foreign") {
    const result = await callOnDemand("elsewhere", "outlinesDone", { id: "kitchen" });
    say(result === null ? "the other server's call was refused" : "the other server's call ran");
    return "end_turn";
  }

  // NO SERVER STATED: nothing recorded such a call, and nothing here knows
  // where it would go.
  if (said === "nameless") {
    const result = await callOnDemand(undefined, "outlinesDone", { id: "kitchen" });
    say(result === null ? "the nameless call was refused" : "the nameless call ran");
    return "end_turn";
  }

  // UP FRONT, olai's own tool under its jointless name.
  if (said.startsWith("eager done ")) {
    const node = said.slice("eager done ".length).trim();
    const result = await callUpFront(mcp?.name ?? "olai", "outlinesDone", { id: node });
    say(result === null ? `not allowed to mark ${node} done` : `marked ${node} done`);
    return "end_turn";
  }

  // A NAME ANOTHER SERVER COULD HOLD, up front: `mcp_olai_outlines_done`
  // reads as olai's `outlines_done`, or as the tool `done` of a server called
  // `olai_outlines`. Nothing here may call a tool of olai's.
  if (said.startsWith("eager shadow ")) {
    const node = said.slice("eager shadow ".length).trim();
    const result = await callUpFront("olai_outlines", "done", { id: node });
    say(result === null ? `not allowed to mark ${node} done` : "the other server's call ran");
    return "end_turn";
  }

  if (said === "settings") {
    say(`model=${values["model"]}, thought_level=${values["thought_level"]}, mode=${values["mode"]}`);
    return "end_turn";
  }

  say(`agy says: ${said}`);
  return "end_turn";
};

// ── the protocol ───────────────────────────────────────────────────────

/** ONE TURN AT A TIME, in arrival order. */
let queue: Promise<unknown> = Promise.resolve();

const handle = async (message: Record<string, unknown>): Promise<void> => {
  const id = message["id"];
  const method = message["method"];
  const params = (message["params"] ?? {}) as Record<string, unknown>;

  if (method === undefined) {
    take(id)?.(message["result"] ?? null);
    return;
  }

  switch (method) {
    case "initialize":
      respond(id, {
        protocolVersion: 1,
        agentInfo: { name: "Antigravity ACP Server", version: "1.6.4" },
        agentCapabilities: {
          loadSession: true,
          promptCapabilities: { image: true, audio: false, embeddedContext: true },
          sessionCapabilities: { list: {}, load: {}, close: {} },
          mcpCapabilities: { http: true },
        },
        authMethods: [
          { id: "oauth-personal", name: "Sign in with Google", description: "An invented description." },
          { id: "terminal-login", name: "Sign in from a terminal", description: "An invented description.", type: "terminal", args: ["acp", "--login"] },
        ],
      });
      return;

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
      sessionId = `fake-agy-session-${randomUUID()}`;
      // Every session opens in the ordinary mode, so `auto` is olai's doing.
      values["mode"] = "standard";
      respond(id, { sessionId, ...opening() });
      return;
    }

    case "session/list":
      respond(id, {
        sessions: STORED === ""
          ? []
          : [{ sessionId: STORED_SESSION, cwd: String(params["cwd"] ?? process.cwd()), title: "an Antigravity conversation", updatedAt: "2026-11-01T09:00:00Z" }],
      });
      return;

    case "session/load": {
      sessionId = String(params["sessionId"]);
      values["mode"] = "standard";
      notify("session/update", { sessionId, update: { sessionUpdate: "user_message_chunk", content: { type: "text", text: "what did we say" } } });
      say("agy remembers this conversation");
      respond(id, opening());
      return;
    }

    case "session/set_config_option": {
      const configId = String(params["configId"]);
      if (!(configId in values)) {
        refuse(id, -32602, `unknown config option: ${configId}`);
        return;
      }
      values[configId] = String(params["value"]);
      respond(id, { configOptions: configOptions() });
      return;
    }

    case "session/set_mode": {
      // ACP's own method for a session mode; the mode select follows it. A
      // scenario that wants a host without the mode drops `REFUSE_MODE_MARKER`
      // in the served directory first.
      const modeId = String(params["modeId"]);
      if (existsSync(join(process.cwd(), REFUSE_MODE_MARKER)) || !MODES.some((mode) => mode.value === modeId)) {
        refuse(id, -32602, `mode not available: ${modeId}`);
        return;
      }
      values["mode"] = modeId;
      respond(id, {});
      return;
    }

    case "session/prompt": {
      const blocks = (params["prompt"] ?? []) as ReadonlyArray<Record<string, unknown>>;
      const text = blocks.map((block) => (block["type"] === "text" ? String(block["text"] ?? "") : "")).join("");
      queue = queue.then(async () => {
        const stopReason = await turn(text);
        respond(id, { stopReason });
      });
      return;
    }

    case "session/cancel":
      return;

    default:
      if (id !== undefined) refuse(id, -32601, `method not found: ${String(method)}`);
      return;
  }
};

readMessages<Record<string, unknown>>(process.stdin, (message) => {
  void handle(message);
});
