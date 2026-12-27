/**
 * THE ANTIGRAVITY CLI ENGINE'S SERVER HALF — one registration, and everything
 * olai knows about this agent behind it.
 *
 * ## FETCHED, OR THE PERSON'S OWN
 *
 * olai runs agent-distro's `agy`, which the `agent-distro` plugin downloads
 * the first time a conversation with it starts ({@link Registering.harness},
 * and `where.found` answering the copy held). {@link AGY_ENV} points olai at a
 * copy of the person's own instead, and set empty switches this engine off.
 * Nothing on any `PATH` is looked at. The harness's name is kolu's word for
 * the program (`antigravityVocab.cli.basename`), which agent-distro uses too.
 *
 * ## WHAT IS STARTED: `agy acp --process-per-session`
 *
 * `agy acp` is the ACP server over stdio (since 1.5.0, Google's release notes).
 * Google's ACP page says the flag serves "each session from an isolated worker
 * process (used by default for ACP Registry installs)". olai hands its tools as
 * an HTTP MCP server (`olai-plugin-chat`'s `chat.ts`), which `agy` takes
 * without the flag since 1.5.26 (its changelog). olai keeps it because it is
 * the command line Google's own registry installs run, and the one under
 * which the shapes `./leg.ts` reads were sampled.
 * No `--dangerously-skip-permissions`: Google's page limits it to "a sandboxed
 * or disposable environment".
 *
 * ## What is on THIS side of the wall, and what is not
 *
 * Here: how to find it, how to spawn it, how to read its wire ({@link ./leg.ts}).
 * Not here, and never: a session, a prompt, a transcript. `olai-plugin-chat`
 * does the talking. The registration is released with this plugin's scope.
 *
 * ## WHAT IT IS HANDED: olai's tools under names with no underscore
 *
 * `agy` names a tool it loads up front `mcp_<server>_<tool>`, and a tool half
 * holding `_` leaves the server's name unreadable. So this engine is handed the
 * jointless address (`ToolServer.jointless`), where `markdown_read` is
 * `markdownRead`, and {@link ./leg.ts}'s rule approves only a name with one
 * underscore after `mcp_` that names a server olai handed. A tool loaded on
 * demand, `agy` 1.6.4's default, is called by that same jointless name, with
 * its server named apart.
 */

import { type Adapter, type NotHere } from "@kolu/acp/engine"
import { Agents, definePlugin, type Registering } from "@olai/plugin-api/services"
import { Effect } from "effect"
import { antigravityVocab } from "kolu-antigravity/schemas"

import { name } from "./index.ts"
import { INSTALL, NAME, OFF } from "./install.ts"
import { ANTIGRAVITY } from "./leg.ts"

/** The plugin's word, re-exported so `@olai/bundle` can read it off the module
 *  its ROW names. */
export { name } from "./index.ts"

/** WHICH `agy` TO RUN: unset is agent-distro's, fetched on first use; a path
 *  is that copy; empty — or nothing but whitespace — is this engine switched
 *  off (issue #748's rule). */
export const AGY_ENV = "OLAI_AGY"

/** agent-distro's name for this harness. */
const HARNESS = antigravityVocab.cli.basename

/** THIS ENGINE, as a VALUE: what a plugin registers is data, and data is a
 *  thing a unit test can hold. */
export const ENGINE: Registering = {
  name: NAME,
  leg: ANTIGRAVITY,
  harness: { name: HARNESS, variable: AGY_ENV },
  // Every tool reaches this engine as `markdownRead`, so `mcp_<server>_<tool>`
  // has one reading and the leg can answer for olai's own tools.
  toolNames: "jointless",
  at: (where): Adapter | NotHere => {
    // TRIMMED: a variable holding nothing but spaces is a person's empty and
    // not a path to start, and a value a shell left a newline on is the path
    // they meant.
    const own = where.env[AGY_ENV]?.trim()
    if (own === "") return OFF
    const bin = own ?? where.found(HARNESS)
    // Nothing held and no copy of the person's own: this engine's own
    // sentence, and chat makes it a row to fetch when it can.
    if (bin === null) return INSTALL
    // The absolute file found, never the bare word: the spawn must start the
    // build that answered the probe. No directory argument: the spawn already
    // runs the child in the served directory.
    return { command: bin, args: ["acp", "--process-per-session"] }
  },
  // There is no system-prompt door on this wire, so the standing instruction
  // rides the first turn (`@kolu/acp/engine`'s `PromptChannel`).
  prompt: { kind: "first-turn" },
}

export default definePlugin({
  environment: [
    {"key": "OLAI_AGY", "secret": false, "says": "a copy of Antigravity CLI to run in place of the downloaded one; empty switches Antigravity CLI off"},
  ],
  name,
  needs: [Agents],
  apply: Effect.gen(function*() {
    const agents = yield* Agents
    yield* agents.register(ENGINE)
  }),
})
