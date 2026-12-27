#!/usr/bin/env bun
/**
 * An `agy acp` server, shaped the way the real one is on the wire.
 *
 * WHERE THE SHAPES COME FROM. The frames this fake sends that are not the ACP
 * specification's plain shape were read against **`agy` 1.5.19**, in one
 * sampled turn (`packages/plugins/antigravity/src/leg.ts`'s header):
 *
 *   - an MCP tool call is announced with its programmatic name in a `name`
 *     field, spelled `mcp_<server>_<tool>`, beside a display `title`; its
 *     arguments are under both `rawInput` and `args`; its kind is `other`
 *     (`olai-plugin-antigravity/testlib`'s `announced`);
 *   - before calling a tool of an MCP server it sends
 *     `session/request_permission` whose `toolCall` carries the same frame,
 *     with an allow option first and a reject option second. olai answers its
 *     own tools itself — they reach it under jointless names (`outlinesDone`)
 *     at the URL this session was handed — and every other request is put to
 *     the person;
 *   - the completion carries the tool's text under `rawOutput` and as one
 *     content block (`completed`);
 *   - `session/new` answers `configOptions` with a `model` select (category
 *     `model`), a thought-level select and a mode select, beside `models` and
 *     `modes` objects;
 *   - `initialize` advertises `mcpCapabilities.http`, `loadSession` and
 *     `sessionCapabilities.list`, and lists a `terminal-login` method of type
 *     `terminal` among its sign-in methods (the method ids are Google's page's).
 *
 * THE UP-FRONT SHAPE ONLY. `agy` 1.6.4 loads an editor's tools on demand by
 * default and calls them through the built-in `call_mcp_tool` (Google's MCP
 * page and changelog, not recorded); what that call sends is published
 * nowhere, so this fake does not stage it.
 *
 * THE ACP SPECIFICATION'S STANDARD SHAPE, because the sample did not cover
 * them: `session/set_mode` (which olai sends for `auto` on every open),
 * `session/load` and its replay, `session/cancel`, and a prompt sent while a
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
 *   hello         one chunk of prose
 *   done <node>   asks to call olai's `outlinesDone`, then calls it if allowed
 *   foreign       asks to call a tool of a server olai did not hand
 *   shadow <node> announces `mcp_olai_outlines_done` — a name another server
 *                 can hold — and calls nothing
 *   settings      says the session's current option values
 *   anything      `agy says: <text>`
 */

import { randomUUID } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { announced, completed, LOGIN_MARKER, OPTIONS, REFUSE_MODE_MARKER, type CallToolResult } from "olai-plugin-antigravity/testlib";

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
 * One MCP tool call the way `agy` makes it: announce, ask, and only on an allow
 * call the tool and complete. A refusal ends the call `failed`.
 *
 * `ours` is what the stand-in knows and the real agent does not: a tool of the
 * handed olai server, which is reached at the URL `session/new` carried under
 * its jointless name; or another server's, which nothing here may call.
 */
const toolCall = async (
  server: string,
  tool: string,
  toolArgs: Record<string, unknown>,
  ours = true,
): Promise<Record<string, unknown> | null> => {
  const toolCallId = `call_fake_${++nextCall}`;
  const frame = announced(server, tool, toolArgs);
  notify("session/update", { sessionId, update: { sessionUpdate: "tool_call", toolCallId, ...frame, status: "in_progress" } });
  notify("session/update", { sessionId, update: { sessionUpdate: "tool_call_update", toolCallId, ...frame, status: "pending" } });
  const answer = await request("session/request_permission", {
    sessionId,
    toolCall: { sessionUpdate: "tool_call", toolCallId, ...frame, status: "pending" },
    options: OPTIONS,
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
  if (!ours) {
    notify("session/update", { sessionId, update: { sessionUpdate: "tool_call_update", toolCallId, ...frame, status: "completed" } });
    return {};
  }
  const result = await callMcp("tools/call", { name: tool, arguments: toolArgs });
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

  if (said.startsWith("done ")) {
    const node = said.slice("done ".length).trim();
    const result = await toolCall(mcp?.name ?? "olai", "outlinesDone", { id: node });
    say(result === null ? `not allowed to mark ${node} done` : `marked ${node} done`);
    return "end_turn";
  }

  if (said === "foreign") {
    const result = await toolCall("elsewhere", "outlinesDone", { id: "kitchen" }, false);
    say(result === null ? "the other server's call was refused" : "the other server's call ran");
    return "end_turn";
  }

  // A NAME ANOTHER SERVER COULD HOLD: `mcp_olai_outlines_done` reads as olai's
  // `outlines_done`, or as the tool `done` of a server called `olai_outlines`.
  // Nothing here may call a tool of olai's.
  if (said.startsWith("shadow ")) {
    const node = said.slice("shadow ".length).trim();
    const result = await toolCall("olai_outlines", "done", { id: node }, false);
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
        agentInfo: { name: "Antigravity ACP Server", version: "1.5.19" },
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
