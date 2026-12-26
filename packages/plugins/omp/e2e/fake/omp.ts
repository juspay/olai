#!/usr/bin/env bun
/**
 * An `omp` on PATH, shaped the way the real one is on the wire.
 *
 * Oh My Pi (`https://github.com/can1357/oh-my-pi`) is the fifth engine in the
 * panel and the THIRD scripted agent in this suite, and every frame shape below
 * was recorded live against **omp 19.8.6** spawned as `omp --approval-mode
 * yolo acp` (`packages/plugins/omp/src/leg.ts` carries the reading and that
 * package's `docs.md` the prose). What it is NOT is a mode of opencode's or
 * claude's fakes: a fake whose shape is chosen by a flag is a fake that can
 * agree with the client by construction the day somebody makes the flag do
 * less than it says. The differences are the reason this file exists at all:
 *
 *   - **a call is named on its announcement and nowhere else.** `tool_call`
 *     carries `name` (`bash`) beside its title; the updates and a permission
 *     request's `toolCall` carry none, and the call id is the model provider's
 *     own opaque id, which names nothing (this file mints invented ones). No `_meta` rides a call frame. The
 *     terminal corners pi's adapter writes (`terminal_info`, `terminal_output`,
 *     `terminal_exit`) are NOT here: with olai's `terminal: true` on the
 *     handshake, an ordinary command is a process of olai's own — asked for
 *     with `terminal/create` and read back out of it — and the call's first
 *     update carries a `{ type: "terminal", terminalId }` content block.
 *   - **olai's MCP tools ride omp's own `bash`.** With omp's default
 *     `tools.commands`, `mcp__olai_outlines_read` is a command of omp's
 *     embedded shell: the call is a `bash` whose command line names the tool,
 *     the line runs on omp's shell rather than a client terminal, and what it
 *     ran comes back as records — `rawOutput.details.toolCommands`, the MCP
 *     tool's own result under each record's `inner` — on a LIVE update per
 *     command, carrying the records so far, and on the FINISHED line's result
 *     last, carrying them all. Every frame of that is built by
 *     `olai-plugin-omp/testlib` — `announced`, `executed`, `helped`, `live`,
 *     `finished`, the same fixtures the leg's own bench uses — so a fake cannot
 *     drift from the reader about what a record says. A refused tool's record
 *     exits 1, and a line whose last command it was fails (read from omp's
 *     source at `v19.8.6`).
 *   - **no bypass mode**: `session/set_mode` answers `-32603` with
 *     `data.details "Unsupported ACP mode: …"` (the modes are `default` and
 *     `plan`).
 *   - **it steers**: `initialize` advertises `_meta.steering.supported`, and
 *     `_session/steering` answers `injected` while a turn streams — the turn
 *     then says the steered words before it ends ({@link takeSteering}) — and
 *     `promptRequired` when nothing does. `fail steering` and `slow steering`
 *     stage the other two answers a client must survive.
 *   - **`authenticate` answers `{}`** for a method it listed — `agent`, and
 *     `terminal` for a client advertising `auth.terminal` — and refuses any
 *     other (`acp-agent.ts`'s `authenticate`, read from source at `v19.8.6`).
 *   - **permission options lead with an ALLOW** (`allow_once`, `allow_always`,
 *     `reject_once`, `reject_always`), where the Claude adapter's list leads
 *     with the refusal — so nothing in olai may read "the first option". And a
 *     request about a `bash` line is a person's to answer even when the line
 *     runs one of olai's tools: the leg's rule reads a call's NAME, and the
 *     name is `bash`.
 *   - **a plain prompt sent while a turn STREAMS CANCELS that turn.** omp's
 *     `prompt()` begins a cancel cleanup when the session is already streaming:
 *     the running call ends `failed`, the first request answers `stopReason:
 *     "cancelled"` and the second runs afterwards. Modelled below as real
 *     state ({@link streaming}) rather than as opencode's cancel flag and
 *     chain: olai steers a busy send instead, and this is what a client that
 *     did not would meet.
 *   - **a prompt arriving during an AUTONOMOUS turn** — one no client prompt
 *     owns — is refused `-32000 session_busy` with
 *     `error.data.hint = "steer|followUp|wait"` (read from omp's source at
 *     `v19.8.6`). A scripted agent cannot HAVE an autonomous turn, so the
 *     `busy` verb stages that answer itself; it is the one frame here not built
 *     by `speaking`, because `refuse` sends no `data` and the hint is the whole
 *     of what that refusal says beyond its code.
 *
 * Like the other two it calls the REAL internal MCP server over the real HTTP
 * route with the token `session/new` handed it — so a scenario drives the real
 * panel, the real ops layer and the real store, with no model in the middle.
 *
 * Behaviour is keyed on the first line of the prompt ({@link commandLine}):
 *
 *   hello         two thought chunks and then one line of prose. The chunks are
 *                 here because the real one thinks before it speaks, and a
 *                 panel must not draw a thought as the agent's words
 *   bash          an ordinary command's row: a `bash` call titled `$ ls`, a
 *                 `{type: "terminal"}` block naming a CLIENT-OWNED process
 *                 asked for on olai, completed with its exit under it
 *   context <id>  one of olai's own reads, as a command of omp's shell and
 *                 really called over HTTP — and the tool's answer said back as
 *                 prose
 *   done <id>     the same for a write, which is the one olai call that CHANGES
 *                 something
 *   both <id>     one line that runs two of olai's tools, a write and a read
 *   todo <id>     one line that runs one of olai's tools and then a tool
 *                 command of omp's own, which is not olai's
 *   help          one line that only asks one of olai's tools for `--help`: a
 *                 usage printed, and nothing run
 *   ask           omp's `ask`: one form elicitation with a one-of field and
 *                 its `__other` string, the `ask` call announced behind it,
 *                 and the call completed with the answer, which the turn says
 *                 back; a declined form fails the call and cancels the turn
 *   permit        a `bash` line running one of olai's tools, and a permission
 *                 request for it — a person's to answer, as above
 *   nameless      a call announced with no `name` at all, and a permission
 *                 request for it: asked rather than guessed
 *   slow          a command announced and left running until a scenario says
 *                 when, so a mid-turn message lands on a turn anybody can see;
 *                 what is steered into it is said, or done, while it runs
 *   fail steering every `_session/steering` from here on answers `failed`
 *   slow steering every `_session/steering` from here on is answered only once
 *                 the turn it arrived in has ended or been cancelled — so a
 *                 steer outlives its turn, decided by order and not by time
 *   hush          a hold with NOTHING announced — the turn a person cancels
 *                 before the agent has said a word
 *   silent        one `usage_update` and a successful end of turn, nothing else
 *   error-silent  the same zero-token frame and then a JSON-RPC refusal for the
 *                 prompt: nothing a person can see arrived, so the panel has to
 *                 offer the message again rather than read the usage frame as
 *                 work
 *   busy          the refusal of the prompt itself, with nothing sent before it
 *   anything      one line of prose and an `end_turn`
 *
 * `OLAI_FAKE_OMP_STORED` works the way the other agents' does: unset means no
 * conversation on disk (so a client boots with `session/new`), set means
 * `session/list` answers and `session/load` replays. The stored conversation is
 * `an Oh My Pi conversation`, its id is `ses_omp_stored`, and its listing row
 * carries the corner omp stamps — `_meta { messageCount, size }`, a count
 * rather than an inference (read from omp's source at `v19.8.6`).
 *
 * THE LISTING IS PAGED and no scenario ever sees the second page: olai sends no
 * limit and follows no cursor (`docs.md`), and this fake stores ONE
 * conversation, so `nextCursor` cannot appear. The slicing below is here so the
 * shape olai reads — a page of fifty, and a cursor only while more remain — is
 * what this file IMPLEMENTS rather than what it promises.
 *
 * A `.agent-hold-open` dot-file in the served directory makes the next session
 * open — whichever verb asked for it — sit on the wire until `the agent is
 * released`, and `.agent-hold-load` does the same for the next replay of a
 * stored conversation: the window a person meets between picking an agent and
 * its first conversation being open is one a fast machine never reaches.
 *
 * It lives in a directory of its own because that directory is what a
 * scenario's `OLAI_OMP` points at, and what a `@fetch:omp` scenario wraps
 * into agent-distro's stand-in copy: whether this machine "has omp" is a
 * property of the scenario rather than of the laptop the run is on — the same
 * argument the fake `kolu` next door makes.
 */

import { announced, commandFor, executed, finished, helped, live, type CallToolResult, type ToolCommand } from "olai-plugin-omp/testlib";
import { existsSync, rmSync, writeFileSync } from "node:fs";

import { commandLine } from "@olai/tests/agent/command.ts";
import { readMessages } from "@olai/tests/harness/ndjson.ts";
import { emitter, MARKER, released, speaking } from "@olai/tests/harness/scripted.ts";
import { SETUP_RAN } from "./marks.ts";

/** THE FIRST THING A FETCHED COPY IS ASKED, and so the first thing this file
 *  answers: agent-distro runs `<program> --version` on a copy it has just put
 *  in the store and takes a line on stdout and exit 0 as the copy working
 *  (`olai-plugin-agent-distro`'s `steps.ts`). Before the wire below, because
 *  a version ask is not a conversation. */
if (process.argv.includes("--version")) {
  process.stdout.write("omp 0.0.0-fake\n");
  process.exit(0);
}

/** STARTED AS ITS OWN SETUP — the command the `terminal` sign-in method names.
 *  The real one opens its setup screens, which need a person at a terminal;
 *  olai only ever SHOWS that command, so this copy LEAVES A MARK in the
 *  directory it was started in, and the scenario beside it can pass only if
 *  olai never starts it. */
if (process.argv.includes("--acp-terminal-auth")) {
  try {
    writeFileSync(`${process.cwd()}/${SETUP_RAN}`, process.argv.join(" "));
  } catch {
    // A directory that cannot be written to is not this fake's business.
  }
  process.exit(1);
}

/** The wire, and what an agent puts on it — the transport this file shares with
 *  the other scripted agents ({@link ../../support/scripted.ts}). What is NOT
 *  shared is anything any of them MEANS: every frame shape below is this file's
 *  own, which is the whole reason three fakes are worth having. */
const emit = emitter(process.stdout);
const { notify, refuse, request, respond, take } = speaking(emit, "omp");

/** The served directory. omp is spawned with it as the child's own WORKING
 *  DIRECTORY and nothing about it is said on the command line (`./server.ts`
 *  passes no `--cwd`, unlike the opencode row): what it does with the directory
 *  is take an absolute `cwd` in `session/new` and `session/list` and report one
 *  per listed row. */
const cwd = process.cwd();

/** A turn that gave up because somebody pressed cancel — its own class so the
 *  `session/prompt` handler can tell it from a fault and answer the stop reason
 *  a real agent would. */
class Cancelled extends Error {}

/** A turn the agent REFUSED: a JSON-RPC error for `session/prompt` rather than
 *  a stop reason, which is the shape the auth failure arrives in and the one a
 *  stop reason cannot express. */
class Refused extends Error {}

/** Whether a scenario asked for a conversation on disk. The variable being
 *  PRESENT at all is the signal; `hooks.ts` sets it only for a `@omp`
 *  scenario that also asked for stored sessions. */
const STORED = process.env.OLAI_FAKE_OMP_STORED ?? "";

/** The hold's own tick, kept here so the loop it paces reads as what it is —
 *  a poll rather than a promise somebody else resolves. */
const sleep = (millis: number): Promise<void> => {
  const { promise, resolve } = Promise.withResolvers<void>();
  setTimeout(resolve, millis);
  return promise;
};

/** The one stored conversation, when a scenario asked for one. omp's own ids
 *  look like this; nothing reads the shape, but a scenario that accidentally
 *  matched another agent's `…_stored` would be asserting nothing. */
const STORED_SESSION = "ses_omp_stored";

/** Its title, and the title a fresh session announces: one fake with one
 *  conversation in it, so the sentence a row carries does not change with how
 *  the conversation was reached. */
const TITLE = "an Oh My Pi conversation";

/** How many rows one page carries — omp's own page size, per `docs.md`. With a
 *  single conversation stored, nothing here ever reaches a second page. */
const PAGE = 50;

let sessionId = "";

/** The MCP server olai handed this session — its url, its name, and the headers
 *  its token travels in — which is what makes a tool "ours" on this wire, at
 *  the `mcp__<server>_` prefix. */
let mcp: { url: string; headers: Record<string, string>; name: string } | null = null;

/** The number on the current call. The real ids are the model provider's own
 *  tool-use ids, and nothing reads them but as a key. */
let nextCall = 0;

/** The id a JSON-RPC request to olai's own MCP server travels under. Its own
 *  counter rather than the one above, because it is this file's bookkeeping:
 *  not one byte of it crosses the ACP wire, and the call ids are what a
 *  scenario reads. */
let nextRequest = 0;

/** How many sessions this process has opened, which is all the session id a
 *  fresh `session/new` needs. */
let openedSessions = 0;

/** The three settings a session carries, moved by `session/set_config_option`
 *  and reported back in the whole set every time one of them changes. */
let currentMode = "default";
let currentModel = "litellm/kimi-k3";
let currentThinking = "auto";

/** What has been steered into the turn in flight and not yet acted on, in the
 *  order it arrived ({@link takeSteering}). Emptied when that turn ends or is
 *  cancelled: words steered into a turn belong to it and to no later one. */
const steered: string[] = [];

/** Whether `_session/steering` answers `failed` from here on (`fail steering`). */
let steerFails = false;

/** Whether `_session/steering` waits for the turn it arrived in to stop before
 *  answering (`slow steering`). */
let steerSlow = false;

/** Whether the client said, at `initialize`, that it can run a terminal
 *  sign-in, which is what makes `terminal` one of this agent's methods. */
let terminalAuthOffered = false;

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
    body: JSON.stringify({ jsonrpc: "2.0", id: ++nextRequest, method, params }),
  });
  if (response.status === 202) return {};
  const body = (await response.json()) as { result?: Record<string, unknown> };
  return body.result ?? {};
};

// ── the frames ─────────────────────────────────────────────────────────

const say = (text: string): void => {
  notify("session/update", {
    sessionId,
    update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text } },
  });
};

/** A thought, which is not speech: the same shape a message chunk has, in the
 *  update kind ACP reserves for what the agent is working out rather than what
 *  it is telling you. Nothing in this suite draws one as the agent's words, and
 *  that is the claim the `hello` verb is here to let a scenario make. */
const think = (text: string): void => {
  notify("session/update", {
    sessionId,
    update: { sessionUpdate: "agent_thought_chunk", content: { type: "text", text } },
  });
};

/** A call id in the provider's shape: opaque, and saying nothing about the
 *  tool — the name rides the announcement instead. */
const callId = (): string => `fake-call-${String(nextCall++).padStart(4, "0")}`;

/**
 * A command's row, the way this agent actually runs one — and the one thing
 * here that is NOT bytes on a wire: olai advertises `terminal: true`, so the
 * command is a CLIENT-OWNED process. The call is announced first, as its
 * command line (`$ <command>`, which does not move); then the turn asks olai
 * to spawn the process (`terminal/create`, a request TO the client) and the
 * call's first update carries a `{ type: "terminal", terminalId }` block, so
 * whatever the command prints is olai's own process showing itself while it
 * runs. That is also what a cancel stops: the process belongs to the client's
 * lifecycle, and a cancelled turn asks olai to kill it ({@link dropCommand}).
 *
 * NO `announceTerminal`/`finishTerminal` of the pi kind is possible on this
 * wire: the corners that pair writes on a frame's `_meta` are an extension
 * nothing in omp's ACP mapper stamps. What the pair below models is the client
 * requests instead — announce, create, attach; wait, drain, release, complete —
 * spelled the way the scripted core's terminal path spells them
 * (`@olai/tests/agent/scripted-acp.ts`), in the order the real one sends them.
 */
const announceCommand = async (
  toolCallId: string,
  command: string,
  script: string,
): Promise<{ terminalId: string }> => {
  notify("session/update", {
    sessionId,
    update: { sessionUpdate: "tool_call", toolCallId, status: "pending", ...announced(command) },
  });
  const created = (await request("terminal/create", {
    sessionId,
    command: "node",
    args: ["-e", script],
    cwd,
    outputByteLimit: 51200,
  })) as { terminalId: string };
  notify("session/update", {
    sessionId,
    update: {
      sessionUpdate: "tool_call_update",
      toolCallId,
      status: "in_progress",
      content: [
        { type: "content", content: { type: "text", text: `$ ${command}` } },
        { type: "terminal", terminalId: created.terminalId },
      ],
    },
  });
  return created;
};

/** ... and its completion, asked of the client in the same order the real one
 *  asks: the exit is waited on, the bytes are drained, the handle is released,
 *  and only then does the row settle — with the command and what it printed as
 *  text, and no terminal block, which is what the real completion carries. */
const finishCommand = async (toolCallId: string, command: string, terminalId: string): Promise<void> => {
  const params = { sessionId, terminalId };
  await request("terminal/wait_for_exit", params);
  const printed = (await request("terminal/output", params)) as { output?: string };
  await request("terminal/release", params);
  const output = printed.output ?? "";
  notify("session/update", {
    sessionId,
    update: {
      sessionUpdate: "tool_call_update",
      toolCallId,
      status: "completed",
      content: [
        { type: "content", content: { type: "text", text: `$ ${command}` } },
        ...(output === "" ? [] : [{ type: "content", content: { type: "text", text: output } }]),
      ],
    },
  });
};

/** ... or its end when the turn is cancelled under it: the call fails, and the
 *  process is killed and released — what the real one sends when a second
 *  prompt or a cancel lands mid-command. */
const dropCommand = async (toolCallId: string, terminalId: string): Promise<void> => {
  notify("session/update", {
    sessionId,
    update: { sessionUpdate: "tool_call_update", toolCallId, status: "failed" },
  });
  await request("terminal/kill", { sessionId, terminalId });
  await request("terminal/release", { sessionId, terminalId });
};

/** A command that is done when it starts: one line and an exit, for a row the
 *  only interesting fact about is what it is called. */
const DONE_CMD = 'process.stdout.write("omp ran ls\\n")';

/** A command that runs until the scenario says when, and reports both ends of
 *  that: it prints the first line at once, watches the release marker the way
 *  this file's own hold does, and prints the second as it goes. The bytes are
 *  olai's process's bytes now — a region that says "Running" and then "Exit 0"
 *  is the CLIENT's reading of its own child, which is exactly the difference
 *  this verb's scenario is about. */
const heldCommand = (): string => {
  const marker = JSON.stringify(`${cwd}/${MARKER.release}`);
  return (
    `process.stdout.write("omp command started\\n");` +
    `process.stdout.write(Array.from({length: 60}, (_, i) => "output line " + i).join("\\n") + "\\n");` +
    `const t = setInterval(() => { if (require("fs").existsSync(${marker}))` +
    ` { process.stdout.write("omp command done\\n"); process.exit(0) } }, 25);`
  );
};

/** One command on a tool-command line: one of olai's tools run with its
 *  arguments, a tool asked for its usage, or a tool command of omp's own,
 *  which olai's MCP server never sees. */
type Invocation =
  | { readonly tool: string; readonly args: Record<string, unknown> }
  | { readonly help: string }
  | { readonly builtin: string; readonly line: string };

/**
 * A line of tool commands, the way this agent runs one: a `bash` call whose
 * command names the tools, run on omp's own shell — no `terminal/create`, which
 * the real one never sends for such a line — then each of olai's tools REALLY
 * called over HTTP, with a LIVE update after every command carrying the
 * records so far, and the FINISHED line's result last, on the update that
 * settles the call. The commands are joined by `; `, the way a model joins
 * them; the line exits as its last command did, and fails when that is not 0.
 *
 * Answers what each of olai's tools returned, in order.
 */
const runLine = async (invocations: ReadonlyArray<Invocation>): Promise<Record<string, unknown>[]> => {
  const server = mcp?.name ?? "olai";
  const command = invocations
    .map((one) =>
      "help" in one ? `${commandFor(server, one.help, {})} --help`
      : "builtin" in one ? one.line
      : commandFor(server, one.tool, one.args)
    )
    .join("; ");
  const toolCallId = callId();
  notify("session/update", {
    sessionId,
    update: { sessionUpdate: "tool_call", toolCallId, status: "pending", ...announced(command) },
  });
  const records: ToolCommand[] = [];
  const results: Record<string, unknown>[] = [];
  let output = "";
  for (const one of invocations) {
    if ("help" in one) {
      const name = commandFor(server, one.help, {});
      records.push(helped(name));
      output += `Usage: ${name} [FLAGS]\n`;
    } else if ("builtin" in one) {
      records.push({ tool: one.builtin, mode: "execute", exitCode: 0 });
      output += `${one.builtin}: ok\n`;
    } else {
      const result = await callMcp("tools/call", { name: one.tool, arguments: one.args });
      results.push(result);
      const answered = result as unknown as CallToolResult;
      records.push(executed(server, one.tool, one.args, answered));
      output += `${answered.content?.[0]?.text ?? ""}\n`;
    }
    notify("session/update", {
      sessionId,
      update: { sessionUpdate: "tool_call_update", toolCallId, status: "in_progress", ...live(command, records, output) },
    });
  }
  const exitCode = records.at(-1)?.exitCode ?? 0;
  notify("session/update", {
    sessionId,
    update: {
      sessionUpdate: "tool_call_update",
      toolCallId,
      status: exitCode === 0 ? "completed" : "failed",
      ...finished(command, records, output, exitCode),
    },
  });
  return results;
};

/** The form omp's `ask` was given, as the model writes one: what the call's
 *  `rawInput` carries. */
const ASK_FORM =
  '<form>\n  <fieldset>\n    <legend>Which colour?</legend>\n' +
  '    <label><input type="radio" name="colour" value="red"> red</label>\n' +
  '    <label><input type="radio" name="colour" value="blue"> blue</label>\n' +
  "  </fieldset>\n</form>";

/** ... and the ONE elicitation it becomes on the wire, as recorded: a `string`
 *  with `oneOf` for the one-of field, and the `<name>__other` string beside it
 *  that lets a person answer in their own words. */
const ASK_SCHEMA = {
  type: "object",
  properties: {
    colour: {
      type: "string",
      title: "Which colour?",
      oneOf: [{ const: "red", title: "red" }, { const: "blue", title: "blue" }],
    },
    colour__other: { type: "string", title: "Which colour? — Other", description: "Your own answer instead" },
  },
};

/**
 * Act on what was steered in, INSIDE the turn that is still running — the turn
 * says the words, or for `done <id>` runs olai's write, before it looks for its
 * release. A steered message is followed as an instruction, not run as a turn
 * of its own: nothing here may hold, or a steer could wedge the turn it was
 * steering.
 */
const takeSteering = async (): Promise<void> => {
  for (const text of steered.splice(0)) {
    const said = commandLine(text);
    if (said.startsWith("done ")) {
      const node = said.slice("done ".length).trim();
      await runLine([{ tool: "outlines_done", args: { id: node } }]);
      say(` — steered mid-turn: marked \`${node}\` done.`);
      continue;
    }
    say(` — steered mid-turn: ${text}`);
  }
};

/** omp's own option list for a permission request, in its own order — ALLOW
 *  FIRST, the opposite of the Claude adapter's, which is why nothing may read
 *  "the first option" ({@link allowedWithoutAsking} chooses by `kind`). The ids
 *  and kinds are the four `leg.test.ts` records for this wire; the LABELS are
 *  this fake's own wording, because nothing in olai reads one — an option is
 *  answered by its id and chosen by its kind. */
const OPTIONS = [
  { optionId: "allow_once", name: "Allow once", kind: "allow_once" },
  { optionId: "allow_always", name: "Always allow", kind: "allow_always" },
  { optionId: "reject_once", name: "Reject", kind: "reject_once" },
  { optionId: "reject_always", name: "Always reject", kind: "reject_always" },
];

/**
 * Announce a call and then ask about it, correlated by the call id — which is
 * the only correlation this wire has, and the key the panel's own registry is
 * already holding whatever it knows about the call under. The request's
 * `toolCall` carries the id and the title and NO `name`, as the real one's does
 * (`acp-client-bridge.ts`'s `requestPermission`): what a call is called is what
 * its announcement said.
 *
 * `extra` is what the announcement carries beyond the title — for `permit`,
 * the `bash` call's name and command line; for `nameless`, nothing.
 */
const askPermission = async (
  toolCallId: string,
  title: string,
  extra: Record<string, unknown> = {},
): Promise<unknown> => {
  notify("session/update", {
    sessionId,
    update: { sessionUpdate: "tool_call", toolCallId, title, status: "pending", ...extra },
  });
  return await request("session/request_permission", {
    sessionId,
    toolCall: { toolCallId, title },
    options: OPTIONS,
  });
};

// ── turns ──────────────────────────────────────────────────────────────

/** What one turn is: the state a `session/cancel` — or a prompt arriving while
 *  this one streams — reaches in, and nothing else. */
interface Turn {
  cancelled: boolean;
  /** Settled when the turn has stopped — ended, or been cancelled — which is
   *  what a `slow steering` answer waits on. */
  readonly stopped: PromiseWithResolvers<void>;
}

/** A turn, before it has done anything. */
const aTurn = (): Turn => ({ cancelled: false, stopped: Promise.withResolvers<void>() });

/** The turn stops being one a steer can join: cancelled, and anything steered
 *  into it dropped with it. */
const stop = (turn: Turn): void => {
  turn.cancelled = true;
  steered.splice(0);
  turn.stopped.resolve();
};

const turn = async (text: string, mine: Turn): Promise<string> => {
  const said = commandLine(text);

  // WHICH FETCHED COPY THIS CONVERSATION IS RUNNING. agent-distro's copy is
  // reached through a wrapper that exports `OLAI_FAKE_COPY`, so a scenario
  // that publishes a newer copy can see which one answered it; `none` is this
  // file run directly, as an engine's own variable names it.
  if (said.includes("which copy")) {
    say(`copy: ${process.env.OLAI_FAKE_COPY ?? "none"}`);
    return "end_turn";
  }

  /** The tick a held turn runs before it looks for its release. THIS is where
   *  the cancellation claims are cashed: a turn that has been cancelled gives
   *  up here, which is why the check is inside the hold's own loop rather than
   *  after it. */
  const give = (): void => {
    if (mine.cancelled) throw new Cancelled();
  };

  // ONCE BEFORE IT STARTS, for the turn that was cancelled while it waited its
  // place in the chain — a third prompt arriving on top of a second gives up
  // the second before it has done anything, exactly as a send gives up a turn
  // that is streaming.
  give();

  if (said === "hello") {
    think("weighing up hello");
    think("still weighing up hello");
    say("omp says: hello");
    return "end_turn";
  }

  if (said.startsWith("context ")) {
    const node = said.slice("context ".length).trim();
    const [result] = await runLine([{ tool: "outlines_read", args: { id: node } }]);
    say(JSON.stringify(result));
    return "end_turn";
  }

  if (said.startsWith("done ")) {
    const node = said.slice("done ".length).trim();
    await runLine([{ tool: "outlines_done", args: { id: node } }]);
    say(`marked ${node} done`);
    return "end_turn";
  }

  if (said.startsWith("both ")) {
    // TWO of olai's tools on one line, which a model writes whenever it can:
    // one call, two records, and the row named after both. The WRITE first, so
    // a row that drew the first record's answer would show its story.
    const node = said.slice("both ".length).trim();
    await runLine([
      { tool: "outlines_done", args: { id: node } },
      { tool: "outlines_read", args: { id: node } },
    ]);
    say(`ran two tools on ${node}`);
    return "end_turn";
  }

  if (said.startsWith("todo ")) {
    // One of olai's tools, and then a tool command of omp's own: a line that
    // is not all olai's, so its row is not olai's either.
    const node = said.slice("todo ".length).trim();
    await runLine([
      { tool: "outlines_read", args: { id: node } },
      { builtin: "todo", line: "todo --op view" },
    ]);
    say(`read ${node} and the todo list`);
    return "end_turn";
  }

  if (said === "help") {
    // A line that only asks for a usage: a help record, and nothing run.
    await runLine([{ help: "outlines_read" }]);
    say("read the usage");
    return "end_turn";
  }

  if (said === "ask") {
    // THE FORM FIRST, the way the recording has it: the elicitation is on the
    // wire, naming no call, before the `ask` call is announced behind it.
    const toolCallId = callId();
    const asked = request("elicitation/create", {
      mode: "form",
      sessionId,
      message: "Fill in the form",
      requestedSchema: ASK_SCHEMA,
    }) as Promise<{ action?: string; content?: Record<string, unknown> } | null>;
    notify("session/update", {
      sessionId,
      update: {
        sessionUpdate: "tool_call",
        toolCallId,
        name: "ask",
        title: "ask",
        kind: "other",
        status: "pending",
        rawInput: { html: ASK_FORM },
      },
    });
    const answer = await asked;
    if (answer?.action !== "accept") {
      // Declined or cancelled: omp's `ask` aborts its turn (read from omp's
      // source at `v19.8.6`, `tools/ask.ts`'s `cancelAsk`).
      notify("session/update", {
        sessionId,
        update: {
          sessionUpdate: "tool_call_update",
          toolCallId,
          status: "failed",
          content: [{ type: "content", content: { type: "text", text: "Ask tool was cancelled by the user" } }],
        },
      });
      throw new Cancelled();
    }
    const own = String(answer.content?.["colour__other"] ?? "").trim();
    const colour = own === "" ? String(answer.content?.["colour"] ?? "") : own;
    const text = `User answers:\n${JSON.stringify({ colour }, null, 2)}`;
    notify("session/update", {
      sessionId,
      update: {
        sessionUpdate: "tool_call_update",
        toolCallId,
        status: "completed",
        content: [{ type: "content", content: { type: "text", text } }],
        rawOutput: {
          content: [{ type: "text", text }],
          details: { answers: [{ name: "colour", question: "Which colour?", answer: colour }] },
        },
      },
    });
    say(`the colour is ${colour}`);
    return "end_turn";
  }

  if (said === "permit") {
    // One of olai's own, asked about anyway. The request is about a call named
    // `bash`, which is nobody's MCP tool, so a person is asked — the leg never
    // reads the line to find out which tool it will run. The real one gates a
    // line of tool commands on each tool's own policy rather than on `bash`'s,
    // so what is being witnessed here is olai's rule and the person it puts in
    // front of one, staged on a frame the real one can send.
    const server = mcp?.name ?? "olai";
    const command = commandFor(server, "outlines_add", { title: "a node worth adding" });
    const answered = await askPermission(callId(), `$ ${command}`, announced(command));
    say(`permission: ${JSON.stringify(answered)}`);
    return "end_turn";
  }

  if (said === "nameless") {
    // A call announced with no `name` at all. There is nothing to recognise —
    // the id names nothing on this wire either — so nothing is allowed without
    // a person, which is the fail-safe half of the rule.
    const answered = await askPermission(callId(), "do something unnamed");
    say(`permission: ${JSON.stringify(answered)}`);
    return "end_turn";
  }

  if (said === "bash") {
    const toolCallId = callId();
    const created = await announceCommand(toolCallId, "ls", DONE_CMD);
    await finishCommand(toolCallId, "ls", created.terminalId);
    say("ran it");
    return "end_turn";
  }

  if (said === "slow") {
    // A command LEFT RUNNING while the hold lasts, which is what makes a
    // mid-turn message observable: there is something on screen saying this
    // turn is working. The hold here watches the marker WITHOUT `released` —
    // that helper removes what it sees, and the CLIENT-OWNED child polls the
    // same file: the two of them must both see it, so the removal is this
    // verb's own, after the child has finished on it.
    const toolCallId = callId();
    const command = "sleep 30";
    const created = await announceCommand(toolCallId, command, heldCommand());
    const marker = `${cwd}/${MARKER.release}`;
    while (!existsSync(marker)) {
      if (mine.cancelled) {
        await dropCommand(toolCallId, created.terminalId);
        throw new Cancelled();
      }
      await takeSteering();
      await sleep(100);
    }
    await finishCommand(toolCallId, command, created.terminalId);
    rmSync(marker, { force: true });
    say("done dawdling");
    return "end_turn";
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

  if (said === "hush") {
    // NOTHING announced and then a hold. The only thing a scenario can wait for
    // here is the panel saying it is busy, which is the point: this is a turn a
    // person cancels before the agent has said a word.
    await released(cwd, give);
    say("finished after all");
    return "end_turn";
  }

  if (said === "silent") {
    // ONE usage frame, which is a frame — and used to be enough to convince a
    // client the agent had worked on the message — and then a turn that
    // succeeded having produced nothing.
    notify("session/update", {
      sessionId,
      update: { sessionUpdate: "usage_update", used: 0, size: 256000 },
    });
    return "end_turn";
  }

  if (said === "error-silent") {
    // The SAME zero-token frame, and then a refusal. Nothing a person can see
    // arrived, so the message did not land and the panel has to offer it again.
    notify("session/update", {
      sessionId,
      update: { sessionUpdate: "usage_update", used: 0, size: 256000 },
    });
    throw new Refused("No api key passed in");
  }

  say(`omp says: ${said}`);
  return "end_turn";
};

// ── the protocol ───────────────────────────────────────────────────────

/**
 * The three settings, as the real answer carries them: the permission mode the
 * panel's mode control is built from, the model the header follows, and a
 * thinking select beside it.
 *
 * The MODEL's values ARE the `provider/id` strings omp reports and its options'
 * `name`s are the picker's own labels, so olai needs no alias arithmetic here
 * (`leg.ts`'s `namedExactly`). The thinking levels are this file's wording for
 * the family the capture records (`off`/`auto`/levels), and the mode ids are
 * omp's two.
 */
const configOptions = () => [
  {
    type: "select",
    id: "mode",
    name: "Mode",
    category: "mode",
    currentValue: currentMode,
    options: [
      { value: "default", name: "Default" },
      { value: "plan", name: "Plan" },
    ],
  },
  {
    type: "select",
    id: "model",
    name: "Model",
    category: "model",
    currentValue: currentModel,
    options: [
      { value: "litellm/kimi-k3", name: "Kimi K3" },
      { value: "anthropic/claude-sonnet-5", name: "Claude Sonnet 5" },
      // The SCROLL case of #600: a list named for the real one's FAMILY, its
      // height, and nothing else. These are extra rows so the opened picker
      // is taller than its frame (`max-h-80`) and an arrow-walked row can be
      // observed scrolled into view — which means ANY read of this list must
      // not be misled: the two rows above are the only ones every other
      // scenario names, and these keep it that way by sitting AFTER them,
      // in a provider (`litellm/fake-*`) with its own family word to filter
      // by and distinct names ("Fake 01") that no narrow-by-provider scenario
      // selects.
      ...Array.from({ length: 30 }, (_, i) => {
        const id = `${i + 1}`.padStart(2, "0")
        return { value: `litellm/fake-${id}`, name: `Fake ${id}` }
      }),
    ],
  },
  {
    type: "select",
    id: "thinking",
    name: "Thinking",
    currentValue: currentThinking,
    options: [
      { value: "off", name: "Thinking: off" },
      { value: "auto", name: "Thinking: auto" },
      { value: "low", name: "Thinking: low" },
      { value: "high", name: "Thinking: high" },
    ],
  },
];

/** omp's two ACP modes, which is the whole of the mode surface: there is no
 *  bypass to offer, which is why olai's leg asks for none and why the mode
 *  control is what a session gets instead. */
const modes = () => ({
  currentModeId: currentMode,
  availableModes: [
    { id: "default", name: "Default" },
    { id: "plan", name: "Plan" },
  ],
});

/**
 * THE TURN IN FLIGHT, as a value with a flag on it — the state omp's `prompt()`
 * reads when it decides what a second prompt means. It is made by the prompt
 * handler ITSELF rather than by the chained work behind it, so a second prompt
 * arriving in the same read (two lines in one chunk) still finds the turn it is
 * meant to cancel.
 */
let streaming: Turn | null = null;

/**
 * The chain a turn's ANSWER waits its place in. There is no queue here — that
 * is the whole difference from the other two fakes — but a cancelled turn's
 * frames and the cancelling turn's frames must not interleave: a scenario
 * watching for a `stopReason` sees the order the agent worked in, which is the
 * first turn given up and the second one answered.
 */
let answering: Promise<unknown> = Promise.resolve();

/** Whether a scenario armed the boot to hang, read at the moment the open is
 *  asked for so it can be armed and then something pressed. TAKEN: the file is
 *  removed as it is read, so one arming holds one open and the retry behind it
 *  is not held too. */
const holdingOpen = (): boolean => {
  const marker = `${cwd}/${MARKER.holdOpen}`;
  if (!existsSync(marker)) return false;
  rmSync(marker, { force: true });
  return true;
};

/** Remember the MCP server a session was handed, and its token, which is what
 *  lets a verb below make a real call against olai's own ops layer. */
const openSession = (id: string, params: Record<string, unknown>): void => {
  sessionId = id;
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
};

/** A prompt's own text, out of the content blocks the client sent. */
const promptText = (params: Record<string, unknown>): string =>
  ((params["prompt"] ?? []) as ReadonlyArray<Record<string, unknown>>)
    .map((block) => (block["type"] === "text" ? String(block["text"] ?? "") : ""))
    .join("");

/** Which row a page starts at. An offset into the list this file answers, read
 *  back the same way it is written: omp's own token is opaque to olai, which
 *  follows it blind, so the shape of it is this file's to choose — and with one
 *  conversation stored there is never one to follow. */
const pageStart = (cursor: unknown): number => {
  const at = Number(cursor ?? 0);
  return Number.isFinite(at) && at > 0 ? Math.floor(at) : 0;
};

/** Whether the client said, at `initialize`, that it can run a terminal
 *  sign-in — the one thing the real one lists its `terminal` method for. */
const terminalAuth = (params: Record<string, unknown>): boolean => {
  const capabilities = params["clientCapabilities"] as { auth?: { terminal?: unknown } } | undefined;
  return capabilities?.auth?.terminal === true;
};

const handle = async (message: Record<string, unknown>): Promise<void> => {
  const id = message["id"];
  const method = message["method"];
  const params = (message["params"] ?? {}) as Record<string, unknown>;

  // An answer to something WE asked.
  if (method === undefined) {
    take(id)?.(message["result"] ?? null);
    return;
  }

  switch (method) {
    case "initialize":
      terminalAuthOffered = terminalAuth(params);
      respond(id, {
        protocolVersion: 1,
        agentInfo: { name: "omp", title: "omp", version: "19.8.6" },
        // The methods the recording lists, named the way the real one names
        // them: the credentials already on this machine, and — only for a
        // client that advertises `auth.terminal`, which olai does — omp's own
        // setup, launched with the flag the real one names.
        authMethods: [
          { id: "agent", name: "Use existing local credentials", description: "Authenticate via the provider keys/OAuth state already configured under ~/.omp." },
          ...(terminalAuthOffered
            ? [{ type: "terminal", id: "terminal", name: "Set up omp in terminal", description: "Launch the omp TUI to add provider keys and select models.", args: ["--acp-terminal-auth"] }]
            : []),
        ],
        agentCapabilities: {
          loadSession: true,
          mcpCapabilities: { http: true, sse: true },
          promptCapabilities: { embeddedContext: true, image: true },
          sessionCapabilities: { list: {}, fork: {}, resume: {}, close: {} },
        },
        // STEERING, at the top of the answer where the real one puts it, and
        // NOTHING ABOUT QUEUEING: this agent does not hold a message sent while
        // it works, and its handshake says so by saying nothing.
        _meta: { steering: { supported: true } },
      });
      return;

    case "session/new": {
      if (holdingOpen()) await released(cwd);
      // Unique across processes, as a real agent's ids are (chat keys a
      // conversation by agent and session).
      openSession(`ses_new_${process.pid}_${++openedSessions}`, params);
      respond(id, { sessionId, configOptions: configOptions(), modes: modes() });
      // Behind the answer, and on the next tick, the way the real one's
      // race-guard delivers them: what an open sends is a list of slash
      // commands and a word about the session — never the session's own words
      // arriving twice, which is the doubling one of the other agents has.
      // The command list is EMPTY: this fake has no commands to publish, and
      // the frame is here for its shape rather than for its payload.
      setTimeout(() => {
        notify("session/update", {
          sessionId,
          update: { sessionUpdate: "available_commands_update", availableCommands: [] },
        });
        notify("session/update", {
          sessionId,
          update: {
            sessionUpdate: "session_info_update",
            title: TITLE,
            updatedAt: new Date().toISOString(),
          },
        });
      }, 0);
      return;
    }

    case "session/list": {
      // ONE PAGE OF FIFTY ROWS, and the row's directory is the one the REQUEST
      // named: omp scopes its store by the directory it serves, and which
      // spelling that store would carry is something a fake cannot know.
      const asked = typeof params["cwd"] === "string" ? String(params["cwd"]) : cwd;
      const sessions = STORED === ""
        ? []
        : [{
          sessionId: STORED_SESSION,
          cwd: asked,
          title: TITLE,
          updatedAt: "2026-08-21T10:00:00Z",
          // The real one's own corner: a count of messages, not an inference —
          // which is why the picker's row can say how long a conversation is
          // without opening it.
          _meta: { messageCount: 21, size: 8192 },
        }];
      const from = pageStart(params["cursor"]);
      const page = sessions.slice(from, from + PAGE);
      respond(id, {
        sessions: page,
        // ... and a cursor ONLY while there is more behind it, which with one
        // conversation stored is never.
        ...(from + PAGE < sessions.length ? { nextCursor: String(from + PAGE) } : {}),
      });
      return;
    }

    case "session/load": {
      const heldLoad = `${cwd}/${MARKER.holdLoad}`;
      if (existsSync(heldLoad)) {
        rmSync(heldLoad, { force: true });
        await released(cwd);
      } else if (holdingOpen()) await released(cwd);
      openSession(String(params["sessionId"]), params);
      // A replay: the person's own words as chunks, and then what the agent
      // answered — history first, the answer after, which is also the order the
      // real one delivers them in.
      notify("session/update", {
        sessionId,
        update: {
          sessionUpdate: "user_message_chunk",
          content: { type: "text", text: "what did we say" },
        },
      });
      notify("session/update", {
        sessionId,
        update: {
          sessionUpdate: "agent_message_chunk",
          content: { type: "text", text: "omp remembers this conversation" },
        },
      });
      respond(id, { configOptions: configOptions() });
      return;
    }

    case "session/set_mode":
      // The two modes are offered as a config option and a mode list, and this
      // method is not how they move: anything asked for here — `bypassPermissions`
      // most of all — is refused with the answer the recording holds.
      emit({
        jsonrpc: "2.0",
        id,
        error: { code: -32603, message: "Internal error", data: { details: `Unsupported ACP mode: ${String(params["modeId"])}` } },
      });
      return;

    case "session/set_config_option": {
      const configId = String(params["configId"]);
      const value = String(params["value"]);
      if (configId === "mode") currentMode = value;
      else if (configId === "model") currentModel = value;
      else if (configId === "thinking") currentThinking = value;
      else {
        refuse(id, -32602, `Unknown config option: ${configId}`);
        return;
      }
      respond(id, { configOptions: configOptions() });
      // ... and the WHOLE set again as a notification, which is what this wire
      // does that the other two do not: a change is both an answer and an
      // update, so a client that missed the response still hears the new value.
      notify("session/update", {
        sessionId,
        update: { sessionUpdate: "config_option_update", configOptions: configOptions() },
      });
      return;
    }

    case "authenticate": {
      // `{}` for a method it listed, and a refusal for any other — the real
      // one's whole answer (`acp-agent.ts`'s `authenticate`, read from source
      // at `v19.8.6`): it signs nobody in here, the credentials are what is
      // already on the machine.
      const methodId = String(params["methodId"]);
      if (methodId === "agent" || (methodId === "terminal" && terminalAuthOffered)) respond(id, {});
      else refuse(id, -32603, `Unknown ACP auth method: ${methodId}`);
      return;
    }

    case "_session/steering": {
      // WHETHER A TURN IS RUNNING IS READ WHEN THE ANSWER IS SENT, which with
      // `slow steering` armed is after the turn the steer arrived in has
      // stopped — ended or cancelled — so the answer is decided by order.
      const words = promptText(params);
      const answer = (aimedStopped = false): void => {
        if (steerFails) {
          // `failed` carries the reason and no queue (`acp-agent.ts`, read from
          // source at `v19.8.6`).
          respond(id, { outcome: "failed", reason: "the running turn could not take the message" });
          return;
        }
        if (aimedStopped || streaming === null || streaming.cancelled) {
          respond(id, { outcome: "promptRequired", queue: "steering" });
          return;
        }
        steered.push(words);
        respond(id, { outcome: "injected", queue: "steering" });
      };
      const aimed = streaming;
      if (steerSlow && aimed !== null) void aimed.stopped.promise.then(() => answer(true));
      else answer();
      return;
    }

    case "session/prompt": {
      const text = promptText(params);

      if (commandLine(text) === "busy") {
        // A REFUSAL OF THE PROMPT ITSELF — the shape a real omp answers with
        // when a turn it owns is already running and no client prompt owned it,
        // which is a state a scripted agent cannot be in. Hand-built rather
        // than sent through `speaking`'s `refuse`, which writes `{code,
        // message}` and nothing else: the hint is the part of this refusal a
        // client acts on, and it rides in `error.data`.
        emit({
          jsonrpc: "2.0",
          id,
          error: {
            code: -32000,
            message: "session_busy",
            data: { hint: "steer|followUp|wait" },
          },
        });
        return;
      }

      // A PROMPT WHILE A TURN STREAMS CANCELS THAT TURN. This is the whole of
      // what "omp does not queue" means, and it is not `session/cancel` with a
      // different trigger: the cancelled turn gives up at its next tick and
      // answers `cancelled`, and this prompt is answered once that is done.
      const mine = aTurn();
      if (streaming !== null) stop(streaming);
      streaming = mine;

      answering = answering.then(async () => {
        try {
          // The answer is the STOP REASON, and nothing else. The real one
          // carries a `usage` report beside it; nothing in this suite reads
          // that field — olai reads the `usage_update` FRAME for the same
          // question — so it is left out rather than invented here.
          respond(id, { stopReason: await turn(text, mine) });
        } catch (cause) {
          if (cause instanceof Refused) {
            refuse(id, -32603, cause.message);
            return;
          }
          // A turn nobody cancelled that still fell over is not a fault this
          // file has; `refusal` is the protocol's word for the one the agent
          // will not do, and it is the honest one to reach for.
          respond(id, { stopReason: cause instanceof Cancelled ? "cancelled" : "refusal" });
        } finally {
          if (streaming === mine) streaming = null;
          steered.splice(0);
          mine.stopped.resolve();
        }
      });
      return;
    }

    case "session/cancel":
      // A notification, so there is nothing to answer — but there is something
      // to DO. There is nothing queued on this wire, so this is exactly what a
      // second prompt does minus the second prompt: the turn in flight gives up
      // at its next tick and answers `stopReason: "cancelled"`.
      if (streaming !== null) stop(streaming);
      return;

    default:
      if (id !== undefined) refuse(id, -32601, `method not found: ${String(method)}`);
      return;
  }
};

readMessages<Record<string, unknown>>(process.stdin, (message) => {
  void handle(message);
});
