/**
 * THE OH-MY-PI ENGINE'S SERVER HALF — one registration, and everything olai
 * knows about this agent behind it.
 *
 * ## FETCHED, OR THE PERSON'S OWN
 *
 * olai runs agent-distro's `omp`, which the `agent-distro` plugin downloads
 * the first time a conversation with it starts ({@link Registering.harness},
 * and `where.found` answering the copy held). {@link OMP_ENV} points olai at a
 * copy of the person's own instead, and set empty switches this engine off.
 * Nothing on any `PATH` is looked at.
 *
 * ## WHY THE APPROVAL MODE IS ON THE COMMAND LINE
 *
 * `--approval-mode yolo` is passed at SPAWN, and it is the reason this row is
 * autonomous without a `bypassMode` ({@link ./leg.ts} answers `null` for that:
 * omp's ACP modes are `default` and `plan`, and `bypassPermissions` is refused).
 * `--approval-mode` is a LAUNCH-GLOBAL flag that omp forwards to its `acp`
 * subcommand, so it is spelled before the subcommand rather than after it. What
 * it skips is omp's ACP permission gate — for everything but `bash`, `edit`,
 * `delete` and `move`, none of which are olai's tools — and it is the same
 * decision the Claude and Codex rows make, one flag further along.
 *
 * ## What is on THIS side of the wall, and what is not
 *
 * Here: how to find it, how to spawn it, how to read its wire ({@link ./leg.ts})
 * and the mark it wears ({@link ./browser.tsx}). Not here, and never: a session,
 * a prompt, a transcript. An engine plugin hands over data and pure functions;
 * `olai-plugin-chat` does the talking.
 */

import { type Adapter, type NotHere } from "@kolu/acp/engine"
import { Agents, definePlugin, type Registering } from "@olai/plugin-api/services"
import { Effect } from "effect"

import { name } from "./index.ts"
import { INSTALL, NAME, OFF } from "./install.ts"
import { OMP } from "./leg.ts"

/** The plugin's word, re-exported for the reason every tenant's server door
 *  re-exports it: one entry per plugin, and one spelling of the key — and
 *  because `@olai/bundle` reads it off the module its ROW names to prove that a
 *  plugin answers to the id its fiber is bound under. */
export { name } from "./index.ts"

/** WHICH `omp` TO RUN: unset is agent-distro's, fetched on first use; a path
 *  is that copy; empty — or nothing but whitespace — is this engine switched
 *  off (issue #748's rule). */
export const OMP_ENV = "OLAI_OMP"

/** agent-distro's name for this harness. */
const HARNESS = "omp"

/** THIS ENGINE, as a VALUE — exported for the reason `olai-plugin-opencode`'s is:
 *  what a plugin registers is data, and data is a thing a unit test can hold. */
export const ENGINE: Registering = {
  name: NAME,
  leg: OMP,
  // A message sent while Oh My Pi works replaces the turn: the running turn
  // ends cancelled and the new message is answered.
  midTurn: "ends",
  harness: { name: HARNESS, variable: OMP_ENV },
  at: (where): Adapter | NotHere => {
    // TRIMMED: a variable holding nothing but spaces is a person's empty and
    // not a path to start, and a value a shell left a newline on is the path
    // they meant.
    const own = where.env[OMP_ENV]?.trim()
    if (own === "") return OFF
    const bin = own ?? where.found(HARNESS)
    // Nothing held and no copy of the person's own: the answer is this
    // engine's own sentence rather than a dropped row, and chat makes it a row
    // to fetch when it has something to fetch with.
    if (bin === null) return INSTALL
    // NOTHING ABOUT THE DIRECTORY ON THE COMMAND LINE: omp reads the directory
    // it was STARTED in, which is the served directory olai spawns every child
    // in, and its `session/new` and `session/list` both take an absolute `cwd`
    // of their own (it asserts on the shape). So there is nothing here the
    // command line has to say about where this conversation is.
    //
    // `--approval-mode yolo` BEFORE the subcommand, because it is a launch
    // flag omp forwards to `acp` rather than an option `acp` takes.
    return { command: bin, args: ["--approval-mode", "yolo", "acp"] }
  },
  // ACP has no system prompt (see `@kolu/acp/engine`'s `PromptChannel`), and
  // omp is no exception: the standing instruction rides the first turn, like
  // every engine olai ships.
  prompt: { kind: "first-turn" },
}

export default definePlugin({
  environment: [
    {"key": "OLAI_OMP", "secret": false, "says": "a copy of Oh My Pi to run in place of the downloaded one; empty switches Oh My Pi off"},
  ],
  name,
  needs: [Agents],
  apply: Effect.gen(function*() {
    const agents = yield* Agents
    yield* agents.register(ENGINE)
  }),
})
