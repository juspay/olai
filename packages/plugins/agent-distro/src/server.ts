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
 * EVERY CALL CHAT MAKES GOES THROUGH MAIN'S GATE (`./harnesses.ts`'s
 * `offered`): the policy closes over this activation's scope and tables, and
 * chat holds what it was handed across long waits. A call arriving after main
 * stopped is refused, and one still inside is cut and joined before main's
 * resources close, so a caller left holding the closure cannot root or write
 * anything for a plugin that has gone.
 *
 * MAIN ALSO OWNS THE ROW'S OWN FACE — the cell listing what this machine
 * holds and the **Look now** procedure beside it (`./wire.ts`), registered on
 * `Surfaces` in the same activation. It belongs to main rather than to a third
 * component because what it publishes IS main's policy: the cell is
 * `status()`, read through `./lines.ts` and republished whenever the policy
 * says something it reads has moved, so the two cannot be switched on
 * separately and cannot disagree.
 *
 * The policy is `./harnesses.ts`; the network, Nix and the disk are
 * `./steps.ts`. Where to look is what the wrapper baked from agent-distro's own
 * `lib` (`../default.nix`).
 */

import type { ImplementSurfaceDeps } from "@kolu/surface/server"
import { inMemoryStore } from "@kolu/surface/server"
import { gate } from "@olai/effect-cordis"
import { AgentFetching, definePlugin, Env, type Harnesses, Offers, serviceTag, Surfaces } from "@olai/plugin-api/services"
import { Effect } from "effect"

import { makePolicy, offered, type Policy as HarnessPolicy } from "./harnesses.ts"
import { name } from "./index.ts"
import { linesOf } from "./lines.ts"
import { realSteps, stateDirectory, sweep } from "./steps.ts"
import { faces, type Harnesses as HarnessLines, NOTHING_HELD, surface } from "./wire.ts"

export { faces, surface } from "./wire.ts"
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
  needs: [Env, Offers, Surfaces],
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

    /** THE CELL'S TWO WRITERS, one at a time. The `store` is what the
     *  framework serves a reader's first frame from, and it is what a publish
     *  lands on while no client has implemented this sibling; once one has,
     *  its `ctx` is the only writer, because that is the framework's own write
     *  path — the equals gate, the store write and the publish every open
     *  subscription is relayed by. Writing the store behind a live ctx would
     *  make the ctx's next write a no-op against a value it never saw. */
    const cell = inMemoryStore(NOTHING_HELD)
    let ctx: { readonly cells: { readonly harnesses: { readonly set: (value: HarnessLines) => void } } } | undefined
    const paint = (next: HarnessLines): void => {
      if (ctx === undefined) cell.set(next)
      else ctx.cells.harnesses.set(next)
    }

    /** THE POLICY'S OWN `changed`, closed over a binding it fills itself.
     *  `makePolicy` calls it after every move of anything `status()` reads,
     *  so the guard is for the construction window alone — and the first paint
     *  below is what publishes the records it loaded off disk. */
    let made: HarnessPolicy | undefined
    const changed = (): void => {
      if (made !== undefined) paint(linesOf(made.status()))
    }
    const policy = yield* makePolicy(steps, {
      schedule: scheduleOf(valueOf(vars, "OLAI_AGENT_DISTRO_SCHEDULE")),
      // WHICH BUILD THIS IS: the directory this module was loaded from, which
      // is a store path in a packaged olai and changes with every build.
      build: import.meta.dirname,
    }, yield* Effect.scope, changed)
    made = policy
    changed()

    yield* (yield* Surfaces).register({
      surface,
      faces,
      deps: {
        cells: { harnesses: { store: cell } },
        procedures: {
          // A LOOK IS NEVER WAITED ON: `lookNow` forks it into this
          // activation's scope and answers at once, so the press comes back
          // while the index is still being read and what it finds arrives on
          // the cell. A procedure that awaited the look would be a button
          // holding a call open for as long as a download takes. A name this
          // machine holds nothing of is refused, in the sentence the row shows.
          look: {
            now: ({ input }) =>
              policy.lookNow(input.name).pipe(
                Effect.as({ refused: null }),
                Effect.catch((why) => Effect.succeed({ refused: why })),
              ),
          },
        },
      } satisfies ImplementSurfaceDeps<typeof surface.spec>,
      // THE FIRST FRAME A CLIENT GETS is the one the store already holds, and
      // the framework takes the store's value when it implements the sibling.
      // Painting again here is for the window between: a look that ended while
      // the client was dialling wrote the store, and the ctx is now the only
      // writer a reader hears.
      published: (value) => {
        ctx = value as typeof ctx
        paint(linesOf(policy.status()))
      },
    })

    // OPENED AFTER EVERYTHING THE POLICY USES, though the activation shuts
    // and cuts every gate before it unwinds anything, whatever the order.
    const owned = yield* gate(name, "harnesses")
    yield* (yield* Offers).own("policy", () => offered(policy, owned))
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
