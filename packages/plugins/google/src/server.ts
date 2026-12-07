/**
 * THE GOOGLE PLUGIN'S SERVER HALF.
 *
 * What the activation owns, in the order it acquires it:
 *
 *   1. the stored record (`./local.ts`), behind one write permit;
 *   2. the account cell and the machine (`./account.ts`), holding the access
 *      token in memory only;
 *   3. the browser-only procedures, on its surface registration;
 *   4. the redirect route `/_olai/google/oauth`, passive, on the listener the
 *      serve already has;
 *   5. the boot and the refresh fiber, forked onto this scope.
 *
 * It lets go in the reverse order: the fibers are interrupted, the route and
 * the surface are withdrawn, and the memory of the token goes with the closure.
 * Nothing is offered to another plugin.
 */

import type { ImplementSurfaceDeps } from "@kolu/surface/server"
import { Clock, definePlugin, detached, Env, LocalState, Surfaces } from "@olai/plugin-api/services"
import { TransportSurface } from "@olai/plugin-api/transport"
import { Effect } from "effect"

import { makeAccount } from "./account.ts"
import { ownedCell } from "./cell.ts"
import { DOOR } from "./doors.ts"
import { openMemory } from "./local.ts"
import { googleOf } from "./oauth.ts"
import type { Poster } from "./post.ts"
import { googleRoute } from "./route.ts"
import { permissionsOf, SERVICES } from "./services.ts"
import { faces, GOOGLE_UNCONNECTED, name, surface } from "./wire.ts"

export { faces, name, surface } from "./wire.ts"

/** A variable's trimmed value, or `undefined`: an empty string is how a
 *  wrapper's off switch arrives, and it means not set. */
const doorOf = (vars: Record<string, string | undefined>, key: string): string | undefined => {
  const value = vars[key]
  return value === undefined || value.trim() === "" ? undefined : value.trim()
}

/** THE PLATFORM'S OWN POST, and the only line of this plugin that knows what a
 *  `fetch` is. The signal is Effect's: interrupting the caller aborts it. */
const post: Poster = async (request, signal) => {
  const answer = await fetch(request.url, { method: "POST", headers: request.headers, body: request.body, signal })
  return { status: answer.status, type: (answer.headers.get("content-type") ?? "").toLowerCase(), body: await answer.text() }
}

export default definePlugin({
  environment: [
    {
      key: DOOR.client,
      secret: false,
      says: "the Google OAuth client id (type: Web application, marked for an AI-powered agent) this serve signs in with",
    },
    {
      key: DOOR.secret,
      secret: true,
      says: "the Google OAuth client secret that goes with the client id",
    },
    {
      key: DOOR.endpoint,
      secret: false,
      says: "one loopback origin for every Google address, for tests only; unset in every deployment",
    },
  ],
  name,
  needs: [Clock, Env, LocalState, Surfaces, TransportSurface],
  apply: Effect.gen(function*() {
    const clock = yield* Clock
    const environment = yield* Env
    const localState = yield* LocalState
    const surfaces = yield* Surfaces
    const transport = yield* TransportSurface
    const run = yield* detached
    const warn = (line: string): void => run(Effect.logWarning(line))

    const memory = yield* openMemory(localState, warn)
    const account = ownedCell(GOOGLE_UNCONNECTED)
    const google = googleOf(doorOf(environment.vars, DOOR.endpoint), DOOR.endpoint)

    const machine = makeAccount({
      clock,
      client: doorOf(environment.vars, DOOR.client),
      secret: doorOf(environment.vars, DOOR.secret),
      google,
      permissions: permissionsOf(SERVICES),
      memory,
      post,
      paint: account.paint,
      warn,
    })

    yield* surfaces.register({
      surface,
      faces,
      deps: {
        cells: {
          account: { store: account.store, connect: account.connect(machine.current) },
        },
        procedures: {
          connect: {
            begin: ({ input }) => machine.begin(input.origin),
            disconnect: () => machine.disconnect().pipe(Effect.as({})),
          },
        },
      } satisfies ImplementSurfaceDeps<typeof surface.spec>,
    })

    yield* transport.register({ passive: true, routes: googleRoute(machine) })

    // Boot first: it offers the refresh fiber its first deadline. Both are
    // forked, so activation never waits on a network round trip.
    yield* Effect.forkScoped(machine.boot())
    yield* Effect.forkScoped(machine.refresh)
  }),
})
