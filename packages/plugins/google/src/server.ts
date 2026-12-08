/**
 * THE GOOGLE PLUGIN'S SERVER HALF.
 *
 * What the activation owns, in the order it acquires it:
 *
 *   1. the stored record (`./local.ts`), behind one write permit;
 *   2. the account cell and the machine (`./account.ts`), holding the access
 *      token in memory only;
 *   3. the questions cell and the calls (`./questions.ts`): Google's questions
 *      waiting for the person, in memory, and a bound of four calls at once;
 *   4. with the `now` setting on, Mail's and Calendar's lists on the Now page
 *      (`./now.ts`), each registered with core's `Attention` while its service
 *      is on, and the one fiber that reads them again;
 *   5. the tools (`./tools.ts`) behind one gate, and the browser-only
 *      procedures, on its surface registration;
 *   6. the redirect route `/_olai/google/oauth`, passive, on the listener the
 *      serve already has;
 *   7. the boot and the refresh fiber, forked onto this scope.
 *
 * It lets go in this order: the activation first shuts the tools' gate and
 * cuts every running call (aborting its request), before anything else closes;
 * then, last acquired first, the alert, refresh and boot fibers are
 * interrupted, the route and the surface are withdrawn, Now's refresh fiber is
 * interrupted with its request and its lists are withdrawn, and the waiting
 * questions, what the lists read and the access token go with the closure.
 * Nothing is offered to another plugin: the lists go through core's door.
 */

import type { ImplementSurfaceDeps } from "@kolu/surface/server"
import { Attention, Clock, ConversationsWatch, definePlugin, Deliveries, detached, Env, LocalState, Surfaces, Wakes } from "@olai/plugin-api/services"
import { TransportSurface } from "@olai/plugin-api/transport"
import { Effect } from "effect"

import { makeAccount } from "./account.ts"
import { ownedCell } from "./cell.ts"
import { forgetOnChange, makeHeld } from "./connection.ts"
import { DOOR } from "./doors.ts"
import { openSaved } from "./saved.ts"
import { openMemory } from "./local.ts"
import { googleOf } from "./oauth.ts"
import { fetchPost as post } from "./post.ts"
import { makeGoogle, type Met, type Refused } from "./questions.ts"
import { googleRoute } from "./route.ts"
import { permissionsOf, servicesFor } from "./services.ts"
import { Config, pollMillis } from "./settings.ts"
import { calendar } from "./calendar/index.ts"
import { calendarLook, WEEK_PAGE } from "./calendar/now.ts"
import { mail } from "./mail/index.ts"
import { alertLoop, makeAlert, wake } from "./mail/alert.ts"
import { INBOX_PAGE, mailHeld, mailLook } from "./mail/now.ts"
import { type NowList, nowLists } from "./now.ts"
import { makeTools } from "./tools.ts"
import { type Account, faces, GOOGLE_UNCONNECTED, GoogleRefusal, name, NO_QUESTIONS, NO_REFUSALS, surface } from "./wire.ts"

export { faces, name, surface } from "./wire.ts"
export { Config } from "./settings.ts"

/** A variable's trimmed value, or `undefined`: an empty string is how a
 *  wrapper's off switch arrives, and it means not set. */
const doorOf = (vars: Record<string, string | undefined>, key: string): string | undefined => {
  const value = vars[key]
  return value === undefined || value.trim() === "" ? undefined : value.trim()
}

/** How often olai looks by itself when the setting holds nothing it can use. */
const DEFAULT_POLL_MS = 120_000

/** A refusal of the calls' own, as the procedures' declared error. */
const asRefusal = <A>(work: Effect.Effect<A, Refused>): Effect.Effect<A, GoogleRefusal> =>
  Effect.mapError(work, (refused) => new GoogleRefusal({ reason: refused.reason }))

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
  needs: [Attention, Clock, Env, LocalState, Surfaces, TransportSurface, Deliveries, Wakes, ConversationsWatch],
  config: Config,
  apply: (config: Config) => Effect.gen(function*() {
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
    /** THE SERVICES THE SETTINGS SWITCH ON: only their tools are offered and
     *  only their permissions asked for. */
    const services = servicesFor(config)
    /** The directory saved attachments go to, removed when the plugin stops. */
    const saved = yield* openSaved(environment.vars["XDG_RUNTIME_DIR"])

    const machine = makeAccount({
      clock,
      client: doorOf(environment.vars, DOOR.client),
      secret: doorOf(environment.vars, DOOR.secret),
      google,
      permissions: permissionsOf(services),
      services: services.map((service) => service.word),
      memory,
      post,
      // EVERY PUBLISH ALSO ASKS WHETHER THE CONNECTION CHANGED: what belonged
      // to the old one (labels, seen attachments, saved files, questions,
      // Now's lists) goes. The account coming, going, breaking or healing
      // moves Now's lists too.
      paint: (next) => {
        account.paint(next)
        connectionSeen(memory.current()?.connectedAt)
        standingSeen(next)
      },
      warn,
    })

    const questions = ownedCell(NO_QUESTIONS)
    const refusals = ownedCell(NO_REFUSALS)
    // THE CONVERSATIONS A QUESTION STOPPED are told when the person settles
    // it, through chat's door as this activation sees it: once the plugin
    // stops, `current()` answers nothing and nothing more is said.
    const chats = yield* ConversationsWatch
    const calls = makeGoogle({
      machine, endpoints: google, post, paint: questions.paint, report: refusals.paint,
      tell: (about, text) => Effect.asVoid(chats.current()?.say({ about, text }) ?? Effect.void),
    })
    const held = makeHeld()
    const pollMs = pollMillis(config.poll) ?? DEFAULT_POLL_MS
    // NOW'S LISTS, with the switch on: one per service that is on, read off
    // what this activation holds for the connection.
    const lists: ReadonlyArray<NowList> = config.now
      ? [
        ...(services.includes(mail)
          ? [{
            list: "mail", said: "Mail", order: 30, href: INBOX_PAGE, service: mail.label,
            look: mailLook({ google: calls, held: () => held.get("now.mail.held", mailHeld), address: () => memory.current()?.address ?? undefined }),
          }]
          : []),
        ...(services.includes(calendar)
          ? [{
            list: "calendar", said: "Calendar", order: 40, href: WEEK_PAGE, service: calendar.label,
            look: calendarLook({ google: calls, held: () => held.get("now.calendar.held", (): Met => ({ question: null })) }),
          }]
          : []),
      ]
      : []
    const now = lists.length === 0
      ? undefined
      : yield* nowLists({ attention: yield* Attention, clock, pollMs, held, account: machine.current, warn, lists })
    const connectionSeen = forgetOnChange({ initial: memory.current()?.connectedAt, held, questions: calls, saved, forgotten: now?.changed ?? Effect.void, run })
    /** The account's standing as the lists care about it: whether there is
     *  one, and whether olai is waiting out a failure. */
    const standingOf = (one: Account): string => `${one.status}:${one.retrying}`
    let standing = standingOf(machine.current())
    const standingSeen = (next: Account): void => {
      if (standingOf(next) === standing) return
      standing = standingOf(next)
      if (now !== undefined) run(now.changed)
    }

    yield* surfaces.register({
      surface,
      faces,
      tools: yield* makeTools(calls, saved, services, held),
      deps: {
        cells: {
          account: { store: account.store, connect: account.connect(machine.current) },
          questions: { store: questions.store, connect: questions.connect(calls.current) },
          refusals: { store: refusals.store, connect: refusals.connect(calls.refusals) },
        },
        procedures: {
          connect: {
            begin: ({ input }) => machine.begin(input.origin),
            disconnect: () => machine.disconnect().pipe(Effect.as({})),
          },
          question: {
            answer: ({ input }) => asRefusal(calls.answer(input.id, input.choice)).pipe(Effect.as({})),
            withdraw: ({ input }) => asRefusal(calls.withdraw(input.id)).pipe(Effect.as({})),
            dismiss: ({ input }) => asRefusal(calls.dismiss(input.id)).pipe(Effect.as({})),
          },
        },
      } satisfies ImplementSurfaceDeps<typeof surface.spec>,
    })

    yield* transport.register({ passive: true, routes: googleRoute(machine) })

    // Boot first: it offers the refresh fiber its first deadline. Both are
    // forked, so activation never waits on a network round trip.
    yield* Effect.forkScoped(machine.boot())
    yield* Effect.forkScoped(machine.refresh)

    // THE ALERT ON NEW MAIL, while Mail is on: the conversation switch's
    // declaration, and one check every `poll`, forked onto this activation so
    // a stop or a changed setting ends it.
    if (services.includes(mail)) {
      yield* (yield* Wakes).register(wake)
      const alert = makeAlert({ google: calls, memory, signedIn: () => machine.bearer() !== undefined, deliveries: yield* Deliveries, clock, warn })
      yield* Effect.forkScoped(alertLoop(alert.check, pollMs))
    }
  }),
})
