/**
 * THE AGENT-DISTRO PLUGIN'S SERVER HALF — it builds the `Harnesses` chat asks
 * for an agent that has to be fetched, and hands it over through chat's
 * `AgentFetching` door.
 *
 * TWO COMPONENTS, with two lifetimes:
 *
 *   - **main** owns the policy: every download and every background look it
 *     starts (forked into this activation's scope, so switching the plugin off
 *     or stopping olai interrupts them, and `pullClosure`'s abort kills the
 *     `nix` child), and the GC roots of the copies it holds, which stay on
 *     disk across restarts. It needs nothing of chat, so chat restarting (a
 *     setting changed) does not stop a download in flight.
 *   - **supply** hands that policy to chat, for as long as both are on. It
 *     needs chat's door, because fetching is optional to chat and an optional
 *     provider adds itself to its consumer (`@olai/plugin-api`'s
 *     `AgentFetching` says it at length). With chat off, only it waits.
 *
 * What neither owns: the check that a copy answers, which is the asker's and
 * runs inside the asker's call (`./harnesses.ts`).
 *
 * The policy is `./harnesses.ts`; the network, Nix and the disk are
 * `./steps.ts`. Where to look is what the wrapper baked from agent-distro's own
 * `lib` (`../default.nix`).
 */

import { AgentFetching, definePlugin, Env, type Harnesses, Offers, serviceTag } from "@olai/plugin-api/services"
import { Effect } from "effect"

import { makePolicy } from "./harnesses.ts"
import { name } from "./index.ts"
import { realSteps, stateDirectory, sweep } from "./steps.ts"

export { name } from "./index.ts"

/** The policy main holds, as this plugin's own word: what `supply` hands on. */
const Policy = serviceTag<Harnesses>("agent-distro.policy")

/** A variable's value, with an unset or empty one read as none. */
const valueOf = (vars: Record<string, string | undefined>, key: string): string | null => {
  const value = vars[key]?.trim()
  return value === undefined || value === "" ? null : value
}

/** `OLAI_AGENT_DISTRO_SCHEDULE`: upstream's period and offset, in seconds. */
export const scheduleOf = (value: string | null): { readonly period: number; readonly offset: number } | null => {
  const [period, offset, ...rest] = (value ?? "").split(/\s+/).map(Number)
  if (period === undefined || offset === undefined || rest.length > 0) return null
  return Number.isInteger(period) && period > 0 && Number.isInteger(offset) && offset >= 0 ? { period, offset } : null
}

export default definePlugin({
  environment: [
    {"key": "OLAI_AGENT_DISTRO_INDEX", "secret": false, "says": "where agent-distro publishes which copy of each agent to fetch"},
    {"key": "OLAI_AGENT_DISTRO_CACHE", "secret": false, "says": "the binary cache the agents are fetched from"},
    {"key": "OLAI_AGENT_DISTRO_KEY", "secret": false, "says": "the key that cache signs its copies with"},
    {"key": "OLAI_AGENT_DISTRO_SCHEDULE", "secret": false, "says": "how often agent-distro publishes, in seconds, and the offset of its first run"},
    {"key": "OLAI_AGENT_DISTRO_NIX", "secret": false, "says": "a directory holding a nix to fetch with when the machine has none"},
  ],
  name,
  needs: [Env, Offers],
  apply: Effect.gen(function*() {
    const { vars } = yield* Env
    const state = stateDirectory(vars)
    if (state === null) {
      return yield* Effect.die(new Error("agent-distro: neither XDG_STATE_HOME nor HOME is set, so there is nowhere to keep the agents it fetches"))
    }
    yield* Effect.promise(() => sweep(state))
    const steps = realSteps(state, {
      index: valueOf(vars, "OLAI_AGENT_DISTRO_INDEX"),
      cache: valueOf(vars, "OLAI_AGENT_DISTRO_CACHE"),
      key: valueOf(vars, "OLAI_AGENT_DISTRO_KEY"),
    })
    const policy = yield* makePolicy(steps, {
      schedule: scheduleOf(valueOf(vars, "OLAI_AGENT_DISTRO_SCHEDULE")),
      // WHICH BUILD THIS IS: the directory this module was loaded from, which
      // is a store path in a packaged olai and changes with every build.
      build: import.meta.dirname,
    }, yield* Effect.scope)
    yield* (yield* Offers).own("policy", () => ({
      held: policy.held,
      ensure: policy.ensure,
      lease: policy.lease,
    }))
  }),
})

export const components = {
  supply: definePlugin({
    name: "supply",
    needs: [AgentFetching, Policy],
    apply: Effect.gen(function*() {
      yield* (yield* AgentFetching).supply(yield* Policy)
    }),
  }),
}
