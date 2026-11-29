/**
 * THE ANTIGRAVITY CLI ENGINE'S SERVER HALF — one registration, and everything
 * olai knows about this agent behind it.
 *
 * ## FOUND, NOT SHIPPED
 *
 * `agy` installs itself onto a PATH, so this engine is a PROBE rather than a
 * variable: a runnable `agy` on the agent search path is the machine saying it
 * has one. Olai ships no pin for it and has no override variable of its own —
 * point olai at a different build by putting that build on the search path,
 * which is what `OLAI_AGENT_PATH` is for. The word looked for is kolu's
 * (`antigravityVocab.cli.basename`), the same one kolu's terminal rows detect.
 *
 * ## WHAT IS STARTED: `agy acp --process-per-session`
 *
 * `agy acp` is the ACP server over stdio (since 1.5.0, Google's release notes).
 * The flag is there because olai hands its own tools as an HTTP MCP server
 * (`olai-plugin-chat`'s `chat.ts`), and Google's page says of it: "Required for
 * HTTP MCP servers that your editor configures."
 * No `--dangerously-skip-permissions`: Google's page limits it to "a sandboxed
 * or disposable environment".
 *
 * ## What is on THIS side of the wall, and what is not
 *
 * Here: how to find it, how to spawn it, how to read its wire ({@link ./leg.ts}).
 * Not here, and never: a session, a prompt, a transcript. `olai-plugin-chat`
 * does the talking. The registration is released with this plugin's scope.
 */

import { type Adapter, type NotHere } from "@kolu/acp/engine"
import { Agents, definePlugin, type Registering } from "@olai/plugin-api/services"
import { Effect } from "effect"
import { antigravityVocab } from "kolu-antigravity/schemas"

import { name } from "./index.ts"
import { INSTALL, NAME } from "./install.ts"
import { ANTIGRAVITY } from "./leg.ts"

/** The plugin's word, re-exported so `@olai/bundle` can read it off the module
 *  its ROW names. */
export { name } from "./index.ts"

/** The arguments `agy` is started with. Exported so the unit bench holds the
 *  exact list rather than a copy of it. */
export const ARGS = ["acp", "--process-per-session"] as const

/** THIS ENGINE, as a VALUE: what a plugin registers is data, and data is a
 *  thing a unit test can hold. */
export const ENGINE: Registering = {
  name: NAME,
  leg: ANTIGRAVITY,
  at: (where): Adapter | NotHere => {
    const bin = where.found(antigravityVocab.cli.basename)
    // Nothing on the search path is the ORDINARY state of most machines, and
    // the answer is this engine's own sentence rather than a dropped row.
    if (bin === null) return INSTALL
    // The absolute file found, never the bare word: the spawn must start the
    // build that answered the probe. No directory argument: the spawn already
    // runs the child in the served directory.
    return { command: bin, args: [...ARGS] }
  },
  // There is no system-prompt door on this wire, so the standing instruction
  // rides the first turn (`@kolu/acp/engine`'s `PromptChannel`).
  prompt: { kind: "first-turn" },
}

export default definePlugin({
  name,
  needs: [Agents],
  apply: Effect.gen(function*() {
    const agents = yield* Agents
    yield* agents.register(ENGINE)
  }),
})
