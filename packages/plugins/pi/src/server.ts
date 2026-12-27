/**
 * THE PI ENGINE'S SERVER HALF — one registration, and everything olai knows
 * about this agent behind it.
 *
 * ## BOTH HALVES AT ONCE, which is what makes this row different from the other
 * two
 *
 * pi's ADAPTER — svkozak/pi-acp, the ACP bridge that spawns `pi --mode rpc` — is
 * olai's to pin, so olai ships it exactly the way it ships the Claude Code one:
 * {@link PI_AGENT_ENV} names it, every documented start bakes the pin in, and a
 * floating `npx -y pi-acp` is never run (the npm world would hand back a
 * different build every day, and the wire facts {@link ./leg.ts} is written
 * against are one revision's).
 *
 * But pi-acp is not an agent — it WRAPS one. The `pi` it wraps is
 * agent-distro's, which the `agent-distro` plugin downloads the first time a
 * conversation with it starts ({@link Registering.harness}), or the one
 * {@link PI_ENV} names; set empty, it switches this engine off. Nothing on any
 * `PATH` is looked at. So this row is the pair: adapter from its variable,
 * agent from the fetch or the person's own, and that `pi` handed to the
 * adapter as `PI_ACP_PI_COMMAND` so that it is the one the session runs —
 * without it the adapter's own lookup would resolve the word `pi` against its
 * child's `PATH`, which is olai's.
 *
 * The picker's promise is that a row it draws is an agent this machine has or
 * can fetch, so either half missing is a row that is simply not offered: a
 * pi-acp with no `pi` behind it would fail at every `session/new`.
 */

import { type Adapter, adapterFrom, type NotHere } from "@kolu/acp/engine"
import { Agents, definePlugin, type Registering } from "@olai/plugin-api/services"
import { Effect } from "effect"

import { name } from "./index.ts"
import { ADAPTER_GONE, INSTALL, NAME, OFF } from "./install.ts"
import { PI } from "./leg.ts"

/** The plugin's word, re-exported for the reason every tenant's server door
 *  re-exports it: one entry per plugin, and one spelling of the key — and
 *  because `@olai/bundle` reads it off the module its ROW names to prove that a
 *  plugin answers to the id its fiber is bound under. */
export { name } from "./index.ts"

/**
 * WHICH EXECUTABLE SPEAKS ACP FOR PI — the pi-acp adapter, pinned and baked into
 * the packaged binary's wrapper beside the Claude Code one.
 *
 * One executable resource per adapter. Enablement is separate: the pi node's
 * on property decides whether this row runs, like the other engine rows.
 */
export const PI_AGENT_ENV = "OLAI_ACP_PI"

/** ...and the environment key the adapter reads for the agent it wraps. The
 *  adapter's own name for it; spelled once, beside the probe that fills it. */
const WRAPS = "PI_ACP_PI_COMMAND"

/** ...and the one that turns pi's own update check off. olai keeps pi up to
 *  date itself (agent-distro), so the adapter's `npm view` on every
 *  `session/new` and its "New version available" notice are off: pi-acp 0.0.36
 *  skips both under any `PI_SKIP_VERSION_CHECK` (its README, "Environment
 *  variables"; `isUpdateCheckEnabled`, read from source, not recorded). */
const SKIP_UPDATE_CHECK = "PI_SKIP_VERSION_CHECK"

/** WHICH `pi` THE ADAPTER WRAPS: unset is agent-distro's, fetched on first
 *  use; a path is that copy; empty — or nothing but whitespace — is this
 *  engine switched off (issue #748's rule). */
export const PI_ENV = "OLAI_PI"

/** agent-distro's name for this harness. */
const HARNESS = "pi"

/** THIS ENGINE, as a VALUE — exported for the reason `olai-plugin-claude`'s is:
 *  what a plugin registers is data, and data is a thing a unit test can hold.
 *  This row is the one where that pays most, because it is the pair. */
export const ENGINE: Registering = {
  name: NAME,
  leg: PI,
  harness: { name: HARNESS, variable: PI_ENV },
  at: (where): Adapter | NotHere => {
    // The ADAPTER first: like the claude row, it is shipped and not found, so
    // the variable is the whole of its door. Its absence is NOT a person's
    // problem — the pin comes with olai on every documented start — so the
    // sentence it answers is the one that says so, which is a DIFFERENT
    // sentence from the one a machine without `pi` is owed. Two probes, two
    // reasons, and a single `NotHere` cannot say which failed: this is the
    // one row where the union's second arm earns a second author.
    const adapter = adapterFrom(where.env[PI_AGENT_ENV])
    if (adapter === null) return ADAPTER_GONE
    // ...and then the AGENT the adapter wraps — see the header.
    // TRIMMED: a variable holding nothing but spaces is a person's empty and
    // not a path to start, and a value a shell left a newline on is the path
    // they meant.
    const own = where.env[PI_ENV]?.trim()
    if (own === "") return OFF
    const bin = own ?? where.found(HARNESS)
    if (bin === null) return INSTALL
    return { ...adapter, env: { [WRAPS]: bin, [SKIP_UPDATE_CHECK]: "1" } }
  },
  // pi-acp carries no system-prompt field either, so the standing instruction
  // rides the first turn, like every engine olai ships (`@kolu/acp/engine`'s
  // `PromptChannel`).
  prompt: { kind: "first-turn" },
}

export default definePlugin({
  environment: [
    {"key": "OLAI_ACP_PI", "secret": false, "says": "the Pi ACP adapter"},
    {"key": "OLAI_PI", "secret": false, "says": "a copy of Pi to run in place of the downloaded one; empty switches Pi off"},
  ],
  name,
  needs: [Agents],
  apply: Effect.gen(function*() {
    const agents = yield* Agents
    yield* agents.register(ENGINE)
  }),
})
