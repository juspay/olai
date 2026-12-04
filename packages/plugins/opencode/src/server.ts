/**
 * THE OPENCODE ENGINE'S SERVER HALF — one registration, and everything olai
 * knows about this agent behind it.
 *
 * ## FETCHED, OR THE PERSON'S OWN
 *
 * olai runs agent-distro's `opencode`, which the `agent-distro` plugin
 * downloads the first time a conversation with it starts
 * ({@link Registering.harness}, and `where.found` answering the copy held).
 * {@link OPENCODE_ENV} points olai at a copy of the person's own instead, and
 * set empty switches this engine off. Nothing on any `PATH` is looked at.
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
import { OPENCODE } from "./leg.ts"

/** The plugin's word, re-exported for the reason every tenant's server door
 *  re-exports it: one entry per plugin, and one spelling of the key — and
 *  because `@olai/bundle` reads it off the module its ROW names to prove that a
 *  plugin answers to the id its fiber is bound under. */
export { name } from "./index.ts"

/** WHICH `opencode` TO RUN: unset is agent-distro's, fetched on first use; a
 *  path is that copy; empty — or nothing but whitespace — is this engine
 *  switched off (issue #748's rule). */
export const OPENCODE_ENV = "OLAI_OPENCODE"

/** agent-distro's name for this harness: the program it fetches, and the
 *  word its launcher package's `bin/` holds. */
const HARNESS = "opencode"

/** THIS ENGINE, as a VALUE — exported for the reason `olai-plugin-claude`'s is:
 *  what a plugin registers is data, and data is a thing a unit test can hold. */
export const ENGINE: Registering = {
  name: NAME,
  leg: OPENCODE,
  // A message sent while OpenCode works reaches it during the turn and changes
  // what it is doing.
  midTurn: "taken",
  harness: { name: HARNESS, variable: OPENCODE_ENV },
  at: (where): Adapter | NotHere => {
    // TRIMMED: a variable holding nothing but spaces is a person's empty and
    // not a path to start, and a value a shell left a newline on is the path
    // they meant.
    const own = where.env[OPENCODE_ENV]?.trim()
    if (own === "") return OFF
    const bin = own ?? where.found(HARNESS)
    // Nothing held and no copy of the person's own: the answer is this
    // engine's own sentence rather than a dropped row, and chat makes it a row
    // to fetch when it has something to fetch with.
    if (bin === null) return INSTALL
    // No `--cwd`: opencode 2 dropped the flag and answers it with its usage
    // text on stdout, which is not ACP. The spawn already runs the child in
    // the served directory (`olai-plugin-chat`'s `agent.ts`), and opencode
    // reads its directory from there — for where to run AND for which stored
    // conversations to list. Verified against 2.2.7: `session/list` takes a
    // `cwd` and answers that directory's sessions alone, with a paging cursor
    // carrying the directory inside it. Olai's own client-side filter stays
    // either way, because what it guards is an agent answering more broadly
    // than it was asked (`agent.ts` and its `storedFor`).
    return { command: bin, args: ["acp"] }
  },
  // There is no system-prompt door on this wire, so the standing instruction
  // rides the first turn, like every engine olai ships (`@kolu/acp/engine`'s
  // `PromptChannel`). Steering is a different question and opencode 2 has it
  // (`./leg.ts`), but steering carries a person's words into a running turn —
  // never olai's standing instruction into a session.
  prompt: { kind: "first-turn" },
}

export default definePlugin({
  environment: [
    {"key": "OLAI_OPENCODE", "secret": false, "says": "a copy of OpenCode to run in place of the downloaded one; empty switches OpenCode off"},
  ],
  name,
  needs: [Agents],
  apply: Effect.gen(function*() {
    const agents = yield* Agents
    yield* agents.register(ENGINE)
  }),
})
