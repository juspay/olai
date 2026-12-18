/**
 * THE CLAUDE CODE ENGINE'S SERVER HALF.
 *
 * TWO HALVES, like codex's row. The ADAPTER (claude-agent-acp) is shipped:
 * every documented launch path sets `KOLU_ACP_AGENT` to the Nix-built wrapper,
 * which carries no Claude Code of its own. The `claude` it drives is
 * agent-distro's, which the `agent-distro` plugin downloads the first time a
 * conversation with it starts ({@link Registering.harness}), or the one
 * {@link CLAUDE_ENV} names; set empty, it switches this engine off. Nothing on
 * any `PATH` is looked at. That program reaches the adapter as
 * `CLAUDE_CODE_EXECUTABLE`, the adapter's own variable for it
 * ({@link ./cli.ts}). Enablement belongs to the engine's node in the vault
 * configuration file.
 *
 * ## What this replaced
 *
 * A row of a hardcoded `KINDS` table in `olai-plugin-chat/src/agents/roster.ts`,
 * beside two others, under an `AGENTS` record in `@olai/surface` that made every
 * agent id a closed union. Adding an engine was a core PR in two general
 * packages; bumping THIS adapter's pin was an edit in a file the other two
 * shared. Both are gone: this engine is one directory, one row in `olai.yml`,
 * and one the file’s row selection word.
 *
 * ## What is on THIS side of the wall, and what is not
 *
 * Here: how to find this adapter on a host, the `claude` it runs, where a
 * person gets it, and the mark it wears ({@link ./browser.tsx}, on the other
 * door). How to read its wire, what its model picker calls things and which
 * variables it reads as "remote" are `@kolu/acp-claude`'s — the same leg kolu
 * runs, against the same pinned adapter. Not here, and never: a session, a
 * prompt, a transcript. An engine plugin hands over data and pure functions;
 * `olai-plugin-chat` does the talking.
 *
 * ## The executable paths belong to this engine
 *
 * `KOLU_ACP_AGENT` names this row's adapter. The packaged wrapper supplies a
 * default path, and an explicit path overrides it. An empty path leaves this
 * engine unavailable; it does not disable chat or other engine rows. The
 * `claude` the adapter starts is a second path, and this file answers it in the
 * spawn's own variable. File enablement decides which rows run, independently
 * of executable discovery.
 */

import { type Adapter, adapterFrom, AGENT_ENV, type NotHere } from "@kolu/acp/engine"
import { Agents, definePlugin, MODEL_LIMIT, type Registering } from "@olai/plugin-api/services"
import { Effect } from "effect"

import { CLAUDE, COMPACTION_OVERRIDES, compactingAt, NAME, REMOTE_SIGNALS } from "@kolu/acp-claude"

import { CLAUDE_CLI_ENV } from "./cli.ts"
import { ADAPTER_GONE, INSTALL, OFF } from "./install.ts"
import { name } from "./index.ts"

/** WHICH `claude` THE ADAPTER DRIVES: unset is agent-distro's, fetched on
 *  first use; a path is that copy; empty — or nothing but whitespace — is
 *  this engine switched off (issue #748's rule). */
export const CLAUDE_ENV = "OLAI_CLAUDE"

/** agent-distro's name for this harness. */
const HARNESS = "claude"

/** A window no model has. Claude Code caps a window it is told at the model's
 *  own (measured on 2.1.347: told 1,000,033,000 it reports 1,000,000 for a 1M
 *  model and 200,000 for a 200k one), so this asks for the model's whole
 *  window without olai holding a copy of any model's size. */
const WHOLE_WINDOW = 1_000_000_000

/** The corner of a session open `@kolu/acp-claude`'s `compactingAt` writes:
 *  the window Claude Code is told. */
interface Told {
  readonly options: { readonly settings: { readonly autoCompactWindow: number } }
}

/**
 * THE ADAPTER'S OWN-MEMORY SWITCH, set unconditionally on its spawn — the
 * variable that tells Claude Code its automatic memory is OFF.
 *
 * The name is exported so this file's tests and its `at` share one spelling,
 * the way `@kolu/acp-claude`'s `REMOTE_SIGNALS` is shared. The e2e fake arms the operator's
 * contrary value (`"0"`) by its literal name, because what it proves is that
 * the `at` merge wins over olai's own environment — a spelling imported from
 * here would tie the two together, and they rev on different clocks.
 */
export const DISABLE_AUTO_MEMORY_ENV = "CLAUDE_CODE_DISABLE_AUTO_MEMORY"

/** The plugin's word, re-exported for the reason every tenant's server door
 *  re-exports it: one entry per plugin, and one spelling of the key — and
 *  because `@olai/bundle` reads it off the module its ROW names to prove that a
 *  plugin answers to the id its fiber is bound under. */
export { name } from "./index.ts"

/**
 * THIS ENGINE, as a VALUE.
 *
 * Exported rather than written inline in {@link apply} for the reason every leg
 * in this directory is a pure function: what a plugin registers is data, and
 * data is a thing a unit test can hold. `./server.test.ts` asks {@link
 * Registering.at} what it makes of an environment; the alternative is a claim
 * about this row reachable only by mounting a runtime.
 */
export const ENGINE: Registering = {
  name: NAME,
  leg: CLAUDE,
  harness: { name: HARNESS, variable: CLAUDE_ENV },
  // The ADAPTER first: an absent or empty pin is an absence rather than a
  // fault, answered with its own sentence so the roster publishes the row.
  at: (where): Adapter | NotHere => {
    // SHIPPED, NOT FOUND, which is why this part of the probe is a variable
    // read and not a PATH lookup: the adapter is a wrapper inside the nix store
    // and is on nobody's PATH. `null` from `adapterFrom` is a hand-rolled start
    // that went through neither the packaged binary nor the justfile, and the
    // sentence a machine in that state is owed is THIS ENGINE'S own
    // ({@link ./install.ts}'s `ADAPTER_GONE`).
    const adapter = adapterFrom(where.env[AGENT_ENV])
    if (adapter === null) return ADAPTER_GONE
    // ...and then the `claude` it drives — see the header. TRIMMED: a variable
    // holding nothing but spaces is a person's empty and not a path to start,
    // and a value a shell left a newline on is the path they meant.
    const own = where.env[CLAUDE_ENV]?.trim()
    if (own === "") return OFF
    const program = own ?? where.found(HARNESS)
    if (program === null) return INSTALL
    return {
      ...adapter,
      // FIVE VARIABLES THE ADAPTER MUST NOT HEAR, and every one of them is a
      // question olai can answer better. The pinned adapter reads them to
      // decide the person is somewhere else (`NO_BROWSER`, `SSH_CONNECTION`,
      // `SSH_CLIENT`, `SSH_TTY`, `CLAUDE_CODE_REMOTE`) and, on a session it
      // calls remote, offers only its own full-screen `claude /login` — a TUI
      // this panel has no terminal for. Olai IS the remote end: the person is
      // at a browser, olai runs the sign-in and draws it. So the adapter is
      // told nothing about where it is running, and it offers the
      // paste-a-code methods this panel can run instead (`olai-plugin-chat`'s
      // `agent.ts` is where they become a row).
      //
      // STRIPPED RATHER THAN GUESSED AT, because a variable that happens to be
      // set on somebody's host is not a fact about the person using the panel:
      // an SSH session that started olai, a development container that exports
      // `CLAUDE_CODE_REMOTE`, a `NO_BROWSER` in a shell profile. None of them
      // changes who is looking at the screen.
      unset: REMOTE_SIGNALS,

      env: {
        // THE `claude` THIS ADAPTER DRIVES: agent-distro's downloaded copy, or
        // the person's own. The wrapper refuses anything but an absolute path
        // to an executable regular file, in its own words, and olai does not
        // second-guess it here.
        [CLAUDE_CLI_ENV]: program,
        // ... AND ITS OWN MEMORY IS SWITCHED OFF, unconditionally — the node's
        // subtree is the only memory, and a second one the panel cannot see
        // would drift from it. The env var wins over `autoMemoryEnabled` in the
        // adapter's own `settings.json`; an operator's contrary export beyond
        // this door loses on purpose, exactly as the strip above loses.
        [DISABLE_AUTO_MEMORY_ENV]: "1",
      },
    }
  },
  // ACP has no system prompt on any wire, this one included, so the standing
  // instruction rides the first turn — where a person can read what their agent
  // was told. `@kolu/acp/engine`'s `PromptChannel` argues it, and `olai-plugin-chat`
  // switches on it exhaustively.
  prompt: { kind: "first-turn" },
  // WHERE TO COMPACT, said on the session open rather than in the
  // environment: `@kolu/acp-claude`'s `compactingAt` puts auto-compaction on
  // at a window into `claudeCode.options.settings`, which rides `session/new`
  // and `session/load` alike, so a resumed conversation is told too. Every
  // choice is told — a size as itself, and `model-limit` as `WHOLE_WINDOW`,
  // both through `compactingAt` — and the same answer carries where that makes
  // Claude Code compact (`point`), read off the window actually told. The
  // choice is chat's (its `compact-at` setting); this row says only how.
  //
  // IDLE COMPACTION IS NOT THIS ROW'S: the adapter sends `/compact` to a
  // conversation over 200k left idle on a one-hour cache, and nothing here
  // names `idleCompaction`, so that stays as the adapter ships it and a
  // person's own Claude Code setting for it still applies. `point` is where a
  // conversation compacts for being full.
  //
  // ONLY THE COMPACTION SETTINGS, as kolu sends. Session settings replace the
  // `--settings` a launcher passed the CLI, and agent-distro's launcher, which
  // is the `claude` olai downloads, adds its own defaults to them, so nothing
  // of the launcher's is said here. A custom `KOLU_ACP_AGENT` whose launcher
  // does not add them loses its own `--settings` while olai tells where to
  // compact, and `../docs.md` says so.
  //
  // `compaction` IS NOT ADVERTISED, so the adapter reports a compaction the
  // way it does today, as the "Compact conversation" tool row the panel
  // already draws: advertised, the adapter would send `compaction_update`
  // frames that only an `onCompaction` the chat does not pass would draw.
  //
  // ... AND THE VARIABLES THAT WOULD OVERRIDE WHAT DECIDES are stripped from
  // that spawn beside `REMOTE_SIGNALS`, for `REMOTE_SIGNALS`' reason: one set
  // on a host is not the person's choice in this panel. For every choice: what
  // this chat says decides, not a host's export.
  //
  // A STATIC VALUE over module constants with pure functions in it, and
  // nothing of this activation's, which is what lets chat hold it
  // (`@olai/plugin-api`'s `Registering.compacting`).
  compacting: {
    at: (choice) => {
      const tokens = choice === MODEL_LIMIT ? WHOLE_WINDOW : choice
      const leg = { ...compactingAt(tokens).leg, compaction: false }
      const told = leg.rawMessages?.openMeta["claudeCode"] as Told
      const reserve = told.options.settings.autoCompactWindow - tokens
      return { leg, point: (window) => Math.min(tokens, window - reserve) }
    },
    unset: COMPACTION_OVERRIDES,
  },
}

/**
 * ...AND OFFERED.
 *
 * `needs` is `[Agents]` and nothing else, which is worth reading as a claim
 * rather than as a small list: an engine plugin reaches for no vault, no
 * doorbell, no surface and no kind. It teaches the chat how to seat one agent
 * and has no other business in the process — so the runtime holds it PENDING
 * against one service, and the compiler computes this Effect's requirements
 * from the same list.
 *
 * A FAILURE HERE IS NOT A BOOT FAILURE. The fiber lands in `FAILED` having
 * installed nothing, and every other engine — and every tenant — goes on
 * running. A serve that lost this row is a serve whose picker has no Claude in
 * it, which is exactly what a policy selecting only opencode, pi asks for on purpose.
 */
export default definePlugin({
  environment: [
    {"key": "KOLU_ACP_AGENT", "secret": false, "says": "the Claude ACP adapter"},
    {"key": "OLAI_CLAUDE", "secret": false, "says": "a copy of Claude Code to run in place of the downloaded one; empty switches Claude Code off"},
    {"key": "ANTHROPIC_API_KEY", "secret": true, "says": "the provider credential read by Claude"},
  ],
  name,
  needs: [Agents],
  apply: Effect.gen(function*() {
    const agents = yield* Agents
    yield* agents.register(ENGINE)
  }),
})
