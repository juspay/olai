/**
 * THE CODEX ENGINE'S SERVER HALF.
 *
 * TWO HALVES, like pi's row. The ADAPTER (codex-acp) is shipped: every
 * documented launch path sets `OLAI_ACP_CODEX` to the Nix-built wrapper, which
 * carries no Codex of its own. The CODEX it drives is agent-distro's, which the
 * `agent-distro` plugin downloads the first time a conversation with it starts
 * ({@link Registering.harness}), or the one {@link CODEX_ENV} names; set empty,
 * it switches this engine off. Nothing on any `PATH` is looked at. That
 * program reaches the adapter as `CODEX_PATH`, the adapter's own variable for
 * it. Enablement belongs to the engine's node in the vault configuration file.
 */
import { type Adapter, adapterFrom, type NotHere } from "@kolu/acp/engine"
import { Agents, definePlugin, type Registering } from "@olai/plugin-api/services"
import { Effect } from "effect"

import { name } from "./index.ts"
import { ADAPTER_GONE, INSTALL, NAME, OFF } from "./install.ts"
import { CODEX } from "./leg.ts"

export { name } from "./index.ts"

export const CODEX_AGENT_ENV = "OLAI_ACP_CODEX"

/** WHICH `codex` THE ADAPTER DRIVES: unset is agent-distro's, fetched on
 *  first use; a path is that copy; empty — or nothing but whitespace — is
 *  this engine switched off (issue #748's rule). */
export const CODEX_ENV = "OLAI_CODEX"

/** ...and the adapter's own variable for it. */
export const CODEX_PATH_ENV = "CODEX_PATH"

/** agent-distro's name for this harness. */
const HARNESS = "codex"

/** THE CODEX CONFIG OVERLAY, as a value — `features.memories` forced OFF. */
const MEMORIES_OFF = { features: { memories: false } }

/** The environment variable that carries the overlay — exported so tests and
 *  docs share one spelling. */
export const CODEX_CONFIG_ENV = "CODEX_CONFIG"

/** THE ADAPTER'S OWN MEMORY IS OFF — the node's subtree is the only memory,
 *  and a second one the panel cannot see would drift from it. `CODEX_CONFIG`
 *  is a JSON object the pinned codex-acp (1.13.1) merges into the Codex
 *  session config, and this engine's own `features.memories` setting is
 *  forced false in it: a user-level `~/.codex/config.toml` may have enabled
 *  it (Codex CLI has no environment switch of its own), and the overlay is
 *  the one place a spawn can win. Every other key an operator set survives —
 *  the merge keeps the whole object and overrides only this one field — and
 *  a `CODEX_CONFIG` that is not a JSON object is treated as absent rather
 *  than as something an operator meant. */
export const memoryOff = (base?: string): string => {
  let parsed: Record<string, unknown> = {}
  try {
    const value: unknown = base === undefined ? null : JSON.parse(base)
    if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      parsed = value as Record<string, unknown>
    }
  } catch {
    // Not JSON: treat as absent and keep the forced value.
  }
  return JSON.stringify({ ...parsed, features: { ...objectOf(parsed.features), ...MEMORIES_OFF.features } })
}

/** Read `features` as a record, whatever an operator's JSON had there. */
const objectOf = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {}

export const ENGINE: Registering = {
  name: NAME,
  leg: CODEX,
  // A message sent while Codex works reaches it during the turn and changes
  // what it is doing.
  midTurn: "taken",
  harness: { name: HARNESS, variable: CODEX_ENV },
  // The ADAPTER first: an absent or empty pin is an absence rather than a
  // fault, answered with its own sentence so the roster publishes the row.
  at: (where): Adapter | NotHere => {
    const adapter = adapterFrom(where.env[CODEX_AGENT_ENV])
    if (adapter === null) return ADAPTER_GONE
    // ...and then the CODEX it drives — see the header.
    // TRIMMED: a variable holding nothing but spaces is a person's empty and
    // not a path to start, and a value a shell left a newline on is the path
    // they meant.
    const own = where.env[CODEX_ENV]?.trim()
    if (own === "") return OFF
    const program = own ?? where.found(HARNESS)
    if (program === null) return INSTALL
    return {
      ...adapter,
      env: {
        // THE ADAPTER'S OWN MEMORY IS OFF — the merge {@link memoryOff} does,
        // over every key the operator set.
        [CODEX_CONFIG_ENV]: memoryOff(where.env[CODEX_CONFIG_ENV]),
        [CODEX_PATH_ENV]: program,
      },
    }
  },
  // ACP has no system-prompt field. The shared standing instruction therefore
  // rides visibly with the first prompt, as it does for every other engine.
  prompt: { kind: "first-turn" },
}

export default definePlugin({
  environment: [
    {"key": "OLAI_ACP_CODEX", "secret": false, "says": "the Codex ACP adapter"},
    {"key": "OLAI_CODEX", "secret": false, "says": "a copy of Codex to run in place of the downloaded one; empty switches Codex off"},
    {"key": "OPENAI_API_KEY", "secret": true, "says": "the provider credential read by Codex"},
    {"key": "CODEX_CONFIG", "secret": false, "says": "a JSON overlay olai merges into the Codex session config on every spawn — an operator's `features.memories` is switched OFF, every other key survives"},
  ],
  name,
  needs: [Agents],
  apply: Effect.gen(function*() {
    const agents = yield* Agents
    yield* agents.register(ENGINE)
  }),
})
