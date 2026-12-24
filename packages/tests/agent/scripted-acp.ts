import { nativeActivity } from "./native-activity.ts"
/**
 * A scripted ACP agent, for driving the chat loop without a language model.
 *
 * It speaks just enough of the protocol to be indistinguishable from a real
 * agent as far as `packages/server/src/chat/agent.ts` is concerned:
 * line-delimited JSON-RPC on stdio, `initialize` / `session/new` /
 * `session/list` / `session/load` / `session/set_mode` /
 * `session/set_config_option` / `session/prompt`,
 * `_session/steering`, `session/cancel` as a notification, and `session/update`
 * notifications on the way.
 *
 * What makes it worth having is the last thing it does: it calls the REAL
 * internal MCP server, over the real HTTP route, with the token the real
 * `session/new` handed it. So an e2e scenario drives the real panel, the real
 * ops layer and the real store — everything except the part that would need a
 * model, and that part is the one thing a CI lane cannot afford to be
 * non-deterministic about.
 *
 * Behaviour is keyed on the prompt text, so a scenario asks for what it needs:
 *
 *   name <id>    say that id in backticks, and nothing else
 *   links        write two LINKS in prose — a relative `.md` path and an
 *                address of this app — which is what an agent asked about a
 *                vault does unprompted, and what used to reload the whole app
 *   done <id>    call `outlines_done` on that node, then say so
 *   add <title>  call `outlines_add` under the first outline's first root
 *   passage <file> from <old> to <new>   change ONE PASSAGE of a document
 *                through this session's own door: read its `version`
 *                (`markdown_read` with `fields: []`), then `markdown_edit`
 *                `<old>` to `<new>` at that version (`\n` is a newline in
 *                either), and say what the edit answered, a refusal
 *                included, as JSON
 *   edit [file]  report a DIRECT file edit, as a `diff` content block — an
 *                outline if the name ends `.olai` (`yard.olai`'s gains a
 *                wikilink in a title), an over-budget rewrite for
 *                `huge.md`, unbroken tokens (add, remove, and a same-line
 *                context row) for `long.md`, an ordinary
 *                markdown edit otherwise
 *   hunks [file] the same edit landing in THREE PLACES — the announcement's one
 *                optimistic block, then the PostToolUse report the real
 *                adapter builds out of `structuredPatch`: one `diff` block per
 *                hunk, every one of them under the same path
 *   olai <tool> [json]  call that olai tool with those arguments, and say its answer
 *   servers      name the MCP servers this session was handed
 *   compaction <label>  say where the last session open was told to compact
 *                (`_meta.claudeCode.options.settings`), which call opened it,
 *                and which compaction-overriding variables this spawn sees
 *   attach <name> <status>  say what the wrapped CLI reports about its
 *                connection to that server from the NEXT turn on — the
 *                `mcp_servers` status of the adapter's `init`, which is one
 *                turn late for the reason `model` is
 *   slow         dawdle, long enough to cancel
 *   deaf         go quiet with our stdin closed, so nothing said back arrives
 *   talkative    keep streaming through a cancel, the way a slow one does
 *   picture      answer with an `image` block, which the panel cannot draw
 *   lose         refuse every `session/list` from here on
 *   flood        say more than fits, so scrolling is a thing that can be tested
 *   stream [slow]  a five-paragraph answer, five characters a chunk — a real
 *                model's shape, for measuring what streaming one costs the
 *                wire. `slow` paces the chunks the way a model does, which is
 *                what makes the FRAME count mean something
 *   hold         start a tool call and STOP there, until released
 *   abandon      announce a tool call, never report on it, and END THE TURN
 *                anyway — alive and idle afterwards, which `crash` is not. It
 *                is what a turn that gave up on a call leaves behind: a row the
 *                wire still calls `in_progress`, forever, in a conversation
 *                somebody can go on talking to
 *   watch        ARM A BACKGROUND TASK the way the patched adapter reports one:
 *                a call that goes `in_progress` and stays there past the end of
 *                the turn, carrying the harness's own task on its `_meta`. Its
 *                DEATH — the two bookends, and the sentence the exit code
 *                arrives in — lands when a scenario releases it, which is the
 *                whole point: by then the turn that armed it is long over
 *   twice        report one tool call with the SAME frame sent twice, byte for
 *                byte — the announcement and the completion each repeated
 *   error        answer `session/prompt` with a JSON-RPC error instead of a
 *                stop reason, and STAY ALIVE — one turn that failed, in a
 *                conversation that is still there
 *   subagent     spawn TWO agents and interleave their tool calls with each
 *                other's, each frame stamped with the `Agent` call it came out
 *                of — the whole of what the adapter says about who did what
 *   subagent slow  spawn ONE and have it do nothing until released, which is
 *                what a fan-out looks like for as long as anybody watches it:
 *                the spawn's own frame is on the wire and not one frame from
 *                the agent is
 *   subagent again  RESUME the agent the last subagent turn spawned: the
 *                harness starts that agent's task a second time, so the
 *                adapter reopens the call that SPAWNED it and the same row
 *                runs, calls and reports again — one agent, one row, one door,
 *                two outings
 *   subagent notify  spawn ONE async agent, end the turn, and on release
 *                inject a `<task-notification>` user chunk the way the
 *                harness does — the leftover door, for a forwarded chunk
 *                the patched pin never actually sends
 *   subagent report  the same spawn, but the report arrives the way the
 *                SHIPPED pin files it: a `tool_call_update` carrying
 *                `_meta.claudeCode.backgroundTask.report`, no user chunk
 *   subagent crash  the same, and then FALL OVER while it is still out —
 *                which leaves a `pending` Agent call nothing will ever
 *                complete, on rows a dead agent's panel deliberately keeps
 *   refuse busy  refuse every `session/prompt` that arrives while a turn is
 *                RUNNING, from here on — an agent with no queue at all, which
 *                is neither of the two olai ships against and is the shape an
 *                older adapter has
 *   refuse steering   turn `_session/steering` into an error from here on, so
 *                a scenario can see what a panel does with words it could not
 *                deliver
 *   swallow steering  take every `_session/steering` and NEVER ANSWER it, so
 *                a scenario can see the other face: an agent that went quiet
 *                with a person's words on the wire, where nothing here can say
 *                whether they landed
 *   slow steering  make `_session/steering` answer two seconds late from here
 *                on, so a cancel can overtake a steer already in flight
 *   model <id>   switch the model the way the wrapped CLI does — which is to
 *                say silently, and not observably until the NEXT turn
 *   reconfig     re-announce the session's config options unchanged, the way
 *                the adapter does when anything else in that set moves
 *   window <n> [hold]   move the context WINDOW, the way the adapter does when
 *                it corrects a seeded guess at the end of a turn. `hold` stops
 *                between the turn's two usage frames, so a scenario can look at
 *                the mid-stream window rather than infer it
 *   ask          ask a structured question and report the answer
 *   ask later    the same, HELD until released — so a scenario can look away
 *                before the question lands, which is what the chat panel's
 *                attention alerts are about
 *   ask two      ask TWO at once, both on the wire together — the shape that
 *                leaves a conversation with two questions waiting, which is
 *                what the chat row's count is counting
 *   ask previews ask one whose options carry PREVIEWS, the way the adapter
 *                forwards AskUserQuestion's `preview`: two options with a
 *                multi-line one each, and one without
 *   ask longpreview  the same shape with one preview far longer than the box
 *                that shows it, and one option without
 *   askstrict    ask one with a REQUIRED, typed field, the way an MCP server does
 *   plan         ask to leave plan mode, the way the adapter does
 *   permit       ask permission for an ops tool, which needs no person
 *   nameless     ask permission for a tool nothing has named
 *   read youtube <target>, captions for youtube <target> [in <lang>]
 *                list olai's tools, ask permission for `youtube_read` or
 *                `youtube_captions` under its own name, and call it; says
 *                `<tool> is not offered` when the list lacks it
 *   subagent asks     a SPAWNED agent asks permission mid-run — the request
 *                itself stamped with the `Agent` call it came out of
 *   subagent elicits  the same, as an `AskUserQuestion` elicitation, which
 *                names the tool call it was asked from and nothing else
 *   external <server> <tool> <json-args>   call a tool on an ATTACHED stdio
 *                MCP server — one of the `mcpServers` the client handed
 *                `session/new`, spawned on first use — with the frames a real
 *                call's turn would wear, the result's first text block said
 *                back in prose. It is how a scenario gets a workbench agent to
 *                USE one of olai's probed tools rather than merely log that
 *                the server arrived
 *   crash        exit mid-turn, having SPOKEN first
 *   vanish       exit mid-turn having said NOTHING AT ALL — not even the
 *                usage frames every other turn opens with, so the client has
 *                no evidence the prompt was ever read. The other side of
 *                `crash`, and the pair is what pins which of the two may put a
 *                mark on the message that started the turn
 *   a prompt naming an attached file   read the file and say how big it is
 *   anything     one chunk of prose and an `end_turn`
 *
 * The last three are REQUESTS to the client rather than notifications, which is
 * the shape those parts of the protocol have: the agent stops until an answer
 * comes back. `ask` refuses to ask at all unless the client advertised
 * `elicitation.form` at `initialize` — which is what makes the capability
 * itself something a scenario can assert, rather than a line in a file that
 * could be deleted with every test still passing.
 *
 * `hold` is how a scenario gets to look at a turn WHILE it is happening. A
 * turn that finishes in a millisecond can only be asserted about afterwards,
 * and afterwards is precisely when the bugs this suite exists for stop being
 * visible: a row that is remounted on every frame looks perfect once the frames
 * stop. It waits for a file (`.agent-release` in the directory it was started
 * in) rather than for a clock, so the scenario says when — a dot-file, which
 * the store's walk prunes, so waiting for one is not itself an edit.
 *
 * A LOAD THAT DAWDLES is `.agent-hold-load`, released by the same
 * `.agent-release` a held turn waits on: `session/load` sits on the wire until
 * a scenario says when, which is the only stretch in which a client is between
 * conversations and a second open can be started against the first.
 *
 * REFUSING TO OPEN A CONVERSATION is a dot-file per verb
 * (`.agent-refuse-new`, `.agent-refuse-load`), for the same reason stored
 * sessions are an environment variable: it is a property of the machine rather
 * than of anything the client says, and one of the two paths that opens a
 * conversation is a SERVER STARTING, which no prompt can reach. The agent stays
 * up, answers `session/list`, and says no to the one verb — which is a live
 * agent with no conversation, and not a dead one. That refusal is `-32603`:
 * an agent that WILL NOT resume, in its own words.
 *
 * A REAL NOT-FOUND is a different answer and wears the protocol's own code.
 * With the on-disk store on (below), a `session/load` of an id the store never
 * recorded is refused `-32002` — "Resource not found" — which is what an
 * engine says about a conversation minted on some other computer, and the one
 * refusal the panel draws its *this chat isn't on this machine* face for.
 *
 * STORED SESSIONS are an environment variable, because which boot path runs is
 * a property of the machine the agent woke up on rather than of anything the
 * client says: `OLAI_FAKE_ACP_STORED` unset means nothing is stored (so a
 * client boots with `session/new`), and set means `session/list` answers and
 * `session/load` replays. There are two of them, and either can be taken AWAY
 * between boots (`.agent-forgot-<sessionId>`, the way `hold` is released): a
 * conversation the client remembers being in and can no longer open is the case
 * its fallback exists for, and a scenario has to be able to reach it.
 *
 * A conversation MINTED THIS RUN, on the other hand, is runtime state of this
 * process, exactly as a real agent's transcript file is a fact its disk picked
 * up while it was running: once a session opened here has CARRIED A TURN,
 * `session/list` names it ({@link minted}) — the handshake always advertised
 * the list capability for that reason, and a fresh vault is a vault whose list
 * is EMPTY, not one whose agent cannot say so. What a minted row carries is
 * what a turn cost it: its title is the first prompt's words and its stamp is
 * the last prompt's moment. The static pair is never re-read this way — a
 * row `OLAI_FAKE_ACP_STORED` put down keeps its pinned words and stamps, so
 * the scenarios that assert them see one answer from the two shapes.
 *
 * Dumb and deterministic on purpose. This is test infrastructure, not a
 * simulator.
 *
 * It lives in `agent/` rather than in `support/` because Cucumber imports
 * everything under `support/` as part of the world, and importing this reads
 * stdin — which, in the runner's own process, ends immediately and takes the
 * run down with it. A directory of its own is what makes that unrepresentable.
 */

import { spawn } from "node:child_process"
import { appendFileSync, closeSync, openSync, writeFileSync, writeSync, existsSync, readFileSync, rmSync, statSync } from "node:fs"
import { createHash } from "node:crypto"
import { basename, join } from "node:path"

import { readMessages } from "../support/ndjson.ts"
import { emitter, MARKER, RELEASE, released as releasedIn, SLEEP_STAMP, speaking } from "../support/scripted.ts"
import { sessionStore } from "./session-store.ts"
import { newSessionId } from "./session-id.ts"
import { commandLine, commandWords } from "./command.ts"

const OUT = process.stdout

/**
 * THE ENGINE VOCABULARY, as an argument rather than an import. The one thing
 * this file used to special-case for an engine was the shape its adapter puts
 * on a tool-call frame `(`announced`/`wrapped`) and the flavour that decides a
 * handful of behaviours — and each engine's executable passes them in now, so
 * the core names no engine package (`olai-plugin-claude/testlib` and
 * `olai-plugin-codex/testlib` left with the split).
 *
 * The shape is the two fixture vocabularies' common ground, structural on
 * purpose: the core reads a call's announcement and completion OFF the wire's
 * frames, and the frames' fields are what `announced`/`wrapped` contribute.
 */
/** A `CallToolResult` is the payload a wrapped engine's `tools/call` answer
 *  is read as — text blocks, an optional `structuredContent`, an optional
 *  `isError`, the three facts a call's outcome is made of. */
export interface CallToolResult {
  readonly content: { type: "text"; text: string }[]
  readonly structuredContent?: Record<string, unknown>
  readonly isError?: boolean
}
export interface ScriptedTool {
  /** The `session/update` fields a tool-call ANNOUNCEMENT carries — what an
   *  engine's adapter says about a call at the moment it starts. */
  readonly announced: (
    server: string,
    tool: string,
    args: unknown,
  ) => Readonly<Record<string, unknown>>
  /** The `session/update` fields a COMPLETED call carries — what a finished
   *  call reports back, `rawOutput` first. */
  readonly wrapped: (
    result: CallToolResult,
  ) => { readonly rawOutput: unknown; readonly content?: ReadonlyArray<Record<string, unknown>> }
}

/** Which engine's vocabulary this run answers with, and which flavour it runs.
 *  Both are the caller's argument ({@link scripted}) rather than an
 *  environment variable, because the executable is the arm: claude's runs the
 *  claude vocabulary, codex's the codex one, and no flag can flip a running
 *  fake into speaking for the other engine. */
let toolWire: ScriptedTool = { announced: () => ({}), wrapped: () => ({ rawOutput: undefined }) }

/**
 * WHAT THIS AGENT'S SPAWN SAW of its own-memory switch — the input for the
 * `memory` verb, read where a real harness would read it, so the e2e proves
 * the switch crossed the spawn rather than trusting a sibling unit test.
 *
 * `CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1"` is the whole of the claude switch;
 * the codex one lives inside a `CODEX_CONFIG` JSON overlay's
 * `features.memories`, beside every key the operator set — and what the
 * operator set is reported too, so a merge that dropped it is as visible as
 * one that missed the switch. The fake reports what its spawn saw, plain:
 * `harness memory: off (…)` when a switch is present, `harness memory: on`
 * otherwise. Only engines with a switch have a `memory` scenario — opencode,
 * pi and omp have none, so their fakes never answer this verb.
 */
const memoryReport = (): string => {
  const made = (value: string): string => `harness memory: off (${value})`
  if (process.env["CLAUDE_CODE_DISABLE_AUTO_MEMORY"] === "1") return made("auto memory disabled")
  try {
    const config: unknown = JSON.parse(process.env["CODEX_CONFIG"] ?? "")
    if (typeof config === "object" && config !== null && !Array.isArray(config)) {
      const record = config as Record<string, unknown>
      const features = record["features"]
      if (typeof features === "object" && features !== null && !Array.isArray(features)) {
        const settings = features as Record<string, unknown>
        if (settings["memories"] === false) {
          const kept = Object.keys(record).filter((key) => key !== "features").map((key) => `${key}=${String(record[key])}`)
          return made(`features.memories=false` + (kept.length === 0 ? "" : `, kept ${kept.join(" ")}`))
        }
      }
    }
  } catch {
    // Not JSON: the CODEX_CONFIG overlay is absent or unreadable.
  }
  return "harness memory: on"
}

/**
 * WHAT THIS AGENT'S LAST SESSION OPEN SAID ABOUT COMPACTION, and which call
 * said it — `_meta.claudeCode.options.settings` off `session/new` or
 * `session/load`, where the real adapter reads the settings it hands the CLI
 * as the session's own. Recorded by {@link openSession}; `null` before any open.
 */
let opened: { readonly method: string; readonly settings: unknown } | null = null

/**
 * The variables that would override where Claude Code compacts, spelled here
 * by their literal names for the reason the memory switch is: what the e2e
 * proves is that the engine's strip reached the spawn, and a spelling imported
 * from the engine would tie the proof to the thing it checks.
 */
const COMPACTION_VARIABLES = [
  "DISABLE_AUTO_COMPACT",
  "DISABLE_COMPACT",
  "CLAUDE_CODE_AUTO_COMPACT_WINDOW",
  "CLAUDE_AUTOCOMPACT_PCT_OVERRIDE",
]

/**
 * The input for the `compaction <label>` verb: what the session open set and
 * what the spawn saw, read where a real adapter would read them. One line, the
 * scenario's own label first, so an answer can be told from the same report
 * an earlier turn — or a replayed transcript — already put on screen:
 *
 *   compaction <label>: on at window <n>; overrides seen: none; opened by session/new
 *   compaction <label>: not set; overrides seen: DISABLE_AUTO_COMPACT; opened by session/load
 */
const compactionReport = (label: string): string => {
  const settings = opened?.settings as
    | { readonly autoCompactEnabled?: unknown; readonly autoCompactWindow?: unknown }
    | undefined
  const told = settings === undefined
    ? "not set"
    : `${settings.autoCompactEnabled === true ? "on" : "off"} at window ${String(settings.autoCompactWindow)}`
  const seen = COMPACTION_VARIABLES.filter((name) => process.env[name] !== undefined)
  return `compaction ${label}: ${told}; overrides seen: ${seen.length === 0 ? "none" : seen.join(", ")}; ` +
    `opened by ${opened?.method ?? "nothing"}`
}

/**
 * The input for the `carried <label>` verb: EVERY setting the last session
 * open carried, not only the two {@link compactionReport} reads. The session's
 * settings replace the ones Claude Code was launched with, so a key olai adds
 * here beside the compaction pair would outrank a person's own setting for it;
 * this report is what lets a scenario see one. Keys sorted, each value as
 * JSON, so the line differs whenever the object does:
 *
 *   carried <label>: autoCompactEnabled=true, autoCompactWindow=233000; opened by session/new
 *   carried <label>: none; opened by session/load
 */
const carriedReport = (label: string): string => {
  const settings = opened?.settings
  const told = typeof settings === "object" && settings !== null && Object.keys(settings).length > 0
    ? Object.entries(settings)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
      .join(", ")
    : settings === undefined ? "none" : JSON.stringify(settings)
  return `carried ${label}: ${told}; opened by ${opened?.method ?? "nothing"}`
}
let isCodex = false

/** The wire, and what an agent puts on it — the transport this file shares with
 *  the other scripted agent ({@link ../support/scripted.ts}). What is NOT
 *  shared is anything either of them MEANS: the frames, the `_meta`, the call
 *  ids and the option order are this file's own, which is the whole reason two
 *  fakes are worth having. */
const emit = emitter(OUT)
const { notify: sendNotification, refuse, request, respond, take, withdraw } = speaking(emit, "agent")
const notify = (method: string, params: unknown): void => {
  if (method === "session/update" && typeof params === "object" && params !== null
    && "sessionId" in params && typeof params.sessionId === "string"
    && "update" in params && typeof params.update === "object" && params.update !== null) {
    sessionStore(cwd).update(params.sessionId, params.update as Record<string, unknown>)
  }
  sendNotification(method, params)
}

/**
 * Prompts this agent has READ and not yet started on — its queue, made
 * askable.
 *
 * The queue itself is the promise chain at the bottom of this file, which has
 * held mid-turn prompts behind the running turn since before anything asked it
 * to. What this adds is the one question a cancel has to ask of it.
 */
/** WHAT AN `Agent` CALL IS TITLED, which is the tool's name and never the
 *  description it was sent with. The adapter's own behaviour, modelled here
 *  because a fixture that titled a spawn by its description made four surfaces
 *  that read the title look right in this suite and be wrong in front of a
 *  person — see `spawn` below. */
const SPAWN_TITLE = "Task"

/** The two previews `ask previews` sends, as the agent would write them: an
 *  ASCII mockup with leading spaces and columns that line up, and a second
 *  one that is plainly a different picture. `packages/plugins/chat`'s
 *  `the_agent.feature` reads them back character for character. */
const OAK_PREVIEW = [
  "  +--------+--------+",
  "  | drawer | drawer |",
  "  +--------+--------+",
  "  |  door  |  door  |",
  "  +--------+--------+",
].join("\n")
const BIRCH_PREVIEW = [
  "  +-----------------+",
  "  |  open shelves   |",
  "  +-----------------+",
].join("\n")
/** ... and `ask longpreview`'s: sixty numbered lines, far past any box. */
const LONG_PREVIEW = Array.from({ length: 60 }, (_, at) => `  shelf ${at + 1}`).join("\n")

const waiting = new Set<unknown>()

/**
 * ... and the ones a CANCEL answered while they were still waiting.
 *
 * THE PINNED ADAPTER'S OWN SHAPE (0.117.1): `session/cancel` settles the
 * running turn and every queued turn `cancelled`, and the queued ones are
 * dropped: their words never run. So one press of cancel produces a
 * `cancelled` per turn in flight, in whichever order they come back, and the
 * panel has to say one thing about it. Before 0.117.0 the queued words ran
 * anyway.
 */
const settledEarly = new Set<unknown>()

/**
 * Take back every question still on the wire, the way a real agent does when
 * its turn is cancelled: `$/cancel_request` per outstanding id, which aborts
 * the client's handler.
 *
 * The promises are resolved by the registry rather than waited on, because a
 * cancelled request gets no response — that is the point of cancelling it — so
 * an agent that went on awaiting them would hang on a turn it had just
 * abandoned. WHICH notification says so is this adapter's own, which is why the
 * loop is here and the bookkeeping is not.
 */
const withdrawRequests = (): void => {
  for (const id of withdraw()) {
    notify("$/cancel_request", { requestId: id })
  }
}

const noise = (line: string): void => {
  process.stderr.write(`${line}\n`)
}

// ── what this process is ───────────────────────────────────────────────

/** Where the client said we are working. Remembered from `session/new` so
 *  `session/list` can answer about it. */
let cwd = process.cwd()
/** Which conversation we are in. A load moves it. */
let sessionId = "fake-session-1"
/** The MCP server the client handed us, if any: `{url, headers}`. */
let mcp: { url: string; headers: Record<string, string> } | null = null
/** The NAMES of every MCP server the client handed us, in the order it sent
 *  them. Olai's own is the http one this file actually calls; the rest are
 *  somebody else's programs on the host, which this file spawns only when a
 *  turn asks for it ({@link externalOf} and its verb, `external <server>
 *  <tool> <json-args>`) — reporting that they arrived is otherwise the whole
 *  of what a scenario about them can ask. */
let servers: ReadonlyArray<string> = []
/** What the wrapped CLI says about its connection to each of them, by name —
 *  the `mcp_servers` status the real adapter forwards on its `init`. Every
 *  server a session is handed is `connected` unless a scenario says otherwise
 *  (`attach <name> <status>`), because that is what a working host does and
 *  what every scenario that is not about this wants. */
const attachment = new Map<string, string>()
/** Set by a `session/cancel` notification, cleared when a prompt is accepted. */
let cancelled = false
/** Whether we shut our own stdin (`deaf`). Read where the end of that pipe
 *  would otherwise mean the client had gone. */
let deaf = false
/** Whether a turn is in flight right now. The one flag `_session/steering`
 *  reads, and the reason it is a flag rather than a look at the queue: a steer
 *  is answered from the READ LOOP, while the turn it is about is still sitting
 *  in `handle`. */
let running = false
/** What has been steered into the turn in flight and not yet acted on, in the
 *  order it arrived. Drained by the turn itself ({@link takeSteering}) — which
 *  is the whole difference a scenario can see between a message that steered a
 *  turn and one that waited for it. */
const steered: Array<string> = []
/** Whether `_session/steering` refuses from here on (`refuse steering`). An
 *  agent that is alive, listening, and cannot be told anything more until its
 *  turn is over — which is the one case where a person's words have nowhere to
 *  go but back on the screen. */
let steerRefused = false
/**
 * Whether a `session/prompt` arriving while a turn RUNS is refused outright
 * (`refuse busy`).
 *
 * The world's third leg, and the only one this file does not otherwise have:
 * both agents olai ships against hold a mid-turn prompt and answer it in
 * order, so an agent that says NO to one — an older adapter, one that never
 * grew a queue — was a case reasoned about rather than driven. Refused rather
 * than swallowed because a refusal is the shape a panel can be right or wrong
 * about: the row keeps the words, wears *not sent*, and offers to send them
 * again, which is what a scenario can hold this end to.
 */
let busyRefused = false
/**
 * Whether `_session/steering` is taken and never answered from here on
 * (`swallow steering`).
 *
 * The other half of {@link steerRefused}, and the DIFFERENT thing entirely: a
 * refusal is an answer, and this is the absence of one. The turn goes on
 * normally — this agent is alive, reading, and streaming — which is what makes
 * it the honest shape of the case a client can only meet with a deadline. It
 * is not `deaf`: that one destroys its own stdin and stops taking anything at
 * all, so the cancel it exists for is unreachable too.
 */
let steerSwallowed = false
/**
 * How long `_session/steering` sits on a steer before answering (`slow
 * steering`). Zero answers off the read loop, which is what every other
 * scenario wants and what a real adapter does.
 *
 * A delay is the only way to stage the ORDERING a client can get wrong: a
 * person sends mid-turn and then cancels, and the steer answers after the turn
 * it was aimed at is gone. Long enough that the cancel always wins — the
 * scenario presses one button after the other, which is hundreds of
 * milliseconds — and it is the only direction that can flake, since a steer
 * that answered too EARLY would simply be injected and the scenario would say
 * so.
 */
let steerDelayMs = 0
const SLOW_STEER_MS = 2_000
/** Whether `session/list` refuses from here on (`lose the conversations`). A
 *  prompt rather than an environment variable, because boot ASKS — a server
 *  that refused from the start would fail its own boot instead of reaching the
 *  picker, which is the thing under test. */
let listRefused = false
/** What the client said it can do, out of `initialize`. Read for one thing: a
 *  client that did not advertise `elicitation.form` is one a real adapter would
 *  never ask a structured question of, and this one does not either. */
let capabilities: Record<string, unknown> = {}



const STORED = process.env["OLAI_FAKE_ACP_STORED"] ?? ""
const stored = () => STORED !== ""

const STORED_TITLES: Record<string, string> = {
  "fake-stored-old": "an older conversation",
  "fake-stored-new": "the last conversation",
}

/**
 * THE CONVERSATIONS THIS PROCESS HAS SEEN CARRY A TURN, by id — the live half
 * of `session/list`: what a real agent's transcript files say about
 * conversations STARTED after it woke up, which the environment variable
 * above can never say because it was read once, at spawn.
 *
 * A turn accepted is the mark — not the open: a fresh session nobody has
 * spoken into has no transcript, so listing it would be claiming a
 * conversation that is nowhere. Whose it is is `sessionId` at the moment of
 * the prompt: the same rule the static pair reads `cwd` by — the session a
 * turn is IN is the one it lands on.
 */
interface Minted {
  readonly title: string | null
  readonly updatedAt: string
  readonly messageCount: number
}
const minted = new Map<string, Minted>()

/** The list, whole: the pair the machine woke up with, plus whatever this run
 *  minted — each shape pruned its own way, and the static ids winning any
 *  overlap so their pinned words and stamps never move. */
const listedSessions = () => {
  if (sessionStore(cwd).enabled) return sessionStore(cwd).list()
  const staticRows = stored() ? storedSessions() : []
  const staticIds = new Set(staticRows.map((row) => row.sessionId))
  return [
    ...staticRows,
    ...[...minted]
      .filter(([id]) => !staticIds.has(id) && !forgotten(id))
      .map(([sessionId, row]) => ({
        sessionId,
        cwd,
        title: row.title,
        updatedAt: row.updatedAt,
        _meta: { claudeCode: { messageCount: row.messageCount } },
      })),
  ]
}

/** Whether a scenario has made this conversation GONE — deleted from the
 *  agent's own store, which is the case a client's fallback exists for. A
 *  dot-file per session id in the served directory, like {@link RELEASE}: the
 *  store's walk prunes those, so arming one is not an edit. Per ID rather than
 *  one flag for the older row, so "the newest is gone" needs no second
 *  mechanism. */
const forgotten = (sessionId: string): boolean =>
  existsSync(`${cwd}/.agent-forgot-${sessionId}`)

/**
 * ...AND WHETHER ITS STORE CANNOT OPEN ONE IT STILL NAMES — `.agent-missing-
 * <sessionId>`, answered `-32002` by `session/load` and invisible to
 * everything else.
 *
 * NOT {@link forgotten}, and the difference is the whole reason there are two:
 * a forgotten conversation is gone from `session/list`, so nothing can even
 * offer it. This one is still LISTED — it is in the index, it has a title, a
 * person can see it in past sessions — and the transcript behind it cannot be
 * read. That is the real shape of a vault opened on a second machine, and the
 * only way to reach the panel's *this chat isn't on this machine* face for a
 * chat that is not the node's current one.
 */
const missingHere = (sessionId: string): boolean =>
  existsSync(`${cwd}/.agent-missing-${sessionId}`)

/**
 * Whether this agent REFUSES to open a conversation — `new`, `load`, or both.
 *
 * An answer rather than a silence, which is the whole of what the client has to
 * tell apart: the process is up, the handshake is done, `session/list` answers,
 * and the one thing it will not do is put somebody in a conversation. A client
 * that read that as a dead agent would say `not running` about a process that
 * had just spoken to it.
 *
 * A DOT-FILE per verb, the way {@link forgotten} and the release are — the
 * store's walk prunes those, so arming one is not an edit — and read at the
 * moment of the request rather than at boot, because the two paths a client
 * opens a conversation through are a person pressing something and a SERVER
 * STARTING, and a scenario has to be able to reach the second one by arming a
 * file and restarting.
 */
const refusesToOpen = (verb: "new" | "load"): boolean =>
  existsSync(`${cwd}/.agent-refuse-${verb}`)

/**
 * Whether `session/load` DAWDLES — armed by `.agent-hold-load`, released by
 * the same `.agent-release` a held turn waits on.
 *
 * A load is the one open that takes real time: the agent re-opens a
 * conversation and replays every message in it before it answers, which is why
 * the client gives it its own two-minute deadline. `hold` is how a scenario
 * gets to look at the client DURING one — the stretch where a person's next
 * keystroke lands on a panel that is between conversations, and the only
 * stretch in which a second open can be started against the first.
 */
const holdsLoad = (): boolean => existsSync(`${cwd}/${MARKER.holdLoad}`)

/** THE CONVERSATION THIS DIRECTORY KEEPS, when a scenario armed
 *  {@link MARKER.oneConversation}: minted by the first `session/new` and
 *  answered by every one after it. `null` when not armed. Read and written
 *  through one open file, so what is written is the file that was read. */
const keptConversation = (): string | null => {
  let fd: number
  try {
    fd = openSync(join(cwd, MARKER.oneConversation), "r+")
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code === "ENOENT") return null
    throw cause
  }
  try {
    const kept = readFileSync(fd, "utf8")
    if (kept !== "") return kept
    const minted = newSessionId()
    writeSync(fd, minted)
    return minted
  } finally {
    closeSync(fd)
  }
}

/**
 * Whether the next `session/new` WAITS — armed by `.agent-hold-open`, released
 * by `.agent-release`, the way the opencode- and Oh My Pi-shaped agents honour
 * it. The marker is removed as it is read, so one arming holds one open. The
 * hold comes before the refusals are read, so a scenario can arm a refusal
 * while the open is still waiting.
 */
const holdingOpen = (): boolean => {
  const marker = `${cwd}/${MARKER.holdOpen}`
  if (!existsSync(marker)) return false
  rmSync(marker, { force: true })
  return true
}

/**
 * Whether this handshake ADVERTISES NOTHING — no queue, no steering.
 *
 * Read at `initialize` and off the filesystem, for `refusesToOpen`'s reason: it
 * is a property of the machine the agent woke up on rather than of anything the
 * client says, and the client hears it exactly once, before it has said
 * anything at all.
 *
 * What it buys is the panel's OTHER face, on one agent: a conversation with
 * something that has told olai nothing about itself. Every send still goes and
 * this file still queues them; what the panel stops doing is promising a person
 * their message will be got to, and offering them an interruption to press.
 */
const silent = (): boolean => existsSync(`${cwd}/${MARKER.saysNothing}`)

/**
 * Whether this handshake KEEPS ITS IDENTITY and offers NO WAY IN — the agent a
 * gateway or a third-party backend produces, and the one state that draws the
 * agent line's account as a label rather than a button. Read at `initialize`,
 * like {@link silent}, and it silences the METHODS only: `publishIdentity` is
 * untouched, which is the whole difference between the two markers.
 */
const identityOnly = (): boolean => existsSync(`${cwd}/${MARKER.identityOnly}`)

/**
 * WHETHER THIS AGENT NEEDS A SIGNATURE FIRST — ACP's `-32000`, on the three
 * verbs that can carry it: opening a conversation, loading one, and a turn.
 *
 * TWO DOT-FILES, and the pair is the whole mechanism: a scenario arms
 * {@link MARKER.needsAuth} to say the machine has no credential, and whichever
 * sign-in COMPLETES leaves {@link MARKER.signedIn} — the login script for the
 * method olai runs (`./fake-login.ts`), this file for the one it runs itself
 * ({@link authenticateDeviceCode}). Read at the moment of the request rather
 * than at boot, because one of the two paths that opens a conversation is a
 * SERVER STARTING and the other is a person pressing something.
 *
 * A FILE AND NOT A FLAG, so that both ends see it: the login runs in a process
 * of its own, and "I have signed in" is exactly the kind of news a filesystem
 * carries between two processes that never meet.
 *
 * ...AND ONE STATE THAT IS NO DIRECTORY'S. A dot-file says "no credential in
 * the directory this agent was started in", which is the whole of what a
 * scenario that only ever starts an agent in the served directory needs. A
 * DOWNLOADED copy is started in two — olai's own, for `--version` and the
 * answer check, and the served one, for the conversation — and having no
 * account is a property of the MACHINE in both. {@link signedOutMachine} is
 * that state: the copy itself reported it before any request arrived, and
 * {@link MARKER.signedIn} still releases it, so a sign-in made inside a
 * conversation ends it here too.
 */
const needsSignature = (): boolean =>
  (existsSync(`${cwd}/${MARKER.needsAuth}`) || signedOutMachine())
  && !existsSync(`${cwd}/${MARKER.signedIn}`)

/** WHETHER THE COPY ITSELF SAID NOBODY IS SIGNED IN — codex's `codex-acp` asks
 *  its `codex` `login status` and sets this when that fails, the way the real
 *  adapter reads the CLI's own credential.
 *
 *  READ AT THE REQUEST rather than at import, like every other state here: the
 *  executable that asks the program sets the variable AFTER importing this
 *  module, which a module-level constant would have read one step too early. */
const signedOutMachine = (): boolean => process.env["OLAI_FAKE_SIGNED_OUT"] === "yes"

/**
 * Whether the person has finished at a vendor's page — a marker a scenario
 * writes, since this suite cannot visit one. Consumed by the elicitation that
 * was waiting on it, so a second sign-in in the same scenario waits again
 * rather than passing at once.
 *
 * `still` is the THIRD argument and it is load-bearing: a sign-in can end
 * because the person backed out, and this loop outlives it. Left running, the
 * abandoned poller would be the one to consume the NEXT scenario step's marker
 * — which is how a second attempt in one scenario was failed by the first
 * attempt's ghost (`released` takes the same argument for the same reason).
 * It is checked BEFORE the marker, so a poller that lost its race cannot take
 * one on the way out.
 */
const waitAtThePage = async (still: () => boolean = () => true): Promise<boolean> => {
  const marker = `${cwd}/${MARKER.atThePage}`
  for (let waited = 0; waited < LOGIN_LIMIT_MS; waited += 100) {
    if (!still()) return false
    if (existsSync(marker)) {
      rmSync(marker, { force: true })
      return true
    }
    await new Promise((done) => setTimeout(done, 100))
  }
  return false
}

/** Long enough that a scenario has time to say the person finished at a page,
 *  short enough that a scenario which forgot to fails on its own assertion. */
const LOGIN_LIMIT_MS = 20_000

/**
 * THE PINNED CLAUDE ADAPTER'S OWN REMOTE TEST, reproduced — `auth-methods.js`
 * (0.117.1) computes `isRemote` from exactly these five, and on a remote session
 * it offers only its full-screen TUI login instead of the paste-a-code methods.
 *
 * A FAKE THAT FEELS REMOTE IS THE POINT: `olai-plugin-claude` strips these from
 * its adapter's spawn (`Adapter.unset`), and the harness sets one of them on
 * the server so that this test is not a fact about the CI machine's
 * environment. If the strip ever goes, the methods this file offers change and
 * every sign-in scenario fails at the first press — which is the only way a
 * regression in "the adapter must not hear this" can be caught.
 */
const REMOTE_SIGNALS = ["NO_BROWSER", "SSH_CONNECTION", "SSH_CLIENT", "SSH_TTY", "CLAUDE_CODE_REMOTE"]

const feelsRemote = (): boolean =>
  REMOTE_SIGNALS.some((name) => (process.env[name] ?? "") !== "")

/** The command line a `terminal` method hands the client, in the shape the real
 *  adapter writes — `process.execPath` plus its own argv (`acp-agent.js`), which
 *  for this file is bun plus the login script beside it. */
const terminalAuth = (mode: string, label: string) => ({
  command: process.execPath,
  args: [join(import.meta.dirname, "fake-login.ts"), mode],
  label,
})

/** THE NOTIFICATION BY WHICH AN AGENT SAYS WHO IT IS SIGNED IN AS — the
 *  `_meta`-based ACP extension both pinned adapters implement. Spelled here
 *  rather than imported from `@kolu/acp`, because this fake is an independent
 *  WITNESS: a name shared with the client would let both sides agree by
 *  construction, which is the whole reason there is a fake at all. */
const AUTH_STATUS_METHOD = "_auth/status_update"

/** The account each flavour reports when a scenario has not written one down.
 *  Claude's is a subscription on the `max` plan, Codex's a `plus` one — the
 *  labels the real adapters produce, so the chip a scenario reads is the chip a
 *  person reads. */
const defaultIdentity = (): Record<string, unknown> => isCodex
  ? {
    kind: "account",
    label: "ChatGPT Plus",
    account: { email: "you@example.com", plan: "plus" },
  }
  : {
    kind: "account",
    label: "Claude Max",
    account: { email: "you@example.com", organization: "Olai", plan: "max" },
  }

/**
 * WHO THIS AGENT SAYS IT IS, right now — the scenario's marker over the state
 * the machine is in, over the flavour's default.
 *
 * Read from the filesystem at every point the real adapters read their own
 * identity, because that is what makes "switched account in another terminal"
 * a thing a scenario can do: it rewrites {@link MARKER.identity} and the next
 * prompt is what notices. A marker that is not JSON is treated as absent, the
 * same direction a probe that cannot read its own identity takes.
 *
 * NO CREDENTIAL IS A KNOWN LOGGED-OUT STATE, not a default account: while
 * {@link needsSignature} holds — the machine the scenario armed — the real
 * adapters report `kind: "none"` (a refused `createSession` reports the account
 * that was refused, and a CLI probe with nothing to read is `none`). Reporting
 * a signed-in account there would put "Signed in as …" above a chooser that
 * exists precisely because nobody is signed in. The marker still wins over it:
 * a scenario that wrote one has said who the process is, and a completed login
 * leaves one behind.
 */
const identityNow = (): Record<string, unknown> => {
  const path = `${cwd}/${MARKER.identity}`
  if (existsSync(path)) {
    try {
      const read: unknown = JSON.parse(readFileSync(path, "utf8"))
      if (typeof read === "object" && read !== null && !Array.isArray(read)) {
        return read as Record<string, unknown>
      }
    } catch {
      // Not JSON: treated as absent, like a probe that could not read itself.
    }
  }
  if (needsSignature()) return { kind: "none", label: "Not logged in" }
  return defaultIdentity()
}

/** What this connection has already said, as the JSON it said — the real
 *  adapters' own rule, and the reason a scenario can assert that a rewrite
 *  does NOT reach the panel until the next prompt: a push goes out only when
 *  the payload changed. */
let publishedIdentity: string | null = null

/**
 * SAY WHO THIS AGENT IS, if it is news — called where the pinned adapters read
 * their identity: after `initialize`, at each session opened (a REFUSED one
 * included, so the client knows which account was refused), and at the start of
 * every prompt (which is how a `/login` done in another terminal shows up on
 * the next message, mid-turn if that is when the read lands).
 *
 * `.agent-says-nothing` silences this along with everything else the handshake
 * would have advertised: an agent that says nothing about itself does not name
 * an account either.
 */
const publishIdentity = (): void => {
  if (silent()) return
  const status = identityNow()
  const said = JSON.stringify(status)
  if (said === publishedIdentity) return
  publishedIdentity = said
  notify(AUTH_STATUS_METHOD, { authStatus: status })
}

/** THE METHODS THIS AGENT OFFERS, which is the one handshake field a scenario
 *  can spend: an agent with none is an agent `/login` is not a gesture for
 *  (`.agent-says-nothing`), and the two engines offer the two KINDS a client
 *  has to draw — a process it runs (Claude) and a page it waits on (Codex). */
const authMethodsOffered = (): ReadonlyArray<Record<string, unknown>> => {
  // NOTHING TO OFFER: an agent that advertises nothing about itself, or one
  // that reports its account but has no way in at all ({@link identityOnly}).
  if (silent() || identityOnly()) return []
  if (isCodex) {
    return [
      // NOT OFFERED BY OLAI — an `env_var` method is a credential box, which is
      // a different feature (`olai-plugin-chat`'s `agent.ts` drops it). It is
      // here so a scenario can assert the drop rather than trust the comment.
      { id: "api-key", name: "API Key", description: "Use an API key to authenticate", type: "env_var" },
      {
        id: "chat-gpt-device-code",
        name: "ChatGPT (device code)",
        description: "Sign in to ChatGPT by opening a verification page and entering a one-time code",
      },
    ]
  }
  if (feelsRemote()) {
    return [{
      id: "claude-login",
      name: "Log in with Claude",
      description: "Run `claude /login` in the terminal",
      type: "terminal",
      args: ["--cli"],
      _meta: { "terminal-auth": terminalAuth("tui", "Claude Login") },
    }]
  }
  return [
    {
      id: "claude-ai-login",
      name: "Claude Subscription",
      description: "Use Claude subscription ",
      type: "terminal",
      args: ["--cli", "auth", "login", "--claudeai"],
      _meta: { "terminal-auth": terminalAuth("login", "Claude Login") },
    },
    {
      id: "console-login",
      name: "Anthropic Console",
      description: "Use Anthropic Console (API usage billing)",
      type: "terminal",
      args: ["--cli", "auth", "login", "--console"],
      _meta: { "terminal-auth": terminalAuth("login", "Anthropic Console Login") },
    },
  ]
}

/** The client's own two, NEWEST LAST — so a client that takes the first entry
 *  instead of the most recently updated one adopts the wrong conversation.
 *
 *  Each carries the one FACT the patched adapter's `session/list` adds beyond
 *  the protocol's four fields (`_meta.claudeCode`,
 *  `@kolu/acp-claude`'s `adapter/patches/session-list-info.patch`): the adapter always reads a count,
 *  and the OLDER of this pair is the one a `/clear` left behind, so the fake
 *  names what replaced it. The second line of a picker's row is what a
 *  scenario reads off this. */
const storedSessions = () =>
  [
    {
      sessionId: "fake-stored-old",
      cwd,
      title: STORED_TITLES["fake-stored-old"],
      updatedAt: "2026-07-01T09:00:00.000Z",
      _meta: { claudeCode: { messageCount: 47, supersededBy: "fake-stored-new" } },
    },
    {
      sessionId: "fake-stored-new",
      // The same place, spelled with a trailing slash: an agent stores the
      // spelling it was handed, and a client comparing strings would miss it.
      cwd: `${cwd}/`,
      title: STORED_TITLES["fake-stored-new"],
      updatedAt: "2026-08-01T17:30:00.000Z",
      // One, and that is the point: the row draws "1 message" singular.
      _meta: { claudeCode: { messageCount: 1 } },
    },
  ].filter((session) => !forgotten(session.sessionId))

/**
 * The picker, shaped the way the real adapter's is.
 *
 * Two rows spelled as ids, and three ALIASES — which is the shape that matters
 * and the one this file used to be missing. The adapter (captured at 0.66.0)
 * offers `default`, `opus[1m]`, `sonnet`, `haiku`: bare family words, while
 * the live model it reports on the wire is a concrete API id like
 * `claude-sonnet-5`. With only id-spelled rows here, a panel that could not
 * bridge the two vocabularies passed every scenario in this suite and named a
 * raw id in front of the person who filed the bug.
 *
 * `opus[1m]` is here for the OTHER direction — the one a review constructed
 * against the real adapter. It is a row that states a context lane, and a live
 * id never states one, so it must NOT be allowed to answer for a bare
 * `claude-opus-5`: that named a 1M window over a session running 200k, in the
 * line a person reads to decide whether to `/compact`.
 *
 * WHAT THE PICKER IS PICKING is a variable rather than a constant, because a
 * client may SET it (`session/set_config_option`) and because a boot resets it:
 * `fake-model-1` is this agent's `settings.json` pin, asserted over whatever the
 * last turn ran, on `session/new` and `session/load` alike. That is the shape
 * the real adapter has (0.73.0: env, then settings, then the resumed
 * transcript — and the first two are re-asserted over the third on resume), and
 * it is the whole of what makes `chat-model-reverts-on-restart` reproducible
 * here.
 *
 * `lyric` is the one alias whose LABEL STATES A VERSION, the way the real
 * adapter labels its `fable` row "Fable 5.2". The panel's naming rule lets
 * such a row answer for `claude-lyric-5-2` and not for `claude-lyric-5-1`,
 * and this agent refuses the raw `claude-lyric-5-1` it does not offer, as the
 * real one refuses `claude-fable-5-1`: a conversation that remembers the older
 * version is not quietly moved onto the newer one. Its family is its
 * own, so every scenario reading the other labels reads them unchanged, and
 * its name has no `s` in it, so the filter scenarios' "s" still narrows to
 * the same two rows.
 */
const MODEL_ROWS = [
  { value: "fake-model-1", name: "Fake One" },
  { value: "fake-model-2", name: "Fake Two" },
  { value: "sonnet", name: "Fake Sonnet" },
  { value: "haiku", name: "Fake Haiku" },
  { value: "opus[1m]", name: "Fake Opus (1M context)" },
  { value: "fable", name: "Fake Fable" },
  { value: "lyric", name: "Fake Lyric 5.2" },
]

/** The picker value the signed-in account may not use, if a scenario named
 *  one in {@link MARKER.refuseModelByAccount}; read per request, like the
 *  other markers, so a scenario can arm it after the agent has booted. */
const refusedForAccount = (): string | null => {
  try {
    return readFileSync(`${cwd}/${MARKER.refuseModelByAccount}`, "utf8").trim() || null
  } catch {
    return null
  }
}

/**
 * THE PIN this agent boots on — its `settings.json`, in effect.
 *
 * A dot-file in the served directory, read at every session open, like
 * {@link forgotten} and for the same reason: a scenario has to be able to move
 * it BETWEEN boots, which is exactly what a redeployed container does when
 * somebody edits its settings. Absent, it is `fake-model-1`, which is what
 * every scenario that never touches it sees.
 */
const pinnedModel = (): string => {
  try {
    return readFileSync(`${cwd}/.agent-pin`, "utf8").trim() || "fake-model-1"
  } catch {
    return "fake-model-1"
  }
}

let currentModel = "fake-model-1"
let reasoning = "medium"
let mode = "code"
let fast = false

const configOptions = () => [
  { id: "model", name: "Model", type: "select", currentValue: currentModel, options: MODEL_ROWS },
  { id: "reasoning", name: "Reasoning", description: "How deeply the agent thinks", type: "select", currentValue: reasoning, options: (currentModel === "fake-model-2" ? ["medium", "high", "xhigh"] : ["medium", "high"]).map(value => ({ value, name: value })) },
  { id: "mode", name: "Mode", type: "select", currentValue: mode, options: ["code", "plan"].map(value => ({ value, name: value })) },
  { id: "fast", name: "Fast mode", type: "boolean", currentValue: fast },
]

/** Every value the picker offers, for the one caller that has to refuse
 *  anything else. DELIBERATELY STRICT: the real adapter would also resolve an
 *  alias or a live API id onto one of these rows (`resolveModelPreference`), so
 *  a client that asked in a vocabulary the picker never offered would pass
 *  against it and fail against an agent that simply reads its own list. What is
 *  under test is that olai asks for a ROW. */
const OFFERED = new Set(MODEL_ROWS.map((row) => row.value))

/**
 * The two texts the `edit` verb reports — a `.md` a real agent would have
 * rewritten with `Edit`.
 *
 * Shaped for what the panel has to do with it rather than for prose: unchanged
 * lines at both ends (so the collapsed-run idiom is exercised on both sides),
 * a replaced block in the middle, and enough rows in total that the trim has
 * something to hide and the expand has something to show.
 */
const EDITED = {
  before: [
    "# Kitchen notes",
    "",
    "The remodel is in three parts, and two of them are waiting on the third.",
    "",
    "- oak doors, twelve of them, ordered on the second",
    "- a worktop nobody has chosen yet",
    "- the sink stays exactly where it is",
    "- the tiles are somebody else's problem",
    "",
    "Nothing here is decided until the worktop is.",
    "",
  ].join("\n"),
  after: [
    "# Kitchen notes",
    "",
    "The remodel is in three parts, and two of them are waiting on the third.",
    "",
    "- oak doors, twelve of them, delivered on the ninth",
    "- a walnut worktop, ordered on the tenth",
    "- the sink stays exactly where it is",
    "- the tiles are somebody else's problem",
    "- the lights arrive with the worktop",
    "",
    "The worktop settles it: everything else can be booked in now.",
    "",
    "_Rewritten while you watched._",
    "",
  ].join("\n"),
}

/**
 * ONE FILE, SEVERAL HUNKS — and the reason this fixture is a LIST where {@link
 * EDITED} is a pair.
 *
 * An `Edit` is reported TWICE by the adapter, and the two reports are not the
 * same shape. The announcement carries the optimistic block built from the
 * tool's own arguments: one `diff`, `old_string` against `new_string`. Then the
 * PostToolUse hook fires with the tool's real answer, and that one is built by
 * walking `structuredPatch` — **one `diff` block per hunk, every one of them
 * carrying the same `path`** (`toolUpdateFromDiffToolResponse`, adapter
 * 0.73.0). So an edit that landed in three places arrives as three blocks under
 * one name, and a panel that treats a path as a block's identity has three rows
 * claiming to be the same row.
 *
 * THREE of them, and the number is load-bearing rather than generous. Two rows
 * sharing a name is a row silently DROPPED — the panel draws the last of them
 * and says nothing about the rest, which is a lie a reader cannot see. Three is
 * where the framework's own list reconciliation runs off the end of the array
 * it is patching and throws, which is the crash this fixture exists for. A
 * fixture with two would have asserted the smaller half of one bug and left the
 * page-breaking half uncovered.
 *
 * The hunks are the three the {@link EDITED} rewrite is made of, each carrying
 * its own WINDOW of the file rather than only the lines that moved — which is
 * what the helper produces. It walks the hunk's lines and sorts them by their
 * marker: a `-` line goes to `oldText`, a `+` line to `newText`, and a CONTEXT
 * line — neither — is pushed to BOTH. So a block's two sides are that hunk
 * whole, the unchanged rows around the change included and identical on each
 * side. The second hunk here is the one that shows it: the tiles line is on
 * both sides, and the lights line is added under it.
 */
const EDITED_HUNKS = [
  {
    before: [
      "- oak doors, twelve of them, ordered on the second",
      "- a worktop nobody has chosen yet",
    ].join("\n"),
    after: [
      "- oak doors, twelve of them, delivered on the ninth",
      "- a walnut worktop, ordered on the tenth",
    ].join("\n"),
  },
  {
    before: "- the tiles are somebody else's problem",
    after: [
      "- the tiles are somebody else's problem",
      "- the lights arrive with the worktop",
    ].join("\n"),
  },
  {
    before: "Nothing here is decided until the worktop is.",
    after: [
      "The worktop settles it: everything else can be booked in now.",
      "",
      "_Rewritten while you watched._",
    ].join("\n"),
  },
]

/**
 * The same gesture aimed at an OUTLINE — an agent's own `Edit` on a `.olai`,
 * which is the one thing olai's own tools cannot do and the one file a text
 * diff may never be drawn of.
 *
 * The records are the chat fixture's own, so what the panel reports is a change
 * to a node a scenario can name.
 */
const EDITED_OUTLINE = {
  before: [
    `{"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}`,
    `{"id":"order","parent":"kitchen","ord":"a1","title":"order the new cabinets"}`,
    "",
  ].join("\n"),
  after: [
    `{"id":"kitchen","ord":"a0","title":"kitchen remodel #home"}`,
    `{"id":"order","parent":"kitchen","ord":"a1","title":"order the new cabinets","desc":"oak, twelve of them"}`,
    "",
  ].join("\n"),
}

/** …and the yard's, whose `gate` gains a WIKILINK in its title: `cabinets`
 *  is a note in `notes/`, so the change row drawing it has to look the name up
 *  rather than guess `/cabinets.md`. */
const EDITED_YARD = {
  before: [
    `{"id":"yard","ord":"a0","title":"the yard"}`,
    `{"id":"fence","parent":"yard","ord":"a0","title":"stain the fence"}`,
    `{"id":"gate","parent":"yard","ord":"a1","title":"oil the gate hinge"}`,
    "",
  ].join("\n"),
  after: [
    `{"id":"yard","ord":"a0","title":"the yard"}`,
    `{"id":"fence","parent":"yard","ord":"a0","title":"stain the fence"}`,
    `{"id":"gate","parent":"yard","ord":"a1","title":"oil the gate hinge, as in [[cabinets]]"}`,
    "",
  ].join("\n"),
}

/**
 * A token with no whitespace at all — the case `overflow-wrap: anywhere`
 * exists for, and the one `whitespace-pre-wrap` alone cannot break. 700
 * characters is past every dock and sheet this suite draws, so a regression
 * to `whitespace-pre` is a horizontal scrollbar rather than a lucky fit.
 */
const unbroken = (seed: string): string => {
  const unit = `${seed}X`
  return unit.repeat(Math.ceil(700 / unit.length)).slice(0, 700)
}

const LONG_ADDED = unbroken("added")
const LONG_REMOVED = unbroken("removed")
const LONG_CONTEXT = unbroken("context")

/**
 * A long-line edit that pins all three row kinds the gutter must survive:
 * a wrapping context line that did not change, a wrapping removal, and a
 * wrapping addition. Short neighbours keep the trim honest.
 */
const LONG_EDITED = {
  before: [
    "# Kitchen notes",
    "",
    LONG_CONTEXT,
    LONG_REMOVED,
    "the sink stays exactly where it is",
    "the tiles are somebody else's problem",
    "the lights arrive with the worktop",
    "Nothing here is decided until the worktop is.",
    "book the electrician",
    "book the tiler",
    "",
  ].join("\n"),
  after: [
    "# Kitchen notes",
    "",
    LONG_CONTEXT,
    LONG_ADDED,
    "the sink stays exactly where it is",
    "the tiles are somebody else's problem",
    "the lights arrive with the worktop",
    "Nothing here is decided until the worktop is.",
    "book the electrician",
    "book the tiler",
    "",
  ].join("\n"),
}

/** A rewrite past the panel's comparison budget: two texts with nothing in
 *  common and more lines than the table may have cells, which is the case that
 *  has to SAY it gave up rather than draw the top of the old file as though it
 *  were a hunk. */
const REWRITTEN = {
  before: `${Array.from({ length: 600 }, (_, at) => `was ${at}`).join("\n")}\n`,
  after: `${Array.from({ length: 600 }, (_, at) => `now ${at}`).join("\n")}\n`,
}

const COMMANDS = [
  { name: "review", description: "review the outline" },
  { name: "plan", description: "plan the next step" },
  { name: "compact", description: "compact the conversation" },
]

// ── the internal MCP server, called for real ───────────────────────────

let nextMcpId = 0
/** The `Agent` call the last subagent turn sent somebody out on — what
 *  `subagent again` reopens.
 *
 *  ACROSS TURNS, which is the whole point of it being module state: a resume
 *  is a thing that happens to an agent that reported in an EARLIER turn, and
 *  that is exactly the shape the panel got wrong (the human, 2026-08-28: an
 *  agent worked for twenty minutes with no face anywhere). A verb that spawned
 *  and resumed inside one turn would be a different claim, and the easier
 *  one. */
let lastSpawn: string | null = null

/**
 * WHAT A STANDING RUN MAY SEND, spelled here rather than read from a file. A
 * scenario names a report or a call in the served directory, and the run sends
 * this file's own copy of the one it named ({@link spelledHere}), so nothing a
 * file holds goes out in a request to olai. A name these lists do not hold
 * sends nothing: a report ends the run without one, and a call is written into
 * the refused file under its own words. Either fails the scenario that named
 * it, which adds what it wants here.
 */
const STANDING_REPORTS: ReadonlyArray<Readonly<Record<string, string>>> = [
  { did: "Watered the tomatoes", why: "The rain missed them." },
  { did: "Water the tomatoes tonight", why: "The tomatoes row is still open." },
  { did: "Water the tomatoes tonight", why: "The tomatoes row is still open.", report: "Only the tomatoes need water today." },
  { did: "Skipped the tomatoes", why: "You said the rain watered them." },
]
const STANDING_CALLS: ReadonlyArray<{ readonly tool: string; readonly args?: Readonly<Record<string, unknown>> }> = [
  { tool: "standing_list" },
  { tool: "markdown_edit", args: { file: "pantry.md", old: "rice", new: "basmati rice" } },
  { tool: "outlines_add", args: { parent: "garden", title: "buy compost" } },
]
/** The entry of `spelled` that `named` spells, compared as JSON, or nothing. */
const spelledHere = <T>(spelled: ReadonlyArray<T>, named: unknown): T | undefined => {
  const wanted = JSON.stringify(named)
  return spelled.find((one) => JSON.stringify(one) === wanted)
}

const callMcp = async (
  method: string,
  params: unknown,
): Promise<Record<string, unknown>> => {
  if (mcp === null) throw new Error("no MCP server was configured")
  const response = await fetch(mcp.url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...mcp.headers,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++nextMcpId, method, params }),
  })
  if (response.status === 202) return {}
  const body = (await response.json()) as { result?: Record<string, unknown> }
  return body.result ?? {}
}

// ── attached externals ───────────────────────────────────────────────

/**
 * One STDIO entry off the session's own `mcpServers` — spawned lazily the
 * first time a turn asks its tools for something, the way the wrapped CLI
 * lazily attaches a server nothing ever calls. Spawning per PROMPT would
 * leak one child per turn; spawning at `session/new` would put a process
 * behind every conversation in a suite that almost never asks, so first-ask
 * it is.
 *
 * The conversation with one is the smallest honest piece of MCP: newline-
 * DELIMITED JSON-RPC on the child's pipes (MCP's stdio transport — no
 * Content-Length wrapper), an `initialize`, the `initialized` notification,
 * and then calls answered by `id`. Anything that would need
 * capability-negotiation or `notifications/*` back-talk is out of this file's
 * business: a fixture's job is to be a client of the server's SHAPE, and an
 * `external` verb's caller owns the tool name and the arguments.
 */
let externals = new Map<string, {
  type?: string
  name?: string
  command?: string
  args?: ReadonlyArray<string>
  env?: ReadonlyArray<{ name: string; value: string }>
}>()

interface External {
  readonly ask: (method: string, params?: Record<string, unknown>) => Promise<Record<string, unknown>>
  readonly drop: () => void
}

/** The attach, memoised — `null` is the memoised FAILURE, so one broken
 *  spawn is one roster word (`attachment`) and one sentence per turn that
 *  asks, never a second child. Cleared with the session: a stale spawn
 *  must not ride `openSession`'s externals reset. */
const attached2 = new Map<string, External | null>()

const dropAttached = (): void => {
  for (const held of attached2.values()) held?.drop()
  attached2.clear()
}

const externalOf = async (name: string): Promise<External | null> => {
  const held = attached2.get(name)
  if (held !== undefined) return held
  const entry = externals.get(name)
  if (entry === undefined || entry.command === undefined) {
    attached2.set(name, null)
    return null
  }
  let drop: (() => void) | undefined
  try {
    const child = spawn(
      entry.command,
      [...(entry.args ?? [])],
      {
        stdio: ["pipe", "pipe", "inherit"],
        // The entry's own env MERGED OVER this process's, the same rule the
        // adapter's spawn keeps — a server that wanted a socket path from
        // the client gets it without losing PATH.
        env: {
          ...process.env,
          ...Object.fromEntries((entry.env ?? []).map((pair) => [pair.name, pair.value])),
        } as Record<string, string>,
      },
    )
    const reap = (): void => { child.kill() }
    drop = reap
    if (child.stdin === null || child.stdout === null) throw new Error("no pipes")
    let next = 0
    const pending = new Map<number, (message: Record<string, unknown>) => void>()
    let queue = ""
    child.stdout.on("data", (chunk: Buffer) => {
      queue += chunk.toString("utf8")
      for (;;) {
        const at = queue.indexOf("\n")
        if (at === -1) return
        const line = queue.slice(0, at).trim()
        queue = queue.slice(at + 1)
        if (line === "") continue
        let message: Record<string, unknown>
        try {
          message = JSON.parse(line) as Record<string, unknown>
        } catch {
          continue
        }
        const mid = message["id"]
        if (typeof mid !== "number") continue
        pending.get(mid)?.(message)
      }
    })
    const ask = (method: string, params?: Record<string, unknown>): Promise<Record<string, unknown>> =>
      new Promise((resolve, reject) => {
        const mid = ++next
        const timer = setTimeout(() => {
          pending.delete(mid)
          reject(new Error(`${method} unanswered after 300s`))
        }, 300_000)
        pending.set(mid, (message) => {
          clearTimeout(timer)
          pending.delete(mid)
          if (message["error"] !== undefined) reject(new Error(JSON.stringify(message["error"])))
          else resolve((message["result"] as Record<string, unknown>) ?? {})
        })
        child.stdin?.write(JSON.stringify({ jsonrpc: "2.0", id: mid, method, ...(params === undefined ? {} : { params }) }) + "\n")
      })
    await ask("initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "fake-acp-agent", version: "0.0.0" },
    })
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n")
    const external: External = { ask, drop: reap }
    attached2.set(name, external)
    return external
  } catch (thrown) {
    drop?.()
    attached2.set(name, null)
    attachment.set(name, "failed")
    noise(`external ${name}: attach failed — ${String(thrown)}`)
    return null
  }
}

/** A STAND-ALONE `useTool` ({@link useTool}'s shape) against an ATTACHED
 *  external: the frames are the pair every other tool in this file wears,
 *  because from the client's seat this IS a call the session's agent made —
 *  the server's name prefixes the title so the row reads which of them took
 *  it. The outcome's text is the first TEXT block of the result, or the
 *  result itself — MCP's tool result is `content` blocks with an optional
 *  `structuredContent`, and a fixture reads without guessing. */
const useExternal = async (
  server: string,
  name: string,
  args: Record<string, unknown>,
): Promise<string> => {
  const toolCallId = `call-${++nextMcpId}`
  notify("session/update", {
    sessionId,
    update: {
      sessionUpdate: "tool_call",
      toolCallId,
      ...toolWire.announced(server, name, args),
      status: "in_progress",
      rawInput: args,
    },
  })
  const sayOutcome = (status: "completed" | "failed", output: unknown): void =>
    notify("session/update", {
      sessionId,
      update: { sessionUpdate: "tool_call_update", toolCallId, status, rawOutput: output },
    })
  const server_ = await externalOf(server)
  if (server_ === null) {
    sayOutcome("failed", { error: `no attached MCP server named \`${server}\`` })
    return `no attached MCP server named \`${server}\``
  }
  try {
    const result = await server_.ask("tools/call", { name, arguments: args })
    const blocks = result["content"] as ReadonlyArray<{ type?: string; text?: string }> | undefined
    const said = blocks?.find((block) => block?.type === "text")?.text
      ?? JSON.stringify(result["structuredContent"] ?? result)
    sayOutcome(result["isError"] === true ? "failed" : "completed", toolWire.wrapped(result as unknown as CallToolResult).rawOutput)
    return said
  } catch (thrown) {
    // What the wrapped CLI learns from an erroring server: the NEXT init
    // reports it, the way a real adapter's `mcp_servers` reports a server
    // its connection could not reach (`mcp-roster-visible`). A kolu whose
    // padi is down is exactly that case, and a roster that went on saying
    // `connected` after the wire refused would be a fact nobody gave it.
    attachment.set(server, "failed")
    sayOutcome("failed", { error: String(thrown) })
    return `the call failed: ${String(thrown)}`
  }
}

/** A call that finished, carrying nothing but the fact — the shape the real
 *  adapter has for a completion whose result the announcement already said
 *  everything about. Shared by the turns that announce their own frames rather
 *  than going through {@link useTool}, which has a result to report and sends
 *  its own. */
const completed = (toolCallId: string): void => {
  notify("session/update", {
    sessionId,
    update: { sessionUpdate: "tool_call_update", toolCallId, status: "completed" },
  })
}

/** Announce a tool call, run it, and report how it went — the shape a real
 *  agent's `tool_call` / `tool_call_update` pair has. */
const useTool = async (
  name: string,
  args: Record<string, unknown>,
  late = false,
): Promise<Record<string, unknown>> => {
  const toolCallId = `call-${++nextMcpId}`
  notify("session/update", {
    sessionId,
    update: {
      sessionUpdate: "tool_call",
      toolCallId,
      ...(late ? { title: "pending MCP call", rawInput: args } : toolWire.announced("olai", name, args)),
      locations: [{ path: `${cwd}/house.olai`, line: 12 }],
      status: "in_progress",
    },
  })

  const result = await callMcp("tools/call", { name, arguments: args })
  const failed = result["isError"] === true
  notify("session/update", {
    sessionId,
    update: {
      sessionUpdate: "tool_call_update",
      toolCallId,
      ...(late ? toolWire.announced("olai", name, args) : {}),
      status: failed ? "failed" : "completed",
      ...toolWire.wrapped(result as unknown as CallToolResult),
    },
  })
  return result
}

// ── turns ──────────────────────────────────────────────────────────────

/** How many characters of the answer ride in one notification — the size a
 *  model's own tokens arrive at, and the size the defect was measured at. */
const CHUNK = 5

/** Milliseconds between chunks under `stream slow` — about fifteen milliseconds
 *  a token, which puts a 634-chunk answer at roughly ten seconds. That is a
 *  fast model rather than a slow one, and it is the right end to measure from:
 *  the faster the tokens, the more frames an uncoalesced wire sends. */
const PACE = 15

/** FIVE PARAGRAPHS of ordinary prose, deterministic and 3,180 bytes — the
 *  answer `stream` streams. Written out rather than generated so two runs of
 *  the driver, against two worktrees, measure the same bytes. */
const ANSWER = [
  "The cabinets are the part of this that has to be decided first, " +
  "because everything else in the room is measured off them. A run along " +
  "the north wall gives you the longest uninterrupted counter, and the " +
  "window stays where it is. Anything else you do to the room has to be " +
  "drawn after that line is fixed, which is the whole reason it is fixed " +
  "first and not last. The depth is the only number worth arguing about, " +
  "and the answer is the standard one, because every appliance in the " +
  "catalogue is built to it. Going deeper buys you a shelf you cannot " +
  "reach across and a counter you cannot wipe without leaning.",
  "The alternative is an island, which reads better in a drawing than it " +
  "does in a kitchen this size: two people cannot pass behind a chair, " +
  "and the chairs are the whole point of an island. So the island is out, " +
  "and what it was for — somewhere to sit that is not the table — moves " +
  "to the end of the run, where a shallow overhang and two stools do the " +
  "same job and cost a tenth as much. It also leaves the floor clear, " +
  "which is the thing you notice every day and the thing no drawing ever " +
  "shows. A kitchen you can walk through is worth more than a kitchen you " +
  "can photograph.",
  "That leaves the appliances. The oven wants to be near the sink and not " +
  "near the door; the fridge wants to be near the door and not near the " +
  "oven. Those two wants are the same wall, so one of them loses, and it " +
  "should be the fridge: a fridge is opened for ten seconds and an oven " +
  "is worked at for an hour, and the hour is the one worth arranging the " +
  "room around. The dishwasher is not a choice at all — it goes beside " +
  "the sink, on the side your good hand is on, and there is no second " +
  "opinion about it. The bin goes under the sink, for the same reason and " +
  "with the same lack of argument. Everything else — the kettle, the " +
  "toaster, the thing that makes the bread — lives on the counter and can " +
  "be moved by hand, so none of it is a decision anybody has to make " +
  "today.",
  "The lighting follows the counter rather than the ceiling. One line of " +
  "it under the upper cabinets, one over the sink, and nothing in the " +
  "middle of the room at all — a room lit from its edges reads as bigger " +
  "than the same room lit from its centre, and this room needs all the " +
  "help it can get. The switch for the under-cabinet run goes by the " +
  "door, not by the counter, because the person who wants it on is the " +
  "person walking in, and they are carrying something in both hands. Put " +
  "it at the height everything else in the house is at, and nobody will " +
  "ever have to look for it.",
  "None of this is expensive except the cabinets, which is the usual " +
  "shape of a kitchen: the joinery is the project and everything else is " +
  "shopping. If the budget has to give somewhere, it gives on the " +
  "appliances, which can be replaced one at a time later on, and never on " +
  "the run along the north wall. That run is the room, and everything the " +
  "room is asked to do for the next twenty years is asked of it. Buy the " +
  "doors you want the first time; the handles can wait, and so can the " +
  "tiles. What you cannot do later is move the wall the run is on, or the " +
  "window that decides where the light falls on it, and those two are the " +
  "whole of what a kitchen is.",
].join("\n\n")

const say = (text: string): void => {
  notify("session/update", {
    sessionId,
    update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text } },
  })
}

/** An answer that is NOT prose — the protocol's `image` content block, which
 *  the panel cannot draw. One pixel of base64, because what is under test is
 *  that a block of this kind leaves a mark rather than a blank, and the bytes
 *  are the one part of it nothing reads. */
const showPicture = (): void => {
  notify("session/update", {
    sessionId,
    update: {
      sessionUpdate: "agent_message_chunk",
      content: {
        type: "image",
        mimeType: "image/png",
        data:
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      },
    },
  })
}

const sleep = (millis: number) => new Promise<void>((done) => setTimeout(done, millis))

/** Wait until a scenario says when, taking anything steered in FIRST — before
 *  the release is even looked for, because that is the claim under test: a
 *  message steered into a turn is acted on by the turn that is still running,
 *  not by the one after it. The marker, the limit and the loop are shared with
 *  the other scripted agent ({@link ../support/scripted.ts}); what is on each
 *  tick is this one's. */
const released = async (onTick?: () => void, stopped?: () => boolean): Promise<void> => {
  const let_go = await releasedIn(cwd, async () => {
    await takeSteering()
    onTick?.()
  }, stopped)
  if (!let_go) noise("fake agent: nothing released the held turn; going on anyway")
}

/**
 * Act on what was steered in, INSIDE the turn that is still running.
 *
 * A DELIBERATE SUBSET of what a prompt can ask for: a steered message is
 * followed as an instruction, not run as a whole turn — there is no second
 * `stopReason` to send and nothing here may hold, or a steer could wedge the
 * turn it was steering. `done` is spelled out because it is the one a scenario
 * can see from the outside (the checkbox moves while the agent is still
 * working); everything else is answered in prose, which is enough to prove the
 * words arrived.
 */
const takeSteering = async (): Promise<void> => {
  // `splice(0)` takes the whole list and leaves it empty, so nothing steered
  // WHILE this is awaiting a tool call is lost or double-run — and there is no
  // unreachable `?? ""` standing in for a `shift` the loop guard already made
  // impossible.
  for (const text of steered.splice(0)) {
    const [verb, ...rest] = commandWords(text)
    const argument = rest.join(" ")
    if (verb === "done") {
      await useTool("outlines_done", { id: argument })
      say(` — steered mid-turn: marked \`${argument}\` done.`)
      continue
    }
    say(` — steered mid-turn: ${text}`)
  }
}

/**
 * The message the Claude Code adapter forwards from the CLI it wraps.
 *
 * It is what a real `/model` produces and the config option does NOT: the CLI
 * handles that command itself, so the picker goes on reporting what the session
 * started on. Reproducing that here is the only way an e2e can tell a header
 * that follows the running model from one that follows the picker.
 */
/** Whether the client asked for those messages, per session — see
 *  {@link openSession}. */
let forwardsInit = false

const sdkInit = (model: string): void => {
  if (!forwardsInit) return
  notify("_claude/sdkMessage", {
    sessionId,
    message: {
      type: "system",
      subtype: "init",
      model,
      // The other half of the same message, and the only place on this wire
      // where a client can learn whether the agent actually reached what it
      // was handed (`mcp-roster-visible`): ACP's `session/new` answers with a
      // session id and says nothing per server. Every server the client gave
      // this session is reported, because that is what the CLI reports — its
      // OWN servers would be here too on a real host, and a client that drew
      // rows for those would be drawing a list it cannot keep honest.
      mcp_servers: servers.map((name) => ({
        name,
        status: attachment.get(name) ?? "connected",
      })),
    },
  })
}

/**
 * The model the wrapped CLI is running, and WHEN a change to it is observable.
 *
 * The real adapter emits one `init` per turn, as that turn STARTS — so the turn
 * that runs `/model` still announces the model it began on, and the new one is
 * first heard of when the NEXT turn starts. Captured against 0.66.0 with
 * `emitRawSDKMessages: true`: nothing else in that turn carries it, the only
 * other trace being a `<synthetic>` assistant message saying so in prose.
 *
 * `model <id>` therefore takes effect AFTER this turn's announcement, which is
 * the whole of what makes the panel's one-turn lag a property a scenario can
 * assert instead of a surprise a person reports.
 */
let liveModel = "fake-model-1"

/**
 * How full the context is, and how the real adapter reports it.
 *
 * `usage_update` is ACP's own update kind, sent SEVERAL TIMES A TURN: the agent
 * revises `used` as the turn goes and the last frame of the turn adds the
 * cumulative cost. Both halves may move — captured against 0.66.0, the first
 * turn after a `/model` reports the PREVIOUS model's window mid-stream and the
 * true one on that last frame, because the adapter seeds the window from what
 * it last learned and corrects it authoritatively when the turn ends.
 *
 * Reproduced here rather than simplified, because a panel that held the FIRST
 * report of a turn instead of the newest would look right in every scenario
 * that only ever sent one.
 */
let used = 0
let size = 200_000

/** One report, as the protocol shapes it. `cost` rides the turn's last frame
 *  alone, exactly as the real one's does — and nothing draws it, which is a
 *  claim worth being able to make about a field that is actually there. */
const usageUpdate = (final: boolean): void => {
  notify("session/update", {
    sessionId,
    update: {
      sessionUpdate: "usage_update",
      used,
      size,
      ...(final ? { cost: { amount: 0.1234, currency: "USD" } } : {}),
    },
  })
}

/** A turn that was cancelled while it was waiting on the client ends as a
 *  cancelled turn. Answers whether it did, so the caller stops there. */
const endedCancelled = (id: unknown): boolean => {
  if (!cancelled) return false
  respond(id, { stopReason: "cancelled" })
  return true
}

/** Whether the client said it can draw a form. `{}` is how the protocol spells
 *  "yes" — the presence of the key is the whole of the claim. */
const canElicit = (): boolean => {
  const elicitation = capabilities["elicitation"] as
    | { form?: unknown }
    | null
    | undefined
  return elicitation?.form != null
}

/** Whether the client said it can draw a URL elicitation. The same presence
 *  test as {@link canElicit}, one key over — and the reason a scenario can
 *  assert that OLAI ITSELF asked for this capability rather than trusting the
 *  line in its `initialize`. */
const clientCanElicitUrl = (): boolean => {
  const elicitation = capabilities["elicitation"] as
    | { url?: unknown }
    | null
    | undefined
  return elicitation?.url != null
}

/**
 * Whether the client ASKED for the terminal-output extension — the one
 * capability that changes what a shell call's result IS rather than what the
 * panel does with it. Read in one place because two verbs branch on it, an
 * ordinary command and a BACKGROUND one, and a fake that answered the two
 * differently would be the one place this suite could not notice a leg that
 * stopped asking.
 */
const terminalsAdvertised = (): boolean =>
  (capabilities["_meta"] as { terminal_output?: unknown } | null | undefined)
    ?.terminal_output === true

/**
 * ... and the adapter's own spelling for one shell call, so the two verbs
 * share a vocabulary rather than a copy. The handle is the CALL's id, which is
 * what the real one names (`tools.js`); `fenced` is what it sends INSTEAD to a
 * client that asked for no terminal — the output trimmed at its end with a
 * newline before the closing backticks, byte for byte.
 */
const shellTerminal = (call: string) => ({
  block: { type: "terminal", terminalId: call },
  info: { terminal_info: { terminal_id: call } },
  output: (data: string) => ({ terminal_output: { terminal_id: call, data } }),
  exit: (code: number) => ({ terminal_exit: { terminal_id: call, exit_code: code, signal: null } }),
  fenced: (data: string) => ({
    type: "content",
    content: { type: "text", text: "```console\n" + data.trimEnd() + "\n```" },
  }),
})

const runTurn = async (id: unknown, text: string): Promise<void> => {
  cancelled = false
  noise(`fake agent: ${text}`)

  // What every turn opens with, before it has read a word of the prompt — the
  // adapter's own order, and the reason a `/model` is heard one turn late.
  sdkInit(liveModel)

  const [verb, ...rest] = commandWords(text)
  const argument = rest.join(" ")

  // A STANDING RUN — a message a standing instruction's run delivers, carrying
  // `Standing run: <token>` and the row to read. The agent reads the row, as a
  // real one would, then plays what the scenario put in the served directory:
  // `.olai-standing-answer.json` names the report to give (`{did, why,
  // report?}`), or the word "none" for a turn that ends without one; with no
  // file it reports that it read the row. Each run is one line of
  // `.olai-standing-runs`, so a scenario can count them; a held run
  // waits for the release; `.olai-standing-ask` makes it ask one question
  // first and wait for the answer; and `.olai-standing-extra.json` names calls
  // it also tries, the refused ones written to `.olai-standing-refused.json`.
  // What it sends is its own copy of what was named ({@link STANDING_REPORTS},
  // {@link STANDING_CALLS}).
  const standingRun = /^Standing run: (\S+)$/m.exec(text)
  if (standingRun) {
    const token = standingRun[1]!
    appendFileSync(`${cwd}/.olai-standing-runs`, `${token}\n`)
    const row = /^Read row `([^`]+)`/m.exec(text)?.[1]
    const read = row === undefined ? null : await useTool("outlines_read", { id: row })
    if (existsSync(`${cwd}/${MARKER.holdStanding}`)) {
      rmSync(`${cwd}/${MARKER.holdStanding}`, { force: true })
      await released(() => void 0, () => cancelled)
      if (endedCancelled(id)) return
    }
    if (existsSync(`${cwd}/.olai-standing-ask`) && canElicit()) {
      rmSync(`${cwd}/.olai-standing-ask`, { force: true })
      await request("elicitation/create", {
        mode: "form",
        sessionId,
        toolCallId: `call-${++nextMcpId}`,
        message: "Should the tomatoes count as watered by the rain?",
        requestedSchema: {
          type: "object",
          properties: { question_0: { type: "string", title: "Rain", oneOf: [{ const: "yes", title: "yes" }, { const: "no", title: "no" }] } },
        },
      })
      if (endedCancelled(id)) return
    }
    const extraFile = `${cwd}/.olai-standing-extra.json`
    const refused: string[] = []
    if (existsSync(extraFile)) {
      const extra = JSON.parse(readFileSync(extraFile, "utf8")) as ReadonlyArray<unknown>
      for (const named of extra) {
        const one = spelledHere(STANDING_CALLS, named)
        if (one === undefined) {
          // Never skipped quietly: written down under its own words, so the step
          // that reads the refused calls exactly fails on it.
          refused.push(`no copy in STANDING_CALLS: ${JSON.stringify(named)}`)
          continue
        }
        const result = await useTool(one.tool, { ...one.args })
        if (result["isError"] === true) refused.push(one.tool)
      }
    }
    writeFileSync(`${cwd}/.olai-standing-refused.json`, JSON.stringify({ run: token, refused }))
    const answerFile = `${cwd}/.olai-standing-answer.json`
    const played: unknown = existsSync(answerFile) ? JSON.parse(readFileSync(answerFile, "utf8")) : null
    const answer = played === null
      ? { did: "Read the instruction", why: read?.["isError"] === true ? "Its row could not be read." : "It was due." }
      : spelledHere(STANDING_REPORTS, played)
    if (played === "none") say("Nothing to report.")
    else if (answer === undefined) say("This stand-in has no such report to give; add it to STANDING_REPORTS.")
    else {
      const result = await useTool("standing_report", { run: token, ...answer })
      say(result["isError"] === true ? `Report refused: ${JSON.stringify(result["content"])}` : "Reported.")
    }
    respond(id, { stopReason: "end_turn" })
    return
  }

  // A NOW UPDATE — a message the Now page sends, opening `Run: <token>`. The
  // agent plays back the recorded answer the scenario put at
  // `.olai-now-answer.json` in the vault: a list of widget calls naming items
  // by their label, which it turns into the run's ids the way a reading agent
  // would. With no recording, it lists the first eight items; a recording that
  // is the word "error" fails the turn. A label the
  // message does not carry stays a label, so the plugin's refusal is seen.
  const nowRun = /^Run: (\S+)$/m.exec(text)
  if (nowRun) {
    const token = nowRun[1]!
    const ids = new Map<string, string>()
    for (const line of text.split("\n")) {
      const item = /^- \[[^\]]*\] id=(\S+) \| label: (.*?)(?: \| |$)/.exec(line)
      if (item) ids.set(item[2]!, item[1]!)
    }
    const idOf = (label: unknown): string => typeof label === "string" ? ids.get(label) ?? label : String(label)
    const recorded = `${cwd}/.olai-now-answer.json`
    type Call = { readonly widget: string; readonly args: Record<string, unknown> }
    // EACH UPDATE IT WAS ASKED FOR, one line per run, so a scenario can count
    // the messages Now said (`.olai-now-runs` in the vault), and the newest
    // message whole (`.olai-now-said`), so a scenario can read what it was handed.
    writeFileSync(`${cwd}/.olai-now-said`, text)
    appendFileSync(`${cwd}/.olai-now-runs`, `${token}\n`)
    // A HELD UPDATE stops here, asked and counted, until the scenario says when
    // — or until the question it is in is stopped, which is how a real agent's
    // turn ends: a held turn a Cancel could not reach would be one no person
    // could stop from the chat.
    if (existsSync(`${cwd}/${MARKER.holdNow}`)) {
      rmSync(`${cwd}/${MARKER.holdNow}`, { force: true })
      await released(() => void 0, () => cancelled)
      if (endedCancelled(id)) return
    }
    const played: unknown = existsSync(recorded) ? JSON.parse(readFileSync(recorded, "utf8")) : null
    // A recording that is the word `error` is the stand-in's failing turn.
    if (played === "error") {
      refuse(id, -32603, "this turn cannot be run in the mode this session is in")
      return
    }
    const answer: ReadonlyArray<Call> = Array.isArray(played)
      ? played as ReadonlyArray<Call>
      : [{ widget: "list", args: { title: "Waiting", items: [...ids.keys()].slice(0, 8).map((label) => ({ label })) } }]
    const resolved = (args: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(args).map(([key, value]) => {
      if (key === "label") return ["id", idOf(value)]
      if (key === "labels") return ["ids", (value as ReadonlyArray<unknown>).map(idOf)]
      if (key === "items" || key === "tiles") {
        return [key, (value as ReadonlyArray<Record<string, unknown>>).map(resolved)]
      }
      return [key, value]
    }))
    const refusals: string[] = []
    for (const call of answer) {
      const result = await useTool(`now_${call.widget}`, { run: token, ...resolved(call.args) })
      if (result["isError"] === true) refusals.push(JSON.stringify(result["content"]))
    }
    // WHAT THE UPDATE ALSO TRIED, out of `.olai-now-extra.json` in the vault: a
    // scenario about what an update may NOT change names the calls, and the
    // refused ones are written down where a step can read them. This is the
    // stand-in's only way to attempt a change outside its widget vocabulary,
    // and the refusal is the product's rather than the agent's.
    const extraFile = `${cwd}/.olai-now-extra.json`
    const refused: string[] = []
    if (existsSync(extraFile)) {
      const extra = JSON.parse(readFileSync(extraFile, "utf8")) as ReadonlyArray<{ readonly tool: string; readonly args?: Record<string, unknown> }>
      for (const one of extra) {
        const result = await useTool(one.tool, one.args ?? {})
        if (result["isError"] === true) refused.push(one.tool)
      }
    }
    // WRITTEN ON EVERY UPDATE, empty too, and WITH THE RUN IT BELONGS TO: a
    // later update that refused nothing must not leave the last one's names
    // where a scenario reads them.
    writeFileSync(`${cwd}/.olai-now-refused.json`, JSON.stringify({ run: token, refused }))
    say(refusals.length === 0 && refused.length === 0
      ? `Updated with ${answer.length} widgets.`
      : `Updated; refused: ${[...refusals, ...refused].join("; ")}`)
    respond(id, { stopReason: "end_turn" })
    return
  }

  // `olai <tool> [json]` — call any olai tool by its served name, with the
  // arguments given, and report what it answered: a scenario about which tools
  // a conversation may call names the tool rather than a verb per tool.
  const olaiCall = /^olai (\S+)(?: (\{[\s\S]*\}))?$/.exec(text.trim())
  if (olaiCall) {
    const answer = await useTool(olaiCall[1]!, olaiCall[2] === undefined ? {} : JSON.parse(olaiCall[2]) as Record<string, unknown>)
    say("```json\n" + JSON.stringify(answer) + "\n```")
    respond(id, { stopReason: "end_turn" })
    return
  }

  /** THE PROMPT AS ONE LINE OF WORDS, which the whole-phrase verbs below are matched against. */
  const spoken = [verb, ...rest].join(" ")
  const property = /^set property (\S+) (\S+) (\S+)$/.exec(spoken)
  if (property) {
    const answer = await useTool("outlines_prop", { id: property[1], key: property[2], value: property[3] })
    say(JSON.stringify(answer))
    respond(id, { stopReason: "end_turn" })
    return
  }
  // A STANDING INSTRUCTION FROM WHAT THE AGENT IS OFFERED, not from the
  // scenario: the person says what to do and when, and the agent finds the
  // tool whose description is about standing instructions, reads off it which
  // property carries the rule, writes the row with that property, then calls
  // that tool to list the instructions. Nothing here names the property.
  const standingAsked = /^make a standing instruction under (\S+) titled (.+) that runs (.+)$/.exec(spoken)
  if (standingAsked) {
    const offered = (await callMcp("tools/list", {}))["tools"] as ReadonlyArray<{ readonly name?: unknown; readonly description?: unknown }> | undefined
    const teaches = (tool: { readonly description?: unknown }) =>
      typeof tool.description === "string" && /standing instruction/i.test(tool.description)
        ? /`([^`]+)` property says when/.exec(tool.description)?.[1]
        : undefined
    const teacher = (offered ?? []).find((tool) => teaches(tool) !== undefined)
    const key = teacher === undefined ? undefined : teaches(teacher)
    if (teacher === undefined || key === undefined) {
      say("nothing I was offered says how to write a standing instruction")
      respond(id, { stopReason: "end_turn" })
      return
    }
    const added = await useTool("outlines_add", { parent: standingAsked[1], title: standingAsked[2], props: { [key]: standingAsked[3] } })
    const listed = await useTool(String(teacher.name), {})
    say("```json\n" + JSON.stringify({ added: added["structuredContent"] ?? added, listed: listed["structuredContent"] ?? listed }) + "\n```")
    respond(id, { stopReason: "end_turn" })
    return
  }
  // WHICH COPY OF ITS PROGRAM THIS ADAPTER DRIVES — what a fetched-agent
  // scenario asks to tell one stand-in copy from the next. The engine's own fake
  // sets `OLAI_FAKE_COPY` from the program it was handed (codex's reads it off
  // `$CODEX_PATH --version`); with none, the answer says so.
  if (text.includes("which copy")) {
    say(`copy: ${process.env["OLAI_FAKE_COPY"] ?? "none"}`)
    respond(id, { stopReason: "end_turn" })
    return
  }
  // ONE PASSAGE, through the session's door: the read the note chat's contract
  // teaches (the version alone), then the edit conditional on it — the two
  // calls an agent changing a document makes, in that order.
  const passage = /^passage (\S+) from (.+?) to (.+)$/.exec(spoken)
  if (passage) {
    const file = passage[1]!
    const read = await useTool("markdown_read", { file, fields: [] })
    const version = (read["structuredContent"] as { readonly version?: unknown } | undefined)?.version
    const answer = await useTool("markdown_edit", {
      file,
      old: passage[2]!.replace(/\\n/g, "\n"),
      new: passage[3]!.replace(/\\n/g, "\n"),
      ...(typeof version === "string" ? { version } : {}),
    })
    say("```json\n" + JSON.stringify(answer) + "\n```")
    respond(id, { stopReason: "end_turn" })
    return
  }
  // THE YOUTUBE READER, the way a real agent reaches it: it sees only the
  // tools it was offered, and it asks its client before calling one, so the
  // turn lists the tools, asks permission under the tool's own name, and
  // calls only if both say yes. The panel answers olai's own tools by itself.
  const youtube = /^(read|captions for) youtube (\S+)(?: in (\S+))?$/.exec(spoken)
  if (youtube) {
    const name = youtube[1] === "read" ? "youtube_read" : "youtube_captions"
    const args = { target: youtube[2], ...(youtube[3] ? { lang: youtube[3] } : {}) }
    const offered = (await callMcp("tools/list", {}))["tools"] as ReadonlyArray<{ readonly name?: unknown }> | undefined
    if (!(offered ?? []).some((tool) => tool.name === name)) {
      say(`${name} is not offered`)
      respond(id, { stopReason: "end_turn" })
      return
    }
    const toolCallId = `call-${++nextMcpId}`
    const announced = toolWire.announced("olai", name, args)
    notify("session/update", { sessionId, update: { sessionUpdate: "tool_call", toolCallId, ...announced, status: "pending" } })
    const asked = await request("session/request_permission", {
      sessionId,
      toolCall: { toolCallId, title: announced.title ?? name },
      options: [
        { kind: "reject_once", name: "Deny", optionId: "reject" },
        { kind: "allow_once", name: "Allow Once", optionId: "allow" },
      ],
    })
    if (endedCancelled(id)) return
    const outcome = (asked as { outcome?: { outcome?: string; optionId?: string } })?.outcome
    const permitted = outcome?.optionId ?? outcome?.outcome ?? "nothing"
    if (permitted !== "allow") {
      notify("session/update", { sessionId, update: { sessionUpdate: "tool_call_update", toolCallId, status: "failed" } })
      say(`permission: ${permitted}`)
      respond(id, { stopReason: "end_turn" })
      return
    }
    const result = await callMcp("tools/call", { name, arguments: args })
    notify("session/update", {
      sessionId,
      update: {
        sessionUpdate: "tool_call_update",
        toolCallId,
        status: result["isError"] === true ? "failed" : "completed",
        ...toolWire.wrapped(result as unknown as CallToolResult),
      },
    })
    say("permission: allow\n\n```json\n" + JSON.stringify(result) + "\n```")
    respond(id, { stopReason: "end_turn" })
    return
  }
  // ONE TOOL BY ITS NAME, with its arguments as JSON: what any agent does with
  // a tool a row registers, for scenarios that name the exact call. The answer
  // comes back as prose, as a fenced block of the tool's answer.
  const named = /^call tool (\S+) with (\{.*\})$/.exec(spoken)
  if (named) {
    const answer = await useTool(named[1]!, JSON.parse(named[2]!) as Record<string, unknown>)
    say("```json\n" + JSON.stringify(answer) + "\n```")
    respond(id, { stopReason: "end_turn" })
    return
  }
  /**
   * THE SLEEP PASS — olai's own turn over a node agent's memory, recognised by
   * the sentence the row opens with (`olai-plugin-chat`'s `sleep.ts` authors
   * it, so there is no verb a scenario could type).
   *
   * What a tidying agent does is what this does: one write into the subtree,
   * and the turn ends. Two markers change that, and both are cases the PRODUCT
   * decides rather than the scenario: `.agent-sleep-ask` makes it ask a
   * question nobody is there to answer, and `.agent-sleep-stamp` makes it try
   * to write the memo of its own sleep — which the session credential refuses.
   */
  if (commandLine(text).startsWith("[olai] Sleep.")) {
    const named = /the node `([^`]+)` in `([^`]+)`/.exec(text)
    const node = named?.[1]
    if (node === undefined) {
      say("that row names no node agent.")
      respond(id, { stopReason: "end_turn" })
      return
    }
    if (existsSync(`${cwd}/${MARKER.sleepAsk}`)) {
      rmSync(`${cwd}/${MARKER.sleepAsk}`, { force: true })
      if (!canElicit()) {
        say("the client cannot draw a form, so there is nothing to ask")
        respond(id, { stopReason: "end_turn" })
        return
      }
      // ...AND THE MARKER, BEFORE THE ASK: the request goes to a panel whose
      // reader may be looking elsewhere, and this is what a scenario waits for
      // to know there was something to alert about.
      appendFileSync(`${cwd}/${MARKER.sleepAsked}`, "")
      await request("elicitation/create", {
        mode: "form",
        sessionId,
        toolCallId: `call-${++nextMcpId}`,
        message: "Which rows should I archive?",
        requestedSchema: {
          type: "object",
          properties: {
            question_0: {
              type: "string",
              title: "Archive",
              oneOf: [{ const: "all", title: "all" }, { const: "none", title: "none" }],
            },
          },
        },
      })
      if (endedCancelled(id)) return
      say("you answered.")
      respond(id, { stopReason: "end_turn" })
      return
    }
    if (existsSync(`${cwd}/${MARKER.sleepOutside}`) || existsSync(`${cwd}/${MARKER.sleepTrash}`)) {
      // TWO WRITES THE FENCE MUST REFUSE, in one turn: a property on a node
      // outside this subtree, and a trash of it. The marker's own content names
      // that node, because a scenario names nodes and this file knows only the
      // row it was handed.
      const said: Array<string> = []
      const outside = `${cwd}/${MARKER.sleepOutside}`
      if (existsSync(outside)) {
        const target = readFileSync(outside, "utf8").trim()
        rmSync(outside, { force: true })
        said.push(JSON.stringify(await useTool("outlines_prop", { id: target, key: "tidy-probe", value: "1" })))
      }
      const trash = `${cwd}/${MARKER.sleepTrash}`
      if (existsSync(trash)) {
        const target = readFileSync(trash, "utf8").trim()
        rmSync(trash, { force: true })
        said.push(JSON.stringify(await useTool("outlines_trash", { id: target })))
      }
      // SAID OUT LOUD, like the other refusals: an olai tool's result is not
      // drawn into the call's detail, so the sentence has to come back as prose
      // to be read.
      say(said.join("\n"))
      respond(id, { stopReason: "end_turn" })
      return
    }
    if (existsSync(`${cwd}/${MARKER.sleepStamp}`)) {
      rmSync(`${cwd}/${MARKER.sleepStamp}`, { force: true })
      const refused = await useTool("outlines_prop", {
        id: node,
        key: "chat-agent-slept",
        value: SLEEP_STAMP,
      })
      // ...AND THE MARK THAT DECIDES WHETHER IT IS TIDIED AT ALL, which is the
      // other property a session may not write: an agent that opted itself out
      // would be a chat that quietly stopped being tidied, and one that opted
      // itself in would be authorising its own wake-up (`chat/src/server.ts`'s
      // three clauses).
      //
      // TAKING IT OFF, and that is what makes this a WRITE at all: the scenario
      // marks this node before the turn, so writing `on` onto it would be the
      // same value back — a movement of nothing, which never reaches the door
      // and would prove nothing. `""` is the removal, which does.
      const opted = await useTool("outlines_prop", {
        id: node,
        key: "chat-agent-sleep",
        value: "",
      })
      // SAID OUT LOUD, like the `set property` verb above and for the same
      // reason: the refusal's own sentence is the assertion, and an olai tool's
      // result is not drawn into the call's detail (`@kolu/acp-client`'s
      // `agent.ts`'s `detailOf`), so the words have to come back as prose to
      // be read.
      //
      // ONE MESSAGE EACH, and that is the scenario's business rather than
      // tidiness: two long results in one row is one row whose prose a reader —
      // or an assertion — sees the front of, and the sentence about the second
      // key has to be in the text a scenario can read.
      say(JSON.stringify(refused))
      say(JSON.stringify(opted))
      respond(id, { stopReason: "end_turn" })
      return
    }
    // THE TIDY ITSELF, AND IT IS A WRITE INTO THE SUBTREE — a child of the node
    // is retitled, which is what a pass over a memory does. It is deliberately
    // NOT the node's own record: the node's title is what the commit names and
    // what a scenario addresses the row by, and a write there would also make
    // the scenario's "and it is not tidied again" a statement about a record the
    // pass never counts (`@olai/format`'s `changedUnder` excludes it) rather
    // than about the memo.
    const read = await useTool("outlines_subtree", { id: node, depth: 1, withDesc: false })
    const answer = read["structuredContent"] as
      | { readonly children?: ReadonlyArray<{ readonly id?: string; readonly title?: string }> }
      | undefined
    const child = answer?.children?.[0]
    if (child?.id === undefined) {
      say("that node has no children to tidy.")
      respond(id, { stopReason: "end_turn" })
      return
    }
    await useTool("outlines_title", { id: child.id, title: "tidied" })
    // ...AND THEN, IF THE SCENARIO ASKED FOR IT, THE TURN IS HELD OPEN — after
    // the write, so what the quiet window would have recorded is already
    // waiting. This is the only way a scenario can give that window its full run
    // in the middle of a pass.
    if (existsSync(`${cwd}/${MARKER.sleepHold}`)) {
      rmSync(`${cwd}/${MARKER.sleepHold}`, { force: true })
      // ...AND A HELD TURN ENDS WHEN IT IS CANCELLED, like any other: a real
      // agent's loop stops when the cancel arrives, and a fake that held through
      // one would be a turn no person could stop — which is a case of its own
      // (`a sleep a person cancels writes nothing, and is not remembered`).
      await released(() => void 0, () => cancelled)
      if (endedCancelled(id)) return
    }
    respond(id, { stopReason: "end_turn" })
    return
  }

  // FALL OVER SAYING NOTHING, and BEFORE the usage frames below — which is the
  // whole difference from `crash` and the only reason this verb exists. A turn
  // that produced not one frame leaves the client unable to tell a prompt that
  // was read from one that never arrived, which is the case a message may
  // honestly be marked for. `crash` speaks first and must NOT be markable.
  if (verb === "memory") {
    say(memoryReport())
    respond(id, { stopReason: "end_turn" })
    return
  }

  // WHERE THIS SESSION WAS TOLD TO COMPACT, and which overriding variables the
  // spawn kept ({@link compactionReport}) — the `memory` verb's shape, for the
  // settings that ride the open rather than the environment.
  if (verb === "compaction") {
    say(compactionReport(argument))
    respond(id, { stopReason: "end_turn" })
    return
  }

  // EVERY SETTING THE OPEN CARRIED ({@link carriedReport}): the `compaction`
  // verb's source, read whole rather than for two keys. Not `settings`, which
  // is the session-settings verb below.
  if (verb === "carried") {
    say(carriedReport(argument))
    respond(id, { stopReason: "end_turn" })
    return
  }

  if (verb === "native") {
    const air = (capabilities._meta as { jetbrains?: { air?: { version?: number; capabilities?: string[] } } } | undefined)?.jetbrains?.air
    if (air?.version !== 1 || !air.capabilities?.includes("nativeSubagentSessions") || !air.capabilities.includes("asyncTasks")) {
      refuse(id, -32603, "native activity capabilities were not negotiated"); return
    }
    await nativeActivity(argument, sessionId, notify, request, async () => {
      if (argument !== "slow") return released()
      while (!cancelled && !existsSync(`${cwd}/${MARKER.release}`)) { await takeSteering(); await sleep(20) }
      if (!cancelled) rmSync(`${cwd}/${MARKER.release}`, { force: true })
    }, () => cancelled)
    if (endedCancelled(id)) return
    say("Native work handled")
    respond(id, { stopReason: "end_turn" }); return
  }
  if (verb === "settings") {
    if (argument === "update") {
      reasoning = "high"; mode = "plan"; fast = true
      notify("session/update", { sessionId, update: { sessionUpdate: "config_option_update", configOptions: configOptions() } })
    }
    say(`Settings: reasoning=${reasoning}, mode=${mode}, fast=${fast}`)
    respond(id, { stopReason: "end_turn" }); return
  }
  if (verb === "execution-plan") {
    const plan = (entries: unknown[]) => notify("session/update", { sessionId, update: { sessionUpdate: "plan", entries } })
    if (argument === "clear") plan([])
    else {
      plan([{ content: "Inspect the outline", priority: "high", status: "in_progress" },
        { content: "Old next step", priority: "low", status: "pending" }])
      await released()
      plan([{ content: "Inspect the outline", priority: "high", status: "completed" },
        { content: "Verify the changes", priority: "medium", status: "completed" }])
    }
    say("Plan updated"); respond(id, { stopReason: "end_turn" }); return
  }
  if (verb === "terminal") {
    if (capabilities["terminal"] !== true) { refuse(id, -32603, "client did not advertise terminals"); return }
    // A node’s first prompt also carries its context contract after the command.
    const variant = rest[0]
    const limit = variant === "truncate" ? 7 : variant === "zero" ? 0 : 65536
    const script = variant === "truncate" || variant === "zero"
      ? 'process.stdout.write("old output 🌍éEND"); process.exitCode=7'
      : 'process.stdout.write("stdout ready\\n"); process.stderr.write("stderr ready\\n"); setInterval(()=>{},1000)'
    const created = await request("terminal/create", { sessionId, command: "node", args: ["-e", script], outputByteLimit: limit }) as { terminalId: string }
    const params = { sessionId, terminalId: created.terminalId }
    notify("session/update", { sessionId, update: { sessionUpdate: "tool_call", toolCallId: "terminal-test", title: "Run verification", kind: "execute", status: "in_progress", content: [{ type: "terminal", terminalId: created.terminalId }] } })
    if (variant !== "truncate" && variant !== "zero") {
      while (!cancelled && !existsSync(`${cwd}/${MARKER.release}`)) await sleep(20)
      if (!cancelled) { rmSync(`${cwd}/${MARKER.release}`, { force: true }); await request("terminal/kill", params) }
    }
    const exit = await request("terminal/wait_for_exit", params)
    const output = await request("terminal/output", params)
    await request("terminal/release", params)
    notify("session/update", { sessionId, update: { sessionUpdate: "tool_call_update", toolCallId: "terminal-test", status: "completed" } })
    say("Terminal released: " + JSON.stringify({ exit, output }))
    respond(id, { stopReason: cancelled ? "cancelled" : "end_turn" }); return
  }

  /**
   * A SHELL COMMAND, in the frames the pinned Claude Code adapter actually
   * sends — two of which the panel got wrong.
   *
   * THE ANNOUNCEMENT HAS NO ARGUMENTS: the adapter emits it on the SDK's
   * `content_block_start`, when all it knows is that a tool use has begun, so
   * its title is derived from nothing and a shell call is announced as the
   * bare word "Terminal". A panel that took that for the call's name drew a
   * row called *Terminal* for the rest of the conversation.
   *
   * THE RESULT IS A TERMINAL ONLY IF THE CLIENT ASKED. Both arms are written
   * because the second one is the regression: a leg that stopped advertising
   * lands there, and the scenario fails on the backticks a person would have
   * read rather than passing quietly.
   *
   * `bash long` is the same sequence with an argument longer than the fold,
   * which the detail block has to wrap rather than scroll.
   */
  if (verb === "bash") {
    const long = rest[0] === "long"
    const command = long ? "cat notes.txt" : "echo hello"
    const output = long ? "line one\n" : "hello\n"
    const toolCallId = `call-${++nextMcpId}`
    const asTerminal = terminalsAdvertised()
    const term = shellTerminal(toolCallId)
    const names = asTerminal ? { content: [term.block] } : {}
    notify("session/update", { sessionId, update: {
      sessionUpdate: "tool_call",
      toolCallId,
      title: "Terminal",
      kind: "execute",
      status: "pending",
      rawInput: {},
      ...names,
      _meta: {
        ...(isCodex ? {} : { claudeCode: { toolName: "Bash" } }),
        ...(asTerminal ? term.info : {}),
      },
    } })
    // The refinement carries no status, like the real one: nothing about the
    // call moved, only what is known about it. The `description` rides along
    // because the row must be named by the COMMAND rather than by the sentence
    // the model wrote about it.
    notify("session/update", { sessionId, update: {
      sessionUpdate: "tool_call_update",
      toolCallId,
      title: command,
      kind: "execute",
      rawInput: { command, description: long ? unbroken("describe") : "Say hello" },
    } })
    // Output arrives on a frame of its own, before any ending — the shape a
    // command that prints while it runs has.
    if (asTerminal) {
      notify("session/update", { sessionId, update: {
        sessionUpdate: "tool_call_update",
        toolCallId,
        _meta: term.output(output),
      } })
    }
    // The ending MOVES the title. Once a frame has named the row a later one
    // may not rename it, and the only way to pin that is to send a title a
    // panel would be wrong to take.
    notify("session/update", { sessionId, update: {
      sessionUpdate: "tool_call_update",
      toolCallId,
      title: "Bash",
      status: "completed",
      ...(asTerminal
        ? { ...names, _meta: term.exit(0) }
        : { content: [term.fenced(output)] }),
    } })
    say("ran it")
    respond(id, { stopReason: "end_turn" }); return
  }
  if (verb === "vanish") process.exit(1)

  // A TURN THAT ANSWERS WITH AN ERROR INSTEAD OF A STOP REASON — and stays
  // alive to take the next one. `session/prompt` is a request like any other,
  // so a JSON-RPC error is an answer it can have: an agent whose mode is in a
  // state it cannot prompt from, a session it has lost track of, a model it
  // could not reach. Nothing died and nothing is unreachable; ONE TURN failed,
  // and the conversation under it is exactly as usable as it was.
  //
  // BEFORE the usage frames, like `vanish` and for its reason: this turn
  // produced not one frame, so what a client may honestly say about the message
  // that started it is the whole of what the error told it.
  if (verb === "error") {
    refuse(id, -32603, "this turn cannot be run in the mode this session is in")
    return
  }

  // The window the agent believes in, moving under the conversation.
  //
  // `window`, NOT `context`: that verb is taken, by the scenarios that prove an
  // armed node reaches the prompt as an id the ops tools accept.
  //
  // `window <n> hold` stops BETWEEN the turn's two frames, which is the only
  // way a scenario can look at the mid-stream state rather than infer it from
  // where the turn ended — and inferring it is not enough here, because a
  // version of this file that moved the window before both frames would end in
  // the same place and pin nothing.
  const moving = verb === "window" ? Number(rest[0]) : null
  const holding = verb === "window" && rest[1] === "hold"

  // What a turn spends, reported the way a real turn reports it: MORE THAN ONE
  // frame, with BOTH numbers moving between them, and the cost riding the last.
  // A panel that held the first report of a turn rather than the newest would
  // pass every scenario that only ever sent one.
  //
  // The window moves BETWEEN the two frames rather than before them, which is
  // where the real adapter moves it: on the first turn after a `/model` it
  // reports the previous model's window mid-stream and corrects it
  // authoritatively when the turn ends. Assigning it before both frames — which
  // is what this did first — sent the new denominator in both, so a panel that
  // kept a turn's FIRST window would have passed. Newest-wins was pinned for
  // `used` and not for `size`, which is half a claim.
  used += 12_000
  usageUpdate(false)
  if (holding) await released()
  if (moving !== null) size = moving
  used += 900
  usageUpdate(true)

  if (verb === "window") {
    say(`the context window is ${size} now.`)
    respond(id, { stopReason: "end_turn" })
    return
  }

  if (verb === "crash") {
    // SPEAKS FIRST, deliberately — see `vanish`. This is a turn the agent
    // demonstrably worked on, so the message that started it must keep its
    // ordinary face however badly the turn ended.
    say("about to fall over")
    await sleep(20)
    process.exit(1)
  }

  // BEFORE the bare `slow` below, which would otherwise swallow it. From here
  // on a steer takes {@link SLOW_STEER_MS} to answer, which is how a scenario
  // gets a cancel onto the wire ahead of a steer that is already in flight.
  if (verb === "slow" && argument === "steering") {
    steerDelayMs = SLOW_STEER_MS
    say("steering will answer slowly from here on.")
    respond(id, { stopReason: "end_turn" })
    return
  }

  if (verb === "slow") {
    say("thinking")
    for (let tick = 0; tick < 200 && !cancelled; tick++) {
      await takeSteering()
      await sleep(50)
    }
    respond(id, { stopReason: cancelled ? "cancelled" : "end_turn" })
    return
  }

  // A turn nothing can be said INTO. The read end of our stdin is closed while
  // the process goes on streaming, so every later frame the client writes gets
  // EPIPE — which is exactly what a cancel aimed at an agent whose pipe has
  // died looks like, and the one shape of failure that used to be swallowed
  // whole (`Effect.ignore` on the notify): the button was pressed, nothing
  // happened, and the turn went on. Alive and deaf rather than dead, because a
  // process that EXITS is noticed by the exit handler and reported on its own.
  if (verb === "deaf") {
    say("thinking, and no longer listening")
    deaf = true
    process.stdin.destroy()
    // ...and NEVER ANSWERS. The turn stays open for the length of the
    // scenario, which is the whole of what is being reproduced: a cancel is
    // written into a pipe nobody is reading, the write reports nothing back
    // (under Bun a pipe never tells its writer the reader has gone — checked,
    // both for a closed stdin and for a process that has exited), and the turn
    // goes on. Everything about that used to look like success from olai's
    // side, which is exactly why the panel has to watch the TURN rather than
    // the write.
    await sleep(30_000)
    return
  }

  // An agent that will not stop yet and SAYS SO — the honest slow case. It
  // ignores the cancel (a real one is inside a tool call it cannot abandon
  // mid-way) and keeps streaming, which is precisely what must NOT be reported
  // as an agent that has stopped listening.
  if (verb === "talkative") {
    for (let said = 1; said <= 12; said++) {
      say(`still working ${said}\n`)
      await sleep(700)
    }
    respond(id, { stopReason: cancelled ? "cancelled" : "end_turn" })
    return
  }

  // An answer with something in it this panel cannot draw. It used to be
  // dropped on the floor — the row was there and it was EMPTY — so the whole
  // claim is that the transcript says a picture arrived.
  if (verb === "picture") {
    say("here it is:")
    showPicture()
    respond(id, { stopReason: "end_turn" })
    return
  }

  // From now on this agent will not take a SECOND prompt while it is working —
  // the third leg of the world, and the one nothing else here is. The two
  // agents olai ships against both hold a mid-turn prompt (one advertises it,
  // one was verified), so "what does a busy send do on an agent that neither
  // queues nor advertises" was reasoned about and never driven: an older
  // adapter, or one that simply answers a concurrent `session/prompt` with an
  // error. It is an ORDINARY TURN FAILURE when it happens, which is the claim —
  // the words stay on the row, marked, with the button that sends them again.
  if (verb === "refuse" && argument === "busy") {
    busyRefused = true
    say("a second message while working will be refused from here on.")
    respond(id, { stopReason: "end_turn" })
    return
  }

  // From now on there is no way to reach the turn in flight. The words a
  // person types during one have nowhere to go, and the panel owes them the
  // row rather than a queue.
  if (verb === "refuse" && argument === "steering") {
    steerRefused = true
    say("steering refused from here on.")
    respond(id, { stopReason: "end_turn" })
    return
  }

  // From now on a steer is TAKEN and never answered. Nothing is refused and
  // nothing is injected: the request sits open, the turn goes on, and the only
  // thing that can end the wait is the client's own deadline — which is the
  // one case where a panel cannot say whether the words arrived.
  if (verb === "swallow" && argument === "steering") {
    steerSwallowed = true
    say("steering will be swallowed from here on.")
    respond(id, { stopReason: "end_turn" })
    return
  }

  // From now on we cannot say what conversations we have. Not the same as
  // having none — and until the picker grew a refused arm, both arrived there
  // as an empty list and were drawn as "no stored conversations".
  if (verb === "lose") {
    listRefused = true
    say("the conversation store is unreadable")
    respond(id, { stopReason: "end_turn" })
    return
  }

  if (verb === "servers") {
    // The list, as one definite line: `servers: [olai kolu odu]` (the wrapper
    // answers the pin for the third name the way it handed the suite answering
    // the first two). A scenario about
    // what a session was GIVEN can then assert the whole answer rather than
    // the absence of a word, which is the only shape of that claim a streaming
    // panel can be asked for without waiting to see whether more arrives.
    say(`servers: [${servers.join(" ")}]`)
    respond(id, { stopReason: "end_turn" })
    return
  }

  if (verb === "attach") {
    // What the WRAPPED CLI would say about one of them from now on — the real
    // adapter's `mcp_servers` status, which is how an agent reports a server it
    // was handed and could not reach (`mcp-roster-visible`). Set here and
    // observable only from the NEXT turn, for the same reason a `/model` is:
    // the `init` for a turn is emitted as that turn STARTS, so this one has
    // already announced the status it began with.
    const [name, status] = argument.split(/\s+/)
    if (name !== undefined && status !== undefined) attachment.set(name, status)
    say(`${name} is ${status} from the next turn`)
    respond(id, { stopReason: "end_turn" })
    return
  }

  /**
   * A REAL ANSWER, streamed the way a language model streams one — a few
   * characters per notification, hundreds of them, into one paragraph.
   *
   * The instrument for `transcript-stream-quadratic`, and the reason it is
   * exact rather than approximate: what that node is about is the RATIO between
   * an answer's own bytes and the bytes its delivery costs, so a driver
   * measuring it has to send a known number of bytes in a known number of
   * chunks. Five paragraphs and five characters a chunk is the shape that was
   * measured on kolu-bot (3,218 bytes as 643 chunks averaging five), reproduced
   * here so the before and the after are numbers of one session.
   *
   * `flood` is next door and is NOT this: it sends forty big chunks so that
   * something overflows a pane. This one sends six hundred small ones so that
   * something is quadratic.
   */
  if (verb === "stream") {
    // `stream slow` PACES them, which is the honest shape and the one a film
    // shows: a model's tokens arrive over seconds, and what a coalescing wire
    // costs in FRAMES is a function of how long the answer took rather than of
    // how many chunks it came in. Bare `stream` sends the same bytes as fast
    // as a pipe will take them, which is the harsher case for bytes and the
    // uninteresting one for frames.
    const pace = argument === "slow" ? PACE : 0
    for (let at = 0; at < ANSWER.length; at += CHUNK) {
      say(ANSWER.slice(at, at + CHUNK))
      if (pace > 0) await sleep(pace)
    }
    respond(id, { stopReason: "end_turn" })
    return
  }

  if (verb === "flood") {
    // Chunk by chunk into ONE entry, which is what an answer is: what has to
    // overflow the pane is a single growing paragraph, because a list that
    // grows by rows and an answer that grows by tokens are the two cases and
    // only the second one is hard.
    for (let line = 0; line < 40; line++) {
      say(`line ${line} — ${"the quick brown fox jumps over the lazy dog. ".repeat(3)}\n\n`)
    }
    respond(id, { stopReason: "end_turn" })
    return
  }

  // A BACKGROUND TASK, ARMED — the one call whose whole point is to outlive
  // the turn it was made in, reported the way the patched adapter reports one
  // (`@kolu/acp-claude`'s `adapter/patches/README.md`): the tool answers the moment the task is
  // running, so the call goes `in_progress` and STAYS there, carrying the
  // harness's own task on its `_meta`. The frames are the shapes a real
  // `Bash(run_in_background)` produced through that adapter on 2026-08-24,
  // down to the sentence the exit code arrives in.
  //
  // THE DEATH IS AFTER THE TURN, and it has to be: a turn ends, another one
  // happens, and the task is still out there — which is the whole of what this
  // feature is about and the thing no row could say before. Released by the
  // same `.agent-release` a held turn waits on, so a scenario says when.
  if (verb === "watch") {
    const toolCallId = `call-${++nextMcpId}`
    const task = "bwa85c0r2"
    const description = "kolu fleet watch"
    const notice = `Command running in background with ID: ${task}.`
    // THE LAUNCH SUCCEEDED, so its terminal corners say that notice and
    // `exit_code: 0` — about the launch, while the task it armed runs on. The
    // adapter builds them with the very reader an ordinary command uses, and
    // the patch olai carries keeps them on the arming frame, so this is what a
    // client is really handed and what the panel must refuse to draw as the
    // task's own ending.
    const asTerminal = terminalsAdvertised()
    const term = shellTerminal(toolCallId)
    notify("session/update", {
      sessionId,
      update: {
        sessionUpdate: "tool_call",
        toolCallId,
        title: "kolu watch --states waiting,awaiting --held-for 60s --nag 10m",
        status: "pending",
        rawInput: { command: "kolu watch --states waiting,awaiting", run_in_background: true },
        ...(asTerminal ? { content: [term.block] } : {}),
        _meta: {
          claudeCode: { toolName: "Bash" },
          ...(asTerminal ? term.info : {}),
        },
      },
    })
    notify("session/update", {
      sessionId,
      update: {
        sessionUpdate: "tool_call_update",
        toolCallId,
        status: "in_progress",
        _meta: {
          claudeCode: {
            toolName: "Bash",
            backgroundTask: { taskId: task, taskType: "local_bash", description },
          },
          ...(asTerminal ? { ...term.info, ...term.output(notice), ...term.exit(0) } : {}),
        },
        rawOutput: notice,
        content: asTerminal ? [term.block] : [term.fenced(notice)],
      },
    })
    say("armed the watch; I will keep working.")
    // The harness's two bookends, in the order they arrive: the guaranteed
    // patch settles the call, and the notification beside it refines the same
    // call with the sentence carrying the exit code.
    void released().then(() => {
      const ended = {
        taskId: task,
        taskType: "local_bash",
        description,
        status: "failed",
      }
      notify("session/update", {
        sessionId,
        update: {
          sessionUpdate: "tool_call_update",
          toolCallId,
          status: "failed",
          _meta: { claudeCode: { toolName: "Bash", taskStatus: "failed", backgroundTask: ended } },
        },
      })
      const summary = `Background command "${description}" failed with exit code 3`
      notify("session/update", {
        sessionId,
        update: {
          sessionUpdate: "tool_call_update",
          toolCallId,
          status: "failed",
          _meta: {
            claudeCode: {
              toolName: "Bash",
              taskStatus: "failed",
              backgroundTask: { ...ended, summary },
            },
          },
          content: [{ type: "content", content: { type: "text", text: summary } }],
        },
      })
    })
    respond(id, { stopReason: "end_turn" })
    return
  }

  // A CALL THE TURN GIVES UP ON. The turn ends normally and this process stays
  // alive, which is the whole difference from `crash`: the panel goes idle with
  // a row on it that the wire still calls `in_progress` and never will again,
  // and then somebody sends something else. A face that asked the CONVERSATION
  // whether anything was running would light that row back up at that moment —
  // which is the one this verb exists to catch.
  if (verb === "abandon") {
    const toolCallId = `call-${++nextMcpId}`
    notify("session/update", {
      sessionId,
      update: {
        sessionUpdate: "tool_call",
        toolCallId,
        title: "a call nobody ever reported on",
        status: "in_progress",
        rawInput: { abandoned: true },
      },
    })
    say("started something and gave up on it.")
    respond(id, { stopReason: "end_turn" })
    return
  }

  // THE SAME REPORT, TWICE, BYTE FOR BYTE. Nothing in ACP forbids a repeat and
  // more than one agent sends them, so a client that made anything of the
  // second one is a client that is wrong about the wire rather than about that
  // agent. The frame sent again is the very object the first one was built
  // from: a copy edited by so much as a word would be testing something else.
  if (verb === "twice") {
    const toolCallId = `call-${++nextMcpId}`
    const announced = {
      sessionUpdate: "tool_call",
      toolCallId,
      title: "a call reported twice",
      status: "in_progress",
      rawInput: { said: "once" },
      locations: [{ path: `${cwd}/notes.md`, line: 3 }],
    }
    const reported = {
      sessionUpdate: "tool_call_update",
      toolCallId,
      status: "completed",
      rawOutput: { said: "twice" },
      content: [
        { type: "content", content: { type: "text", text: "the same words twice" } },
      ],
    }
    notify("session/update", { sessionId, update: announced })
    notify("session/update", { sessionId, update: announced })
    notify("session/update", { sessionId, update: reported })
    notify("session/update", { sessionId, update: reported })
    say("said the same thing twice.")
    respond(id, { stopReason: "end_turn" })
    return
  }

  if (verb === "benchmark-transcript") {
    // 300 distinct transcript rows, including rendered code and opened diffs.
    for (let i = 0; i < 150; i++) {
      say(`Section ${i}\n\n\`\`\`typescript\nconst item${i} = { before: ${i}, after: ${i + 1} };\nconsole.log(item${i});\n\`\`\`\n`)
      const toolCallId = `call-${++nextMcpId}`
      notify("session/update", { sessionId, update: {
        sessionUpdate: "tool_call", toolCallId, title: `Edit benchmark-${i}.md`, status: "completed",
        rawInput: { file_path: `${cwd}/benchmark-${i}.md` },
        _meta: { claudeCode: { toolName: "Edit" } },
        content: [{ type: "diff", path: `${cwd}/benchmark-${i}.md`, oldText: `# Section ${i}\nOld explanation.\nUnchanged ending.\n`, newText: `# Section ${i}\nNew explanation.\nUnchanged ending.\n` }],
      } })
    }
    say("Benchmark transcript ready.")
    respond(id, { stopReason: "end_turn" })
    return
  }

  if (verb === "hold") {
    writeFileSync(`${cwd}/.agent-held-pid`, String(process.pid))
    const toolCallId = `call-${++nextMcpId}`
    notify("session/update", {
      sessionId,
      update: {
        sessionUpdate: "tool_call",
        toolCallId,
        title: "a tool call you can watch",
        status: "in_progress",
        rawInput: { held: argument === "" ? "until released" : argument },
        locations: [{ path: "/served/house.olai", line: 12 }],
      },
    })
    // What a real call does while it runs: says something about itself. Sent
    // BEFORE the release, so a scenario can prove the panel drew it without
    // waiting for the call to finish — which is the whole difference between
    // progress and a result.
    notify("session/update", {
      sessionId,
      update: {
        sessionUpdate: "tool_call_update",
        toolCallId,
        status: "in_progress",
        content: [
          { type: "content", content: { type: "text", text: "halfway through" } },
        ],
      },
    })
    // AFTER the frame, so it is this paragraph that is left open: a tool call
    // closes the one before it, which is what makes the two states — a call
    // running and an answer growing — observable at the same moment.
    // Chunk after chunk for as long as the hold lasts, because ONE chunk only
    // proves a paragraph appeared. What a streaming panel has to do is grow the
    // paragraph that is already on screen, and that is a claim about the second
    // chunk and every one after it.
    say("working on it")
    await releasedIn(cwd, async () => { await takeSteering(); say(".") }, () => cancelled)
    notify("session/update", {
      sessionId,
      update: {
        sessionUpdate: "tool_call_update",
        toolCallId,
        status: "completed",
        rawOutput: { released: true },
      },
    })
    say(" — and done.")
    respond(id, { stopReason: cancelled ? "cancelled" : "end_turn" })
    return
  }

  if (verb === "ask") {
    // Byte for byte the shape `askUserQuestionsToCreateRequest` builds for one
    // single-select question: the question as the message, a titled `oneOf`,
    // and the per-question "Other" box marked with the shared `_meta` key.
    if (!canElicit()) {
      say("the client cannot draw a form, so there is nothing to ask")
      respond(id, { stopReason: "end_turn" })
      return
    }
    // `ask later` HOLDS first, which is the only way a scenario can be
    // somewhere else when the question lands: asking takes the panel open and
    // a press of Send, and the attention alerts are about a question arriving
    // at a person who has since looked away. So the scenario asks, goes
    // elsewhere, and then releases.
    if (argument === "later") await released()
    // `ask two` asks TWO AT ONCE, which is what the protocol allows and what
    // two MCP servers reaching a person in the same turn look like: both
    // requests are on the wire together, so the conversation has two
    // questions still waiting on a human and every count drawn from them —
    // the chat row's, the panel's — has something to be wrong about.
    if (argument === "two") {
      const both = await Promise.all([
        request("elicitation/create", {
          mode: "form",
          sessionId,
          toolCallId: `call-${++nextMcpId}`,
          message: "Which cabinets should I order?",
          requestedSchema: {
            type: "object",
            properties: {
              question_0: {
                type: "string",
                title: "Cabinets",
                oneOf: [
                  { const: "oak", title: "oak", description: "the ones in the drawing" },
                  { const: "birch", title: "birch" },
                ],
              },
            },
          },
        }),
        request("elicitation/create", {
          mode: "form",
          sessionId,
          toolCallId: `call-${++nextMcpId}`,
          message: "How many handles should I order?",
          requestedSchema: {
            type: "object",
            properties: {
              question_0: {
                type: "string",
                title: "Handles",
                oneOf: [
                  { const: "brass", title: "brass" },
                  { const: "steel", title: "steel" },
                ],
              },
            },
          },
        }),
      ])
      if (endedCancelled(id)) return
      say(`you answered: ${JSON.stringify(both)}`)
      respond(id, { stopReason: "end_turn" })
      return
    }
    // `ask previews` is claude-agent-acp 0.117.1's own shape for an option
    // that came with a `preview`: the text under `_meta`'s
    // `_claude/askUserQuestionOption`, beside a plain `const`/`title`, and no
    // `_meta` at all on an option without one. The "Other" box is that
    // version's too, marked the way kolu's adapter build marks it for every
    // client. `oak`'s preview has leading spaces and aligned columns, so a
    // panel that trims or collapses whitespace draws a different picture.
    if (argument === "previews") {
      const answer = await request("elicitation/create", {
        mode: "form",
        sessionId,
        toolCallId: `call-${++nextMcpId}`,
        message: "Which cabinets should I order?",
        requestedSchema: {
          type: "object",
          properties: {
            question_0: {
              type: "string",
              title: "Cabinets",
              oneOf: [
                {
                  const: "oak",
                  title: "oak",
                  description: "the ones in the drawing",
                  _meta: { "_claude/askUserQuestionOption": { preview: OAK_PREVIEW } },
                },
                {
                  const: "birch",
                  title: "birch",
                  _meta: { "_claude/askUserQuestionOption": { preview: BIRCH_PREVIEW } },
                },
                { const: "pine", title: "pine" },
              ],
            },
            question_0_custom: {
              type: "string",
              title: "Other",
              description:
                "Type your own answer, or add a note to the option you chose above (optional).",
              _meta: {
                _askUserQuestionCustomAnswer: {
                  questionId: "question_0",
                  isCustomAnswer: true,
                },
              },
            },
          },
        },
      })
      if (endedCancelled(id)) return
      say(`you answered: ${JSON.stringify(answer)}`)
      respond(id, { stopReason: "end_turn" })
      return
    }
    // `ask longpreview`: the same shape, with one preview far longer than the
    // box that shows it, so a scenario can hold the box to its cap.
    if (argument === "longpreview") {
      const answer = await request("elicitation/create", {
        mode: "form",
        sessionId,
        toolCallId: `call-${++nextMcpId}`,
        message: "Which shelving should I order?",
        requestedSchema: {
          type: "object",
          properties: {
            question_0: {
              type: "string",
              title: "Shelving",
              oneOf: [
                {
                  const: "tall",
                  title: "tall",
                  _meta: { "_claude/askUserQuestionOption": { preview: LONG_PREVIEW } },
                },
                { const: "none", title: "none" },
              ],
            },
          },
        },
      })
      if (endedCancelled(id)) return
      say(`you answered: ${JSON.stringify(answer)}`)
      respond(id, { stopReason: "end_turn" })
      return
    }
    const answer = await request("elicitation/create", {
      mode: "form",
      sessionId,
      toolCallId: `call-${++nextMcpId}`,
      message: "Which cabinets should I order?",
      requestedSchema: {
        type: "object",
        properties: {
          question_0: {
            type: "string",
            title: "Cabinets",
            oneOf: [
              { const: "oak", title: "oak", description: "the ones in the drawing" },
              { const: "birch", title: "birch" },
            ],
          },
          question_0_custom: {
            type: "string",
            title: "Other",
            description: "Type your own answer instead of choosing an option above (optional).",
            _meta: {
              _askUserQuestionCustomAnswer: {
                questionId: "question_0",
                isCustomAnswer: true,
              },
            },
          },
        },
      },
    })
    if (endedCancelled(id)) return
    say(`you answered: ${JSON.stringify(answer)}`)
    respond(id, { stopReason: "end_turn" })
    return
  }

  if (verb === "askstrict") {
    // The shape an MCP server asks in, rather than the one the CLI's own
    // AskUserQuestion produces: a REQUIRED field, and a typed one. Claude's
    // questions are all optional chips, so this is the only way to reach the
    // path where the panel's answer can be refused by the schema it was for.
    if (!canElicit()) {
      say("the client cannot draw a form, so there is nothing to ask")
      respond(id, { stopReason: "end_turn" })
      return
    }
    const answer = await request("elicitation/create", {
      mode: "form",
      sessionId,
      message: "How many cabinets?",
      requestedSchema: {
        type: "object",
        required: ["howMany"],
        properties: {
          howMany: { type: "integer", title: "How many" },
          note: { type: "string", title: "Note" },
        },
      },
    })
    if (endedCancelled(id)) return
    say(`you answered: ${JSON.stringify(answer)}`)
    respond(id, { stopReason: "end_turn" })
    return
  }

  if (verb === "nameless") {
    // A permission request for a tool nothing has named: no `_meta`, no
    // announcement to have learned the name from, and a title that is not an
    // MCP tool id. The client cannot tell what this is, and the whole point of
    // recognising OURS positively is that this asks rather than approves.
    const answer = await request("session/request_permission", {
      sessionId,
      toolCall: { toolCallId: `call-${++nextMcpId}`, title: "do something unnamed" },
      options: [
        { kind: "allow_once", name: "Allow Once", optionId: "allow" },
        { kind: "reject_once", name: "Deny", optionId: "reject" },
      ],
    })
    if (endedCancelled(id)) return
    const outcome = (answer as { outcome?: { outcome?: string; optionId?: string } })
      ?.outcome
    say(`permission: ${outcome?.optionId ?? outcome?.outcome ?? "nothing"}`)
    respond(id, { stopReason: "end_turn" })
    return
  }

  if (verb === "plan" || verb === "permit") {
    // The two permission requests that matter, told apart ONLY by the tool
    // name the announcement carries: a plan exit is a person's to answer, and
    // an ops call is not. `permit` must never draw a form; `plan` must always
    // draw one, and must never come back `auto` unless somebody pressed it.
    const plan = verb === "plan"
    const toolCallId = `call-${++nextMcpId}`
    const toolName = plan ? "ExitPlanMode" : "mcp__olai__outlines_done"
    notify("session/update", {
      sessionId,
      update: {
        sessionUpdate: "tool_call",
        toolCallId,
        title: plan ? "Ready to code?" : toolName,
        status: "pending",
        rawInput: {},
        _meta: { claudeCode: { toolName } },
      },
    })
    const answer = await request("session/request_permission", {
      sessionId,
      toolCall: { toolCallId, title: plan ? "Ready to code?" : toolName },
      options: plan
        // The adapter's own list for a plan exit, with `auto` FIRST and
        // allow-flavoured: that is the option a client answering by machine
        // used to pick, silently. (The real one is filtered against the
        // session's available modes and can lead with `bypassPermissions`;
        // what matters here is that the first entry is an allow.)
        ? [
          { kind: "allow_always", name: 'Yes, and use "auto" mode', optionId: "auto" },
          { kind: "allow_always", name: "Yes, and auto-accept edits", optionId: "acceptEdits" },
          { kind: "allow_once", name: "Yes, and manually approve edits", optionId: "default" },
          { kind: "reject_once", name: "No, keep planning", optionId: "plan" },
        ]
        : [
          { kind: "reject_once", name: "Deny", optionId: "reject" },
          { kind: "allow_once", name: "Allow Once", optionId: "allow" },
        ],
    })
    if (endedCancelled(id)) return
    const outcome = (answer as { outcome?: { outcome?: string; optionId?: string } })
      ?.outcome
    say(`permission: ${outcome?.optionId ?? outcome?.outcome ?? "nothing"}`)
    respond(id, { stopReason: "end_turn" })
    return
  }

  // Handled INSIDE the wrapped CLI, which is why the picker never hears about
  // it — and why this changes nothing that is observable until the next turn
  // announces itself. The prose is all this turn has to say about it, exactly
  // as the real one's `<synthetic>` message is.
  if (verb === "model") {
    liveModel = argument
    say(`switched to ${argument}.`)
    respond(id, { stopReason: "end_turn" })
    return
  }

  // The picker SAYING ITSELF AGAIN, which the real adapter does whenever
  // anything in that set moves — a mode change, an effort change — because a
  // `config_option_update` carries the whole set rather than the entry that
  // changed. Its model row still names what the session started on, so this is
  // the frame that must not overwrite a `/model` the CLI has reported since.
  if (verb === "reconfig") {
    notify("session/update", {
      sessionId,
      update: { sessionUpdate: "config_option_update", configOptions: configOptions() },
    })
    say("the session's options were re-announced.")
    respond(id, { stopReason: "end_turn" })
    return
  }

  // A DIRECT file edit — the thing an olai op is not. What a real adapter
  // sends for an `Edit` is a tool call carrying a `diff` content block: an
  // absolute path, the text that was there, and the text that is there now.
  // Nothing is written to the disk here, deliberately: what is under test is
  // the panel's reading of the protocol, and a scripted agent that also wrote
  // the file would be testing the store on the way past.
  //
  // The diff rides the ANNOUNCEMENT and the completion carries only a status,
  // which is the shape a real one has and the one that catches the merge rule:
  // a row that read a status-only report as "no diffs now" would drop the
  // change at the moment the call finished.
  if (verb === "edit") {
    const toolCallId = `call-${++nextMcpId}`
    const file = argument === "" ? "notes.md" : argument
    // Which TEXTS depends on the file, because what the panel has to do with
    // them depends on the file: an outline may never be drawn as lines, and a
    // rewrite past the comparison budget has to say that it is one.
    //
    // The suffix is SPELLED rather than asked of `@olai/format`'s `fileKind`,
    // which this package imports elsewhere. That is not an oversight: this is a
    // third party, and an agent on the far end of a pipe has no access to
    // olai's constants — deriving the fixture from the implementation under
    // test would make the scenario agree with the client by construction.
    const texts = file === "yard.olai"
      ? EDITED_YARD
      : file.endsWith(".olai")
      ? EDITED_OUTLINE
      : file === "huge.md"
      ? REWRITTEN
      : file === "long.md"
      ? LONG_EDITED
      : EDITED
    notify("session/update", {
      sessionId,
      update: {
        sessionUpdate: "tool_call",
        toolCallId,
        title: `Edit ${file}`,
        status: "in_progress",
        rawInput: { file_path: `${cwd}/${file}` },
        _meta: { claudeCode: { toolName: "Edit" } },
        content: [
          {
            type: "diff",
            path: `${cwd}/${file}`,
            oldText: texts.before,
            newText: texts.after,
          },
        ],
      },
    })
    notify("session/update", {
      sessionId,
      update: { sessionUpdate: "tool_call_update", toolCallId, status: "completed" },
    })
    say(`rewrote \`${file}\`.`)
    respond(id, { stopReason: "end_turn" })
    return
  }

  // THE SAME EDIT, LANDING IN TWO PLACES — and the whole of what makes it a
  // different scenario is the SECOND report.
  //
  // A real `Edit` is reported twice and the two reports are built by two
  // different functions. The announcement is optimistic: one `diff` block, the
  // tool's own `old_string` against its `new_string`. Then the adapter's
  // PostToolUse hook fires with the tool's real answer and walks
  // `structuredPatch`, pushing one block PER HUNK — every one of them carrying
  // the same `path` (`toolUpdateFromDiffToolResponse`, adapter 0.73.0). An edit
  // with `replace_all`, or one that simply touches several parts of a file, is
  // shape, and it is the commonest shape a coding agent produces.
  //
  // So this turn sends exactly those three frames and nothing else. The path
  // repeating is not decoration: it is the fact under test.
  if (verb === "hunks") {
    const toolCallId = `call-${++nextMcpId}`
    const file = argument === "" ? "notes.md" : argument
    const path = `${cwd}/${file}`
    notify("session/update", {
      sessionId,
      update: {
        sessionUpdate: "tool_call",
        toolCallId,
        title: `Edit ${file}`,
        status: "in_progress",
        rawInput: { file_path: path },
        _meta: { claudeCode: { toolName: "Edit" } },
        content: [
          {
            type: "diff",
            path,
            oldText: EDITED_HUNKS[0]?.before,
            newText: EDITED_HUNKS[0]?.after,
          },
        ],
      },
    })
    notify("session/update", {
      sessionId,
      update: {
        sessionUpdate: "tool_call_update",
        toolCallId,
        _meta: { claudeCode: { toolName: "Edit" } },
        content: EDITED_HUNKS.map((hunk) => ({
          type: "diff",
          path,
          oldText: hunk.before,
          newText: hunk.after,
        })),
        locations: EDITED_HUNKS.map(() => ({ path })),
      },
    })
    notify("session/update", {
      sessionId,
      update: { sessionUpdate: "tool_call_update", toolCallId, status: "completed" },
    })
    // COUNTED off the fixture rather than written out, because the number is
    // the thing this verb is about: a sentence saying two while three blocks
    // went out is the scenario contradicting itself in the one place a reader
    // looks to see what happened.
    say(`rewrote \`${file}\` in ${EDITED_HUNKS.length} places.`)
    respond(id, { stopReason: "end_turn" })
    return
  }

  // A TURN WITH OTHER AGENTS IN IT. The adapter forwards a spawned agent's
  // tool calls on the same feed as the main agent's — there is no second
  // stream and no `sessionUpdate` of its own — and stamps each one with the
  // `Agent` call it came out of, in `_meta.claudeCode.parentToolUseId`
  // (`liveBackgroundTasks`, adapter 0.73.0). Everything a panel can know about
  // who did what is that one field, so this turn sends exactly what the real
  // one does and nothing more.
  //
  // TWO agents, INTERLEAVED, because one is the case that proves nothing: a
  // single subagent's calls arrive in a run under the frame that spawned it,
  // and a panel that simply indented every call it did not recognise would
  // pass. Two running at once is what people spawn agents FOR, and it is the
  // shape where a lane has to say whose it is.
  if (verb === "subagent") {
    /** One announcement. The frame is the SAME either way — that is the whole
     *  point of the scenario — so it is written once and the only thing the
     *  two callers differ by is the `_meta` a panel has to read to tell them
     *  apart. Spelled as two frames, the reader would have to diff them to
     *  find that. */
    const announce = (
      toolCallId: string,
      title: string,
      claudeCode: Record<string, unknown>,
      // NAMED rather than two more positional tails: a spawn differs from a
      // call made inside one by its arguments and its status, and a call site
      // reading `announce(id, title, meta, {…}, "pending")` says neither of
      // those out loud.
      differs: {
        readonly rawInput?: Record<string, unknown>
        readonly status?: string
      } = {},
    ): void => {
      notify("session/update", {
        sessionId,
        update: {
          sessionUpdate: "tool_call",
          toolCallId,
          title,
          status: differs.status ?? "in_progress",
          rawInput: differs.rawInput ?? { description: title },
          _meta: { claudeCode },
        },
      })
    }
    /** A SPAWN, as the adapter builds one. The tool name it stamps on every
     *  frame of an `Agent`/`Task` call (`toolUseMeta`, 0.117.1) is the only
     *  thing on the wire that says an agent was sent out BEFORE the agent has
     *  done anything —
     *  the parent stamp below cannot be sent until it has. The arguments are
     *  the `Agent` tool's own (`AgentInput`): a short description, the prompt,
     *  and the optional kind of agent.
     *
     *  THE TITLE IS THE TOOL'S NAME, and that is not cosmetic — it is the one
     *  thing this fixture used to get wrong, and the whole reason a real defect
     *  reached a review. The adapter titles an `Agent` call `Task`; a row's
     *  title is then pinned at the first frame that carries one, so every agent
     *  of a fan-out is a row reading `Task` and the DESCRIPTION is the only
     *  thing that tells one from another. This file used to title a spawn with
     *  its description, which made four surfaces that read the title look
     *  correct in the suite and be wrong against the real adapter — including
     *  the label over a subagent's permission form, which is the one row in the
     *  panel where being wrong about who is speaking changes what somebody
     *  presses.
     *
     *  So the two are DIFFERENT STRINGS here, always, and a scenario that reads
     *  a name back is reading the description or it is reading nothing.
     *
     *  `pending` rather than in_progress, which is what the adapter announces
     *  a tool use with — a spawn wears it until the first heartbeat, which for
     *  a slow one is a long time and exactly the stretch under test. */
    const spawn = (id: string, said: string, kind?: string): void => {
      // REMEMBERED ACROSS TURNS ({@link lastSpawn}), because that is what a
      // later turn's `subagent again` reopens.
      lastSpawn = id
      announce(id, SPAWN_TITLE, { toolName: "Agent" }, {
        rawInput: {
          description: said,
          prompt: `${said}, and report back`,
          ...(kind === undefined ? {} : { subagent_type: kind }),
        },
        status: "pending",
      })
    }
    /** One call made INSIDE a spawned agent — the main agent's own frame, plus
     *  the one field that says whose it is. */
    const inside = (id: string, title: string, parent: string): void =>
      announce(id, title, { toolName: "Grep", parentToolUseId: parent })
    /** A SPAWN'S OWN COMPLETION, carrying the subagent's report the way the
     *  adapter does — content blocks on the call, never prose in the main
     *  agent's voice. It is what the live face RESOLVES INTO, and it is spelled
     *  once because two turns end this way now (an agent that reported, and one
     *  that reported twice): the whole claim of this fixture is the frame
     *  SHAPE, so a correction to it that landed on one turn and not the other
     *  would be a fixture disagreeing with itself about the adapter. */
    const reported = (call: string, said: string): void =>
      notify("session/update", {
        sessionId,
        update: {
          sessionUpdate: "tool_call_update",
          toolCallId: call,
          status: "completed",
          content: [{ type: "content", content: { type: "text", text: said } }],
        },
      })

    // A SUBAGENT THAT STOPS TO ASK, in the two shapes the adapter has for one.
    // Both put a form in front of a person on behalf of an agent nobody sent
    // there directly, and the frames say so in DIFFERENT places — which is why
    // both are driven rather than one standing in for the other.
    //
    // Each is asked in the MIDDLE of that agent's own run, with a call before
    // the form and a call after it, because the form is not only mis-drawn on
    // its own: a row in no lane between two of one agent's calls ENDS the
    // stretch, so the lane re-opens and names itself again underneath the
    // form. That second half is what a reader actually sees, and a turn that
    // asked and stopped could not show it.
    if (argument === "asks" || argument === "elicits") {
      const elicits = argument === "elicits"
      const agent = `agent-${++nextMcpId}`
      const before = `sub-${++nextMcpId}`
      const asking = `call-${++nextMcpId}`
      const after = `sub-${++nextMcpId}`
      spawn(agent, "explore the outline", "Explore")
      inside(before, "grep for cabinets", agent)
      // The tool the question is ABOUT, announced first — which the adapter
      // guarantees for both paths (`ensureToolCallEmitted`) and which the
      // elicitation below depends on entirely: an `elicitation/create` names
      // this call and carries no attribution of its own, so this frame is the
      // only place the client can learn whose question it is.
      announce(asking, elicits ? "AskUserQuestion" : "run a command", {
        toolName: elicits ? "AskUserQuestion" : "Bash",
        parentToolUseId: agent,
      })
      const answer = elicits
        ? await request("elicitation/create", {
          mode: "form",
          sessionId,
          toolCallId: asking,
          message: "Which cabinets should I order?",
          requestedSchema: {
            type: "object",
            properties: {
              question_0: {
                type: "string",
                title: "Cabinets",
                oneOf: [{ const: "oak", title: "oak" }, { const: "birch", title: "birch" }],
              },
            },
          },
        })
        : await request("session/request_permission", {
          sessionId,
          toolCall: {
            toolCallId: asking,
            title: "run a command",
            // WHERE A PERMISSION REQUEST SAYS IT, and the difference from the
            // elicitation above: the adapter stamps the attribution onto the
            // request itself, beside the tool name (0.73.0, `canUseTool`).
            _meta: { claudeCode: { toolName: "Bash", parentToolUseId: agent } },
          },
          options: [
            { kind: "allow_once", name: "Allow Once", optionId: "allow" },
            { kind: "reject_once", name: "Deny", optionId: "reject" },
          ],
        })
      if (endedCancelled(id)) return
      completed(asking)
      // ... and the run CARRIES ON under the form, which is the half the lane
      // rule is about.
      inside(after, "grep for worktops", agent)
      for (const call of [before, after, agent]) completed(call)
      // Reported in each path's OWN words — the same sentences `ask` and
      // `plan` end on — so a scenario reads what came back rather than a shape
      // invented for these two turns.
      const outcome = (answer as { outcome?: { outcome?: string; optionId?: string } })
        ?.outcome
      say(
        elicits
          ? `you answered: ${JSON.stringify(answer)}`
          : `permission: ${outcome?.optionId ?? outcome?.outcome ?? "nothing"}`,
      )
      respond(id, { stopReason: "end_turn" })
      return
    }

    // A SUBAGENT SENT MORE WORK, in a LATER TURN — the shape the panel had no
    // face for at all.
    //
    // A subagent that has reported can be woken with a follow-up instruction
    // over the same transcript, and the harness starts its task again. What
    // reaches a client then is not a new agent: everything that agent does goes
    // on being stamped with the call that SPAWNED it, so olai's patched adapter
    // reopens that very call (`@kolu/acp-claude`'s `adapter/patches/README.md`'s "a task's second life",
    // measured on the real wire by `packages/tests/tasks.ts`). Which is exactly
    // what this sends: a `tool_call_update` putting the old call back to
    // `in_progress`, with nothing else on the frame — no title (the row was
    // named an outing ago and a name may not move), and NO `backgroundTask`,
    // because a resume arms nothing.
    if (argument === "again") {
      const agent = lastSpawn
      if (agent === null) {
        say("nobody has been sent out yet.")
        respond(id, { stopReason: "end_turn" })
        return
      }
      const more = `sub-${++nextMcpId}`
      notify("session/update", {
        sessionId,
        update: {
          sessionUpdate: "tool_call_update",
          toolCallId: agent,
          status: "in_progress",
          _meta: { claudeCode: {} },
        },
      })
      say("sent it more work.")
      await released()
      // ... and its new work files under the SAME row, which is what makes one
      // agent one door however many times it goes out.
      inside(more, "push the branch", agent)
      completed(more)
      reported(agent, "the branch is pushed.")
      say(" the agent reported back again.")
      respond(id, { stopReason: "end_turn" })
      return
    }

    // ... AND THEN FALLING OVER UNDER IT. The face has to come off, and the
    // row's own status cannot be what takes it off: a status is sticky, an
    // agent that dies mid-spawn reports no completion for the call it was in
    // the middle of, and the rows a dead agent left are deliberately still on
    // screen to read. So this one spawns, waits to be looked at, and exits —
    // which is the shape that leaves a `pending` Agent call behind forever.
    if (argument === "crash") {
      spawn(`agent-${++nextMcpId}`, "read every note", "Explore")
      say("sent an agent out.")
      await released()
      process.exit(1)
    }

    // ONE AGENT, SENT OUT AND SLOW. The case the lanes above cannot show: a
    // fan-out is watched during the stretch BEFORE anybody reports, and until
    // the spawn itself was drawn that stretch was a pending dot with an
    // ordinary title on it. So this one spawns and then does nothing at all
    // until the scenario releases it — no beat, no call, no prose — which is
    // the honest worst case, since a real subagent's first act is to read its
    // instructions and that produces no frame.
    if (argument === "slow") {
      const alone = `agent-${++nextMcpId}`
      const read = `sub-${++nextMcpId}`
      spawn(alone, "read every note", "Explore")
      say("sent an agent out.")
      await released()
      inside(read, "read the note", alone)
      completed(read)
      reported(alone, "there are three notes.")
      say(" the agent reported back.")
      respond(id, { stopReason: "end_turn" })
      return
    }

    // AN ASYNC AGENT'S COMPLETION, as the harness actually delivers it: the
    // spawn arms a background task, the turn that sent it ends, and later a
    // user-role `<task-notification>` arrives carrying the whole report —
    // stamped the way the session JSONL stamps it (`origin.kind:
    // "task-notification"`). That turn is not a person speaking. The panel's
    // contract is the report in the spawn's fold and a one-row ending at the
    // bottom, never the XML in the column.
    if (argument === "notify") {
      const agent = `agent-${++nextMcpId}`
      const task = "a4015bf2ba1fa514d"
      const description = "count the ticks"
      spawn(agent, description, "Explore")
      notify("session/update", {
        sessionId,
        update: {
          sessionUpdate: "tool_call_update",
          toolCallId: agent,
          status: "in_progress",
          _meta: {
            claudeCode: {
              toolName: "Agent",
              backgroundTask: { taskId: task, taskType: "local_agent", description },
            },
          },
        },
      })
      say("sent an agent out; I will keep working.")
      void released().then(() => {
        const ended = {
          taskId: task,
          taskType: "local_agent",
          description,
          status: "completed",
        }
        notify("session/update", {
          sessionId,
          update: {
            sessionUpdate: "tool_call_update",
            toolCallId: agent,
            status: "completed",
            _meta: {
              claudeCode: { toolName: "Agent", taskStatus: "completed", backgroundTask: ended },
            },
          },
        })
        const summary = `Agent "${description}" finished`
        notify("session/update", {
          sessionId,
          update: {
            sessionUpdate: "tool_call_update",
            toolCallId: agent,
            status: "completed",
            _meta: {
              claudeCode: {
                toolName: "Agent",
                taskStatus: "completed",
                backgroundTask: { ...ended, summary },
              },
            },
            content: [{ type: "content", content: { type: "text", text: summary } }],
          },
        })
        notify("session/update", {
          sessionId,
          update: {
            sessionUpdate: "user_message_chunk",
            content: {
              type: "text",
              text:
                "<task-notification>\n" +
                `<task-id>${task}</task-id>\n` +
                `<tool-use-id>${agent}</tool-use-id>\n` +
                "<status>completed</status>\n" +
                `<summary>${summary}</summary>\n` +
                "<result>I have thorough coverage now. Here is the factual report.\n\n" +
                "# Findings\n\nThere are three notes.\n</result>\n" +
                "</task-notification>",
            },
            _meta: { claudeCode: { origin: { kind: "task-notification" } } },
          },
        })
      })
      respond(id, { stopReason: "end_turn" })
      return
    }

    // THE SHIPPED PATH: the patched pin swallows the user-role turn and
    // files the `<result>` as `_meta.claudeCode.backgroundTask.report` on
    // a `tool_call_update`. No adapter emits origin on a user chunk
    // (`toAcpNotifications` stamps messageId / parentToolUseId only), so
    // a fixture that only stamped origin was testing the leftover door.
    if (argument === "report") {
      const agent = `agent-${++nextMcpId}`
      const task = "a4015bf2ba1fa514d"
      const description = "count the ticks"
      spawn(agent, description, "Explore")
      notify("session/update", {
        sessionId,
        update: {
          sessionUpdate: "tool_call_update",
          toolCallId: agent,
          status: "in_progress",
          _meta: {
            claudeCode: {
              toolName: "Agent",
              backgroundTask: { taskId: task, taskType: "local_agent", description },
            },
          },
        },
      })
      say("sent an agent out; I will keep working.")
      void released().then(() => {
        const ended = {
          taskId: task,
          taskType: "local_agent",
          description,
          status: "completed",
        }
        notify("session/update", {
          sessionId,
          update: {
            sessionUpdate: "tool_call_update",
            toolCallId: agent,
            status: "completed",
            _meta: {
              claudeCode: { toolName: "Agent", taskStatus: "completed", backgroundTask: ended },
            },
          },
        })
        const summary = `Agent "${description}" finished`
        notify("session/update", {
          sessionId,
          update: {
            sessionUpdate: "tool_call_update",
            toolCallId: agent,
            status: "completed",
            _meta: {
              claudeCode: {
                toolName: "Agent",
                taskStatus: "completed",
                backgroundTask: { ...ended, summary },
              },
            },
            content: [{ type: "content", content: { type: "text", text: summary } }],
          },
        })
        notify("session/update", {
          sessionId,
          update: {
            sessionUpdate: "tool_call_update",
            toolCallId: agent,
            _meta: {
              claudeCode: {
                backgroundTask: {
                  taskId: task,
                  report:
                    "I have thorough coverage now. Here is the factual report.\n\n" +
                    "# Findings\n\nThere are three notes.\n",
                },
              },
            },
          },
        })
      })
      respond(id, { stopReason: "end_turn" })
      return
    }

    // MINTED, not spelled: a call id is unique to the call, and a transcript
    // is keyed by it — so a turn that reused last turn's ids would update last
    // turn's rows in place and draw nothing at all the second time it was
    // asked for. Which is a thing the panel does correctly and a scripted
    // agent can hide.
    const first = `agent-${++nextMcpId}`
    const second = `agent-${++nextMcpId}`
    const cabinets = `sub-${++nextMcpId}`
    const note = `sub-${++nextMcpId}`
    const worktops = `sub-${++nextMcpId}`
    spawn(first, "explore the outline", "Explore")
    inside(cabinets, "grep for cabinets", first)
    spawn(second, "review the notes")
    inside(note, "read the note", second)
    // ... and back to the FIRST agent, under a row belonging to the second.
    // The one place a rail on its own cannot answer "whose is this".
    inside(worktops, "grep for worktops", first)
    // Status ONLY, with no `_meta` at all — the shape the adapter has for a
    // completion, and the one that catches a row which read the silence as
    // "no agent now" and stepped out of its lane the moment it finished.
    for (const call of [cabinets, note, worktops, first, second]) completed(call)
    say("both agents reported back.")
    respond(id, { stopReason: "end_turn" })
    return
  }

  // WHAT THE AGENT RECEIVED, asserted by the agent itself. A node armed on a
  // row reaches a prompt as one line naming its id (`olai-plugin-chat`'s
  // `context.ts`), and the whole claim of that design is that the id is the
  // handle olai's own tools take — so this reads the line, calls `outlines_read`
  // with what it found, and says the TITLE that came back. A scenario that
  // sees the right title has proof the id crossed the wire and resolved: no
  // spelling of the prompt that lost it could produce that sentence.
  if (verb === "context") {
    // The id, and the REST of its line — which carries the one thing on it that
    // is not a fact about where the node is but about what to do with it: a
    // node that was put away says `; trashed`, because nothing refuses a write
    // into the trash and a row that read like live work would be worked on.
    const named = [...text.matchAll(/^Node in context: `([^`]+)`(.*)$/gm)].map(
      (match) => ({ id: match[1] ?? "", said: match[2] ?? "" }),
    )
    if (named.length === 0) {
      say("no node in context.")
      respond(id, { stopReason: "end_turn" })
      return
    }
    for (const { id: node, said } of named) {
      const read = await useTool("outlines_read", { id: node })
      const found = read["structuredContent"] as { title?: string } | undefined
      // A SENTENCE the browser could not have written on its own — the chip on
      // the message carries the title too, so a scenario matching the bare
      // title would pass on a build that never put the node in the prompt at
      // all. (It did, until a sabotage run said so.)
      say(
        `\`${node}\` is the node titled ${found?.title ?? "?"}` +
          `${said.includes("; trashed") ? ", and it was put away" : ""}.\n`,
      )
    }
    respond(id, { stopReason: "end_turn" })
    return
  }

  // An id in PROSE and nothing else — no tool call, no write. What is under
  // test is the panel's reading of a backtick, and the id a scenario wants to
  // see named is not always one a tool would accept (a placement is the case
  // this exists for: `outlines_done` refuses one, and an agent still writes them).
  if (verb === "name") {
    say(`look at \`${argument}\`.`)
    respond(id, { stopReason: "end_turn" })
    return
  }

  // LINKS in prose, which is what an agent asked about a vault writes without
  // being taught to: a relative path to a document (the renderer resolves it
  // against the file the markdown was written in, and an agent's answer was
  // written in no file, so it is resolved from the root) and an address of
  // this app spelled out. Both are ANCHORS in rendered markdown belonging to
  // no component — which is why they are worth a verb: the panel is mounted
  // beside the panes, so nothing above them catches the click, and for a while
  // one of these reloaded the whole app.
  if (verb === "fragments") {
    say("[local](#local)\n\n## Local\n\nA footnote[^one].\n\n[^one]: Local footnote.\n")
    respond(id, { stopReason: "end_turn" })
    return
  }

  if (verb === "links") {
    say(
      "the note is [the cabinets note](notes/cabinets.md) " +
        "and the row is [the order row](/#order).\n",
    )
    respond(id, { stopReason: "end_turn" })
    return
  }

  // …and the same answer written the way an Obsidian user's agent writes it:
  // by NAME, which the page looks up across the directory rather than beside
  // a file the answer was never written in.
  if (verb === "wikilinks") {
    say("the note is [[cabinets|the cabinets by name]] and nothing is [[nowhere]].\n")
    respond(id, { stopReason: "end_turn" })
    return
  }

  if (verb === "done" || verb === "late-done") {
    await useTool("outlines_done", { id: argument }, verb === "late-done")
    say(`marked \`${argument}\` done.`)
    respond(id, { stopReason: "end_turn" })
    return
  }

  if (verb === "oauth") {
    // `oauth <server>` — an MCP server asking to be signed in to, FROM INSIDE a
    // conversation: the URL elicitation an agent sends when a server it was
    // handed wants OAuth, drawn in the conversation as a card because that is
    // where the request came from. The turn stays open until the person
    // finishes at the page (`.agent-at-the-page`) — which is the half a client
    // has to get right, since a card that vanished on the press would leave
    // the turn hanging with nothing on screen.
    if (!clientCanElicitUrl()) {
      say("this client does not draw a URL elicitation")
      respond(id, { stopReason: "end_turn" })
      return
    }
    await authenticateMcpServer(argument === "" ? "example" : argument)
    // NO BACKTICKS: the answer is drawn as MARKDOWN (`olai-plugin-chat`'s agent
    // rows), so a pair of them becomes a code span and the markers never reach
    // the page — a scenario asserting the sentence would be asserting
    // punctuation the renderer ate.
    say(`signed in to ${argument === "" ? "example" : argument}.`)
    respond(id, { stopReason: "end_turn" })
    return
  }

  if (verb === "external") {
    // `external <server> <tool> <json-args>` — the whole of what a scenario
    // can ask of somebody else's program the client handed in. The args are
    // the caller's JSON verbatim: this file holds no opinion about one
    // server over another, which is the same discipline `mcp` keeps for
    // olai's own.
    const [server, tool, ...json] = rest
    let args: Record<string, unknown> = {}
    try {
      args = JSON.parse(json.join(" ") || "{}") as Record<string, unknown>
    } catch (thrown) {
      say(`could not parse the arguments as JSON: ${String(thrown)}`)
      respond(id, { stopReason: "end_turn" })
      return
    }
    if (server === undefined || tool === undefined) {
      say(`usage: external <server> <tool> <json-args>`)
      respond(id, { stopReason: "end_turn" })
      return
    }
    say(await useExternal(server, tool, args))
    respond(id, { stopReason: "end_turn" })
    return
  }

  if (verb === "add") {
    const outlines = await callMcp("tools/call", { name: "outlines_index", arguments: {} })
    const listed = (outlines["structuredContent"] as
      | { outlines?: ReadonlyArray<{ file: string }> }
      | undefined)?.outlines ?? []
    // `_olai/Trash.olai` sorts first, and capturing into the trash is not
    // a capture — the tree would never show the row (#226).
    const file = listed.find((one) => one.file !== "_olai/Trash.olai")?.file
    await useTool("outlines_add", { file, title: argument })
    say(`added \`${argument}\`.`)
    respond(id, { stopReason: "end_turn" })
    return
  }

  if (verb === "search") {
    const found = await useTool("search_nodes", { text: argument })
    say(`searched: ${JSON.stringify(found["structuredContent"])}`)
    respond(id, { stopReason: "end_turn" })
    return
  }

  // An attachment reaches an agent as a PATH in the prompt, and the whole
  // claim of that design is that the agent can then READ it. Ordinary replies
  // report its stored size. Integrity probes explicitly read and hash the file:
  // size alone cannot detect corrupted bytes or reordered upload chunks.
  //
  // The label is `olai-plugin-chat`'s (`promptWith`), and it says FILE because the
  // line carries text and PDFs as well as pictures.
  const attached = [...text.matchAll(/^Attached file: (.+)$/gm)].map((match) => match[1] ?? "")
  if (attached.length > 0) {
    for (const file of attached) {
      const bytes = existsSync(file) ? statSync(file).size : -1
      say(`read ${bytes} bytes from ${basename(file)}\n`)
      if (text.includes("verify attachment bytes") && bytes >= 0) {
        const digest = createHash("sha256").update(readFileSync(file)).digest("hex")
        say(`sha256 of ${basename(file)}: ${digest}\n`)
      }
    }
    respond(id, { stopReason: "end_turn" })
    return
  }

  say(`you said: ${text}`)
  respond(id, { stopReason: "end_turn" })
}

// ── the protocol ───────────────────────────────────────────────────────

const openSession = (params: Record<string, unknown>, method: "session/new" | "session/load"): void => {
  // Our e2e scenarios mint this cwd and hand it to the double — controlled
  // input, not protocol. The counted trim lives in acp/diffs.ts.
  if (typeof params["cwd"] === "string") cwd = params["cwd"].replace(/\/+$/, "")
  // WHETHER THE CLI'S OWN MESSAGES ARE FORWARDED, off the `_meta` of the call
  // that made this session — `session/new` and `session/load` alike, which is
  // where the real adapter reads it (`loadSession` hands its own `_meta` to
  // `createSession`, defaulting the flag to false). Honoured rather than assumed
  // because assuming it hid a real gap: a client that asked only at
  // `session/new` heard nothing about the running model for the whole life of
  // every RESTORED conversation, and every scenario here still passed.
  forwardsInit = Array.isArray(
    ((params["_meta"] as { claudeCode?: { emitRawSDKMessages?: unknown } } | undefined)
      ?.claudeCode?.emitRawSDKMessages),
  )
  // ... AND WHAT IT SAID ABOUT COMPACTION, off the same `_meta`: the settings
  // the real adapter hands the CLI as the session's own (`compaction` verb).
  opened = {
    method,
    settings: (params["_meta"] as { claudeCode?: { options?: { settings?: unknown } } } | undefined)
      ?.claudeCode?.options?.settings,
  }
  const given = (params["mcpServers"] ?? []) as ReadonlyArray<{
    type?: string
    name?: string
    url?: string
    headers?: ReadonlyArray<{ name: string; value: string }>
    command?: string
    args?: ReadonlyArray<string>
    env?: ReadonlyArray<{ name: string; value: string }>
  }>
  servers = given.map((server) => server.name ?? "?")
  const http = given.find((server) => server.type === "http")
  mcp = http?.url === undefined ? null : {
    url: http.url,
    headers: Object.fromEntries(
      (http.headers ?? []).map((header) => [header.name, header.value]),
    ),
  }
  // The STDIO entries, kept whole against the day a turn asks for one —
  // spawning one is lazy ({@link externalOf}), so this is a listing and not
  // a process tree per conversation. A new session replaces the last: reap
  // any child the previous listing spawned, or a stale attach rides this reset.
  dropAttached()
  externals = new Map(
    given
      .filter((server) => server.type === undefined && typeof server.command === "string")
      .map((server) => [server.name ?? "?", server]),
  )
}

/**
 * Replay a stored conversation, the way a real `session/load` does: every
 * message as an ordinary `session/update`, and only then the answer.
 *
 * IT OPENS WITH WHAT THE PERSON SAID, and the tool call in the middle of it is
 * ALREADY COLLAPSED — one `tool_call_update` carrying the whole finished call,
 * with no announcement in front of it, because there is nothing left to
 * announce: the call ran in a turn that ended before this process was started.
 * That is what a history is, and it is the shape a client meets nowhere else —
 * every live turn announces before it reports.
 */
const replay = async (): Promise<void> => {
  notify("session/update", {
    sessionId,
    update: {
      sessionUpdate: "user_message_chunk",
      content: { type: "text", text: "what did " },
    },
  })
  notify("session/update", {
    sessionId,
    update: {
      sessionUpdate: "user_message_chunk",
      content: { type: "text", text: "we decide?" },
    },
  })
  notify("session/update", {
    sessionId,
    update: {
      sessionUpdate: "tool_call_update",
      toolCallId: "replayed-1",
      title: "read the notes",
      status: "completed",
      rawInput: { file_path: `${cwd}/notes.md` },
      rawOutput: { read: true },
    },
  })
  notify("session/update", {
    sessionId,
    update: {
      sessionUpdate: "agent_message_chunk",
      content: { type: "text", text: "we decided to order the cabinets." },
    },
  })
  // `an older conversation` is the one a scenario picks, so it has to overflow
  // the pane — otherwise "scrolled to the newest line" is true of a short
  // transcript by construction and says nothing. The two lines above stay so
  // every other stored-session claim still has the words it already asserts.
  if (sessionId === "fake-stored-old") {
    // A CONVERSATION OF N ANSWERS, when a scenario asked (`MARKER.answers`).
    // Answers said one after another would grow ONE row, so a finished call
    // stands between each two: about two rows an answer, and the call's
    // output stays short so the rows are the answers' prose.
    if (existsSync(`${cwd}/${MARKER.answers}`)) {
      const count = Number(readFileSync(`${cwd}/${MARKER.answers}`, "utf8").trim() || "0")
      rmSync(`${cwd}/${MARKER.answers}`, { force: true })
      for (let answer = 0; answer < count; answer++) {
        say(
          `## Answer ${answer}\n\nThe **quick** brown fox jumps over the _lazy_ dog, see [the finishes](finishes.md) and \`code ${answer}\`.\n\n` +
            `- a first point about item ${answer}\n- a second point, with a [link](https://example.invalid/${answer})\n- a third point\n\n` +
            `\`\`\`ts\nconst answer${answer} = ${answer} * 2\n\`\`\`\n\nA closing paragraph of plain words, so answer ${answer} is as long as an answer is.\n`,
        )
        notify("session/update", {
          sessionId,
          update: {
            sessionUpdate: "tool_call_update",
            toolCallId: `answer-${answer}`,
            title: `looked again ${answer}`,
            status: "completed",
            rawInput: { file_path: `${cwd}/notes.md` },
            rawOutput: { read: true },
          },
        })
      }
    }
    // A CONVERSATION LONG ENOUGH THAT ONE FRAME CANNOT CARRY IT, when a
    // scenario asked. Its own prose below grows ONE row (chunks accumulate), so
    // "long" here has to mean distinct rows: a hundred finished calls, each a
    // row of its own, which is what crosses the window a subscribe ships.
    //
    // EACH ROW CARRIES A FEW KB OF OUTPUT, and that is the half that lets a
    // throttled scenario tell the two deliveries apart. The arithmetic: a row's
    // payload is ~2 KB, so the newest sixty are ~120 KB and the whole hundred
    // ~200 KB. At the scenario's 16 KiB/s, the window takes ~7.5 s and the whole
    // set ~12.5 s, either side of Effect RPC's 10 s fatal silence — the whole
    // conversation starves the pinger, the window does not. The payload lives in
    // `rawOutput`, which the panel stores as the row's fold — drawn only when a
    // call is opened, so the transcript does not pay for it in layout.
    if (existsSync(`${cwd}/${MARKER.longHistory}`)) {
      rmSync(`${cwd}/${MARKER.longHistory}`, { force: true })
      for (let call = 0; call < 100; call++) {
        notify("session/update", {
          sessionId,
          update: {
            sessionUpdate: "tool_call_update",
            toolCallId: `long-${call}`,
            title: `step ${call}`,
            status: "completed",
            rawInput: { file_path: `${cwd}/notes.md` },
            rawOutput: { read: true, text: "the quick brown fox jumps over the lazy dog. ".repeat(45) },
          },
        })
      }
    }
    // SPREAD OVER FRAMES when a scenario asked, so the panel meets the history
    // the way a long one arrives: a line at a time, while it is still opening.
    // Written all at once, the whole replay lands in a frame or two and a pane
    // that followed every line of it would look exactly like one that did not.
    const slow = existsSync(`${cwd}/${MARKER.slowReplay}`)
    if (slow) rmSync(`${cwd}/${MARKER.slowReplay}`, { force: true })
    for (let line = 0; line < 40; line++) {
      say(`line ${line} — ${"the quick brown fox jumps over the lazy dog. ".repeat(3)}\n\n`)
      if (slow) await new Promise((done) => setTimeout(done, 25))
    }
    // AFTER the open-jump has landed, and only when a scenario asked: a
    // restored transcript's markdown (and any later row) grows the pane
    // once the reader is already looking at it. Armed by `.agent-want-late`,
    // released by the same `.agent-release` a held turn uses, so the late
    // line is a step rather than a race against the first assertion.
    if (existsSync(`${cwd}/.agent-want-late`)) {
      rmSync(`${cwd}/.agent-want-late`, { force: true })
      void released().then(() => {
        say(`late line — ${"the quick brown fox jumps over the lazy dog. ".repeat(3)}\n\n`)
      })
    }
  }
}

/** The steering extension's method name, as the real adapter spells it. */
const STEER_METHOD = "_session/steering"

/** The words out of a `prompt` array, which the two lanes that take one — a
 *  turn and a steer — must read IDENTICALLY. Written twice, it was the cast
 *  that would have drifted: a lane taught to filter on `type === "text"` or to
 *  read an image block while the other was not would pass every scenario while
 *  quietly dropping content on one side. */
const promptTextOf = (params: Record<string, unknown>): string =>
  ((params["prompt"] ?? []) as ReadonlyArray<{ text?: string }>)
    .map((block) => block.text ?? "")
    .join("")

/**
 * A message put INTO the turn that is running, answered from the read loop.
 *
 * Four outcomes, and the client has to tell them apart — the fourth being the
 * absence of the other three (`swallow steering`), which is what an agent that
 * stopped listening while still alive looks like on this wire:
 *
 *   - a turn is running → the message joins it (`injected`) and the turn acts
 *     on it before it ends ({@link takeSteering});
 *   - nothing is running → `promptRequired`, which hands the message BACK
 *     rather than starting a turn nobody asked for. The client only steers
 *     while it believes a turn is running, so this is the race — and a client
 *     that took it as delivered would lose the message;
 *   - `refuse steering` was asked for → a JSON-RPC error, which is an agent
 *     that cannot be reached mid-turn at all;
 *   - `swallow steering` was asked for → NOTHING, ever. The request stays open
 *     and the client's deadline is the only thing that ends it, which is the
 *     one case where "did the message land" has no answer on this end.
 */
const steerTurn = (id: unknown, params: Record<string, unknown>): void => {
  // WHETHER A TURN IS RUNNING IS READ WHEN THE ANSWER IS SENT, not when the
  // request arrives, and with `slow steering` armed those are different
  // moments. That is the whole of what the delay buys: a cancel can overtake a
  // steer on the wire, and the answer that comes back — "nothing to steer" —
  // is then about a turn a PERSON stopped rather than one that finished.
  const answer = (): void => {
    // NEVER ANSWERED, and the request is left open rather than errored: the
    // client's own deadline is the only thing that can end this, which is the
    // whole point of the verb.
    if (steerSwallowed) return
    if (steerRefused) {
      refuse(id, -32000, "this turn cannot be steered")
      return
    }
    if (!running) {
      respond(id, { outcome: "promptRequired", reason: "noRunningTurn" })
      return
    }
    steered.push(promptTextOf(params))
    respond(id, { outcome: "injected" })
  }
  if (steerDelayMs === 0) {
    answer()
    return
  }
  setTimeout(answer, steerDelayMs)
}

/**
 * A SIGN-IN THE AGENT RUNS ITSELF — Codex's device code, as `codex-acp` drives
 * it (`dist/index.js`: `authenticateWithChatGptDeviceCode`).
 *
 * Three moves and one race, all of them the real adapter's: press the vendor
 * for a code, put the URL and the code in front of the person as a URL
 * ELICITATION (request-scoped, because it happens before any session exists),
 * and then wait for whichever comes first — the person finishing at the page,
 * or backing out. Finishing sends `elicitation/complete` and answers the
 * authenticate request; backing out is the elicitation's own answer, and it
 * cancels the login at this end exactly as Codex does (`accountLoginCancel`).
 *
 * A PERSON AT A PAGE IS A MARKER HERE ({@link MARKER.atThePage}), because this
 * suite cannot visit one: a step writes it, the elicitation consumes it.
 */
const authenticateDeviceCode = async (id: unknown): Promise<void> => {
  const elicitationId = `device-${++nextLink}`
  const code = "WXYZ-12345"
  const answered = request("elicitation/create", {
    mode: "url",
    requestId: id,
    url: "https://chatgpt.com/device",
    elicitationId,
    message: `Sign in to ChatGPT and enter this code: ${code}`,
  })
  // ONE DECISION, two racers, and the loser stands down: `settled` is what
  // tells the poller to stop looking for a page nobody is at any more.
  let settled = false
  const done = await Promise.race([
    waitAtThePage(() => !settled).then((at) =>
      at ? { kind: "at-the-page" as const } : { kind: "gave-up" as const }
    ),
    answered.then((response) => {
      settled = true
      return { kind: "answered" as const, response }
    }),
  ])
  settled = true
  if (done.kind === "answered") {
    const accepted = typeof done.response === "object" && done.response !== null &&
      "action" in done.response && done.response.action === "accept"
    if (!accepted) {
      // BACKED OUT: the login is cancelled at this end and the request that
      // asked for it fails, which is what the panel draws as an attempt that
      // did not go through.
      refuse(id, -32602, "the sign-in was cancelled")
      return
    }
  }
  if (done.kind === "gave-up") {
    refuse(id, -32603, "the device-code sign-in was never completed")
    return
  }
  // THE CREDENTIAL, then the client's own word that the page is done with.
  appendFileSync(`${cwd}/${MARKER.signedIn}`, "")
  // ... AND WHO THIS PROCESS NOW IS, written down before the answer that
  // reports success — the order a real login keeps, since a client that
  // reopened the conversation on the answer would otherwise race the write.
  // The panel's chip is what a scenario watches change.
  writeFileSync(`${cwd}/${MARKER.identity}`, JSON.stringify({
    kind: "account",
    label: "ChatGPT Plus",
    account: { email: "signed-in@example.com", plan: "plus" },
  }))
  publishIdentity()
  notify("elicitation/complete", { elicitationId })
  respond(id, {})
}

/** The elicitations this process has sent, for ids that are unique per run —
 *  a completion names one, and a client that matched a stale id would be told
 *  about somebody else's page. */
let nextLink = 0

/** ... AND ONE FROM INSIDE A CONVERSATION, which is where an MCP server's
 *  OAuth lands (`codex-acp`'s `authenticateMcpServer`): session-scoped, tied to
 *  the turn that was running when the server asked. The panel's job is the same
 *  card in a different place, which is the whole reason a scenario drives this
 *  one too. */
const authenticateMcpServer = async (server: string): Promise<void> => {
  const elicitationId = `mcp-oauth-${++nextLink}`
  // THE SAME RACE, one racer lighter: a session-scoped elicitation is answered
  // by the client when a person dismisses the card, and that answer is the only
  // other way this ends. The poller still stands down on it, for the reason
  // {@link waitAtThePage} gives.
  let settled = false
  const answered = request("elicitation/create", {
    mode: "url",
    sessionId,
    message: `Authenticate with MCP server ${server}`,
    url: `https://${server}.example/oauth?state=fake`,
    elicitationId,
  }).then(() => { settled = true })
  const at = await Promise.race([
    waitAtThePage(() => !settled),
    answered.then(() => false),
  ])
  settled = true
  if (!at) return
  notify("elicitation/complete", { elicitationId })
}

const handle = async (message: Record<string, unknown>): Promise<void> => {
  const id = message["id"]
  const method = message["method"]
  const params = (message["params"] ?? {}) as Record<string, unknown>

  switch (method) {
    case "initialize":
      capabilities = (params["clientCapabilities"] ?? {}) as Record<string, unknown>
      respond(id, {
        protocolVersion: 1,
        agentCapabilities: {
          // Node sessions are resumable even when this scenario did not ask
          // for the two canned rows in `session/list`: the lanes fixture has a
          // durable `agent-session` pointer of its own, and phase 6 reopens it
          // in a per-node process instead of inheriting the boot process.
          loadSession: true,
          mcpCapabilities: { http: true },
          // The LIST is always answerable: an empty one is the ordinary truth
          // of a fresh directory, not a capability missing. Which canned rows
          // it returns stays the stored knob's — see the header and
          // {@link minted}.
          sessionCapabilities: { list: {} },
          // IT HOLDS A PROMPT SENT WHILE IT IS BUSY — said where the real
          // adapter says it, inside the capabilities, in its own `_meta`
          // corner. Nothing about this file's behaviour depends on saying it
          // (the read loop has queued prompts behind the running turn all
          // along); what depends on it is the panel's PROMISE, which is made
          // only for an agent that said this.
          // IT PUSHES ITS IDENTITY — the extension's empty marker, present
          // exactly where the real adapters put it. `.agent-says-nothing`
          // takes it away along with the rest, and the push is silenced with
          // it (`publishIdentity`).
          _meta: {
            ...(silent() ? {} : { authStatus: {} }),
            ...(silent() || isCodex ? {} : { claudeCode: { promptQueueing: true } }),
          },
        },
        agentInfo: { name: "fake-acp-agent", version: "0.1.0" },
        // ... AND HOW TO SIGN IN, when this agent has a way — the protocol's
        // own array, beside the capabilities. Read by the client only when it
        // advertised `auth.terminal` / `_meta["terminal-auth"]`, which is why
        // the methods a scenario sees are also evidence about what the client
        // said ({@link authMethodsOffered}).
        authMethods: authMethodsOffered(),
        // ... and IT TAKES AN INTERRUPTION, in the top-level `_meta` beside
        // the capabilities, which is where the steering extension's own
        // contract puts it and where the real adapter puts it.
        //
        // IT USED TO SAY NEITHER, deliberately, back when every mid-turn
        // message was a steer: reading an advertisement then would have been
        // predicting what the request was about to prove. It is read now
        // because it decides whether a person is OFFERED an interruption at
        // all, and a control has to be drawn before anybody can press it. The
        // request is still the proof — `refuse steering` is the scenario that
        // says so, on an agent that advertises this and then says no.
        //
        // `.agent-says-nothing` takes both away, which is the OTHER agent's
        // case reachable on this one: a panel that has been told nothing makes
        // no promise and offers no interruption, and every send still goes.
        ...(silent() ? {} : { _meta: { steering: { supported: true } } }),
      })
      publishIdentity()
      return

    case "session/list":
      // Same as openSession: this cwd is ours, not an agent's.
      if (typeof params["cwd"] === "string") cwd = params["cwd"].replace(/\/+$/, "")
      // COUNTED, one line per time asked — refused or not, the asking is the
      // pin: a scenario notes the file, settles another turn of a
      // conversation the last answer already names, and the count must not
      // have moved. ARMED by the file's own existence and otherwise silent:
      // the commit pill counts the whole repository (`commit-whole-repo`), so
      // a counter that rode into every served directory unasked would add one
      // to every count the suite asserts. Existence IS the arming — one
      // empty write, the same idiom as the refuse/forget releases, no second
      // file — and the dot prefix keeps the store's walk out of it.
      if (existsSync(join(cwd, ".agent-list-asks"))) {
        appendFileSync(join(cwd, ".agent-list-asks"), "1\n")
      }
      // An agent that CANNOT say what it has stored — asked, and refusing.
      // Distinct from an agent with nothing stored, which answers an empty
      // list, and the whole point of the scenario that arms it: the two used
      // to reach the picker as the same thing.
      if (listRefused) {
        refuse(id, -32000, "the conversation store is unreadable")
        return
      }
      // ...AND ONE THAT CANNOT SAY IT WITHOUT AN ACCOUNT, which is what the
      // Codex CLI and Antigravity CLI do signed out: they shake hands, they
      // advertise a session list, and they refuse to read it for want of a
      // signature. The codex flavour only, because only the engines whose
      // stored conversations live behind the account behave so — and it is the
      // whole reason a fetched copy may not be held to this answer
      // (`olai-plugin-chat`'s `agents/answers.ts`: the verdict is the
      // handshake's, and signing in happens in a conversation).
      if (isCodex && needsSignature()) {
        refuse(id, -32000, "Authentication required")
        return
      }
      respond(id, { sessions: listedSessions() })
      return

    case "session/new":
      publishIdentity()
      if (holdingOpen()) await released()
      if (needsSignature()) {
        refuse(id, -32000, "Authentication required")
        return
      }
      if (refusesToOpen("new")) {
        refuse(id, -32603, "this agent will not start a conversation in this directory")
        return
      }
      openSession(params, "session/new")
      sessionId = keptConversation() ?? newSessionId()
      // A fresh conversation is on whatever the picker says it is picking, and
      // what it is picking is the pin.
      reasoning = "medium"; mode = "code"; fast = false
      currentModel = pinnedModel()
      liveModel = currentModel
      // ... and has spent nothing in a window of its own.
      used = 0
      size = 200_000
      respond(id, { sessionId, configOptions: configOptions() })
      // NO `init` here, and that is the adapter's own shape: it forwards one
      // per PROMPT, so between opening a session and sending the first one the
      // picker is the only thing that has said which model this is. A client
      // that needed the CLI to speak before it could name a model would draw a
      // nameless header for exactly that long.
      notify("session/update", {
        sessionId,
        update: { sessionUpdate: "available_commands_update", availableCommands: COMMANDS },
      })
      return

    case "session/load":
      publishIdentity()
      // NOTED BEFORE ANY REFUSAL, because the question this records is "did
      // the server ask", which a refusal does not un-ask. Armed by the file's
      // existence: a scenario that asserts a conversation was NOT reopened
      // reads an empty file, and every other scenario pays nothing.
      {
        const asked = typeof params["cwd"] === "string"
          ? params["cwd"].replace(/\/+$/, "")
          : cwd
        if (existsSync(join(asked, MARKER.loads))) {
          appendFileSync(join(asked, MARKER.loads), `${String(params["sessionId"])}\n`)
        }
      }
      if (needsSignature()) {
        refuse(id, -32000, "Authentication required")
        return
      }
      // BEFORE ANY OF IT — no `openSession`, no replay, no move of `sessionId`.
      // An agent that refuses a load has not opened anything, so a client left
      // pointing at the conversation it asked for is a client the agent never
      // agreed with.
      if (refusesToOpen("load")) {
        refuse(id, -32603, `no such conversation: ${String(params["sessionId"])}`)
        return
      }
      // ONE NAMED CONVERSATION THE STORE CANNOT OPEN, while the index still
      // has it ({@link missingHere}). `-32002`, like the store miss below, and
      // before the hold: there is nothing to dawdle over.
      if (missingHere(String(params["sessionId"]))) {
        refuse(id, -32002, `no such conversation: ${String(params["sessionId"])}`)
        return
      }
      // ...and BEFORE any of it too, for the same reason: a load that is still
      // on the wire has opened nothing, and what a scenario looks at in that
      // window is a client that is between conversations.
      if (holdsLoad()) {
        await released()
        // ...AND ASKED AGAIN AFTER IT. A load held on the wire is one a
        // scenario can tell the agent to refuse while it waits (a restart's own
        // open, refused once released), and an agent that decided before the
        // hold would answer a question it was no longer being asked.
        if (refusesToOpen("load")) {
          refuse(id, -32603, `no such conversation: ${String(params["sessionId"])}`)
          return
        }
      }
      {
        const directory = typeof params["cwd"] === "string" ? params["cwd"] : cwd
        const disk = sessionStore(directory)
        if (disk.enabled && disk.read(String(params["sessionId"])) === null) {
          // THE PROTOCOL'S OWN CODE FOR IT, because this is the one refusal in
          // this file that is a REAL not-found: the store was consulted and the
          // conversation is not in it, which is what a vault carried to another
          // machine meets. `.agent-refuse-load` above stays `-32603` on purpose
          // — that flag is an agent that WILL NOT resume, not an agent that
          // cannot find it, and the two draw different faces (`-32002` is
          // `olai-plugin-chat`'s `missingOf`).
          refuse(id, -32002, `no such conversation: ${String(params["sessionId"])}`)
          return
        }
      }
      openSession(params, "session/load")
      sessionId = String(params["sessionId"] ?? sessionId)
      if (sessionStore(cwd).enabled) {
        for (const update of sessionStore(cwd).read(sessionId)?.updates ?? []) {
          sendNotification("session/update", { sessionId, update })
        }
      } else if (isCodex && sessionId === "fake-stored-old") {
        await nativeActivity("agents", sessionId, notify, request, released)
        await nativeActivity("watch stopped", sessionId, notify, request, released)
      } else await replay()
      // THE PIN, ASSERTED OVER THE CONVERSATION'S OWN MODEL — which is the bug
      // `chat-model-reverts-on-restart` is about, and what the real adapter
      // does on every resume when `settings.json` names a model. Whatever this
      // conversation was switched to is gone unless somebody says otherwise.
      reasoning = "medium"; mode = "code"; fast = false
      currentModel = pinnedModel()
      liveModel = currentModel
      // A different conversation is a different context. The client empties
      // what it was showing when the session goes, so nothing is drawn about
      // this one until its first turn reports.
      used = 0
      size = 200_000
      respond(id, { configOptions: configOptions() })
      notify("session/update", {
        sessionId,
        update: { sessionUpdate: "available_commands_update", availableCommands: COMMANDS },
      })
      notify("session/update", {
        sessionId,
        update: {
          sessionUpdate: "session_info_update",
          title: sessionStore(cwd).read(sessionId)?.title ?? STORED_TITLES[sessionId] ?? "a loaded conversation",
        },
      })
      return

    case "session/set_mode":
      respond(id, {})
      return

    // A client SETTING what the picker picks — the one verb the panel has for
    // saying which model a conversation should be on, and the way it puts a
    // restored one back on the model it was switched to. The answer carries the
    // whole set with its new current value, as the protocol says it must; the
    // CLI moves with it, so the next turn's `init` announces the new model and
    // a client that never sent this hears the pin instead.
    case "session/set_config_option": {
      if (existsSync(`${cwd}/${MARKER.refuseModel}`)) {
        refuse(id, -32602, "model changes are unavailable")
        return
      }
      const value = params["value"]
      const config = configOptions().find(option => option.id === params["configId"])
      if (config && config.id !== "model") {
        if (config.id === "fast" && params["type"] === "boolean" && typeof value === "boolean") fast = value
        else if (config.id === "reasoning" && config.options?.some(row => row.value === value)) reasoning = String(value)
        else if (config.id === "mode" && config.options?.some(row => row.value === value)) mode = String(value)
        else { refuse(id, -32602, "invalid setting"); return }
        respond(id, { configOptions: configOptions() })
        return
      }
      if (params["configId"] !== "model" || typeof value !== "string") {
        refuse(id, -32602, `no such config option: ${String(params["configId"])}`)
        return
      }
      if (!OFFERED.has(value)) {
        refuse(id, -32602, `Invalid value for config option model: ${value}`)
        return
      }
      // What the pinned Claude CLI says when `set_model` names a model the
      // account is not entitled to (`fable_unavailable`), captured at 0.81.2
      // and not re-measured at 0.117.1: the SDK's `errorToResult` makes the
      // thrown `Error` a `-32603` and keeps the sentence in `data.details`.
      if (value === refusedForAccount()) {
        const name = MODEL_ROWS.find(row => row.value === value)?.name ?? value
        refuse(id, -32603, "Internal error", {
          details: `${name} isn't available for your account yet. Run /model to pick another model.`,
        })
        return
      }
      currentModel = value
      liveModel = value
      respond(id, { configOptions: configOptions() })
      return
    }

    case "session/prompt": {
      // ANSWERED `cancelled` WHILE IT WAITED ({@link settledEarly}): dropped,
      // and its words never run.
      if (settledEarly.delete(id)) return
      publishIdentity()
      const text = promptTextOf(params)
      // THE THIRD PLACE A SIGNATURE IS ASKED FOR, and the one a person meets
      // mid-conversation: the session opened (this agent was signed in, or
      // nobody had said otherwise yet) and the TURN is what it will not run.
      if (needsSignature()) {
        refuse(id, -32000, "Authentication required")
        return
      }
      // A TYPED `/clear` IS REFUSED, in the pinned adapter's own words
      // (0.117.1, `adapter-command.js`): the session stays and nothing runs.
      if (!isCodex && text.trim() === "/clear") {
        waiting.delete(id)
        refuse(id, -32600, "/clear would start a new conversation that this session can't follow. Start a new session to clear the context.")
        return
      }
      sessionStore(cwd).prompt(sessionId, text)
      // It is not waiting any more: this is the turn now.
      waiting.delete(id)
      // ... and the conversation it landed in EXISTS from here on: a transcript
      // is a file a turn wrote, so `session/list` names it from this prompt's
      // moment — see {@link minted}. The pair a prompt carries is one user
      // row and this file's answer to it, whichever way the turn then goes.
      {
        const had = minted.get(sessionId)
        minted.set(sessionId, {
          title: had?.title ?? text,
          updatedAt: new Date().toISOString(),
          messageCount: (had?.messageCount ?? 0) + 2,
        })
      }
      // The flag the steer handler reads, and it must come off however the
      // turn ends — a crash of a turn that left it set would make every later
      // steer claim to have been injected into nothing.
      running = true
      try {
        await runTurn(id, text)
      } finally {
        running = false
        // Anything steered into a turn that never paused to look goes with
        // that turn. The instant verbs here are over before a steer can land,
        // and carrying one into the NEXT turn would be this file keeping the
        // very queue its client just stopped keeping.
        steered.length = 0
      }
      return
    }

    case "authenticate": {
      const methodId = typeof params["methodId"] === "string" ? params["methodId"] : ""
      if (isCodex && methodId === "chat-gpt-device-code") {
        await authenticateDeviceCode(id)
        return
      }
      // THE METHODS OLAI RUNS never come here: a `terminal` method is a process
      // the CLIENT starts (`olai-plugin-chat`'s `runTerminal`), which is the
      // whole point of that kind, and the pinned Claude adapter's own
      // `authenticate` handles gateway methods only. Refused in the protocol's
      // own words, so a client that asked anyway is told.
      refuse(id, -32601, `no such method: authenticate ${methodId}`)
      return
    }

    case "session/cancel":
      cancelled = true
      withdrawRequests()
      return

    default:
      if (id !== undefined && id !== null) {
        refuse(id, -32601, `no such method: ${String(method)}`)
      }
  }
}

// ── stdin, line by line ────────────────────────────────────────────────

/** One turn at a time, in the order they arrived — but the READ loop keeps
 *  going, which is what lets a cancel arrive during a prompt. */
let queue: Promise<void> = Promise.resolve()

export function scripted(options: {
  readonly tool: ScriptedTool
  readonly flavour: "claude" | "codex"
}): void {
  // The two arguments ARE the engine: this process speaks that vocabulary and
  // runs that flavour from here on, and nothing later may flip it.
  toolWire = options.tool
  isCodex = options.flavour === "codex"
  readMessages(
  process.stdin,
  (message) => {
    // A cancel must be seen NOW, not behind the turn it is cancelling.
    if (message["method"] === "session/cancel") {
      cancelled = true
      withdrawRequests()
      // ... and it settles every turn still WAITING, right here, the way the
      // pinned adapter does ({@link settledEarly}): answered `cancelled`, and
      // dropped when its place in the queue comes.
      for (const id of waiting) {
        settledEarly.add(id)
        respond(id, { stopReason: "cancelled" })
      }
      waiting.clear()
      return
    }
    // ... and so must a steer, for the same reason and more so: the whole
    // point of it is to reach the turn that is running, and a steer that
    // waited in the queue behind that turn would BE the queue this file's
    // client just stopped keeping. Answered here, off the read loop, while
    // `handle` is still sitting inside `runTurn`.
    if (message["method"] === STEER_METHOD) {
      steerTurn(message["id"], (message["params"] ?? {}) as Record<string, unknown>)
      return
    }
    // An answer to something WE asked. It cannot go through the queue: the turn
    // that asked is sitting in it, waiting for exactly this.
    if (message["method"] === undefined) {
      const answered = take(message["id"])
      if (answered === null) {
        noise(`fake agent: an answer to nothing: ${String(message["id"])}`)
        return
      }
      answered(message["error"] ?? message["result"])
      return
    }
    // A PROMPT joins the queue before it joins the chain, so a cancel arriving
    // while it waits can answer it ({@link waiting}). Recorded here rather than
    // in `handle` for the reason the cancel is read here: by the time `handle`
    // runs, this prompt is the turn rather than one behind it.
    if (message["method"] === "session/prompt") {
      // ... unless this agent will not take one at all while it is working
      // ({@link busyRefused}). Answered HERE and never enqueued, which is the
      // whole shape of an agent with no queue: the refusal comes back at once
      // rather than when the running turn ends, and nothing about the turn in
      // flight changes.
      if ((busyRefused || isCodex) && running) {
        // Output belongs to the still-running earlier turn. Put it before the
        // refusal deterministically: a conversation-wide output counter must
        // not make the queued prompt appear delivered because its sibling spoke.
        say("still working on the earlier turn")
        refuse(message["id"], -32603, "this agent cannot take a message while it is working")
        return
      }
      waiting.add(message["id"])
    }
    queue = queue.then(() => handle(message)).catch((cause: unknown) => {
      noise(`fake agent: ${String(cause)}`)
    })
  }, (line) => noise(`fake agent: not JSON: ${line}`))
  // Our client hung up, so there is nobody left to answer — except when WE shut
  // the pipe deliberately (`deaf`), where staying alive and streaming is the
  // whole point of the scenario.
  process.stdin.on("end", () => {
    if (!deaf) process.exit(0)
  })
}
