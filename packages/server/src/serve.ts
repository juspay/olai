/** Start a selected bundle without granting its rows permanent host status.
 *
 * Boot has two settling barriers. Providers first acquire their independent
 * services; only then can Surface composition publish a coherent transport
 * door. Transport consumers settle against that door before the listener opens.
 * This lets content run headless and avoids a provider/transport dependency
 * cycle. The bundle adapts product inputs; the host owns only coordination.
 * Provider withdrawals change the composed generation without restarting
 * unrelated capabilities; reverse scope order drains rows before the host.
 */
import { report as reportTransport } from "./report.ts";
import { connectionLogging } from "./connectionLogging.ts";
import { CurrentWho, whoRoute } from "./who.ts";
import { diaryRoute } from "./diary.ts";
import { checkUpgradeHeaders } from "@kolu/surface-app/upgrade-headers";
import { BUNDLE_NAMES, ROWS, configsOf, mountBundle, offersOf, provide, settled, offered, reportBundle, rowsNaming, setRow, } from "@olai/bundle/bundle";
import { bundleCurrent, bundleRank } from "@olai/bundle";
import { emitter, liveLevel } from "@olai/log";
import { ConfigurationSource, Vault as ContentRevision, Identity, openPlugins, type ToolServer, } from "@olai/plugin-api/services";
import { Deferred, Effect, Layer } from "effect";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { localStateFor } from "./localState.ts";
import { pruneGone } from "@olai/state";
import { openLoading } from "@olai/plugin-api/services";
import { watchFault } from "./fault.ts";
import { hostnameReading } from "./hostname.ts";
import { NOBODY, readingOf } from "./who.ts";
import { type Profile } from "./profiles.ts";
import { listener } from "./listener.ts";
import { advertisedFor, provideInputs, ticketsFor } from "@olai/bundle/inputs";
import { WRITE_RESERVATIONS } from "@olai/bundle/policy";
import { runtimePaths } from "./runtime-paths.ts"
import { TransportSurface } from "@olai/plugin-api/transport";
import { bind } from "./runtime.ts";
import { followConfiguration } from "./configuration.ts";
import { processPolicy } from "./process-policy.ts";
export interface ServeOptions {
    readonly profile?: Profile;
    readonly root: string;
    readonly port: number;
    readonly host: string;
    readonly addressAuthors?: { readonly host: "flag" | "default"; readonly port: "flag" | "default" };
    readonly clientDist: string | Effect.Effect<string>;
    readonly allowedOrigins: ReadonlyArray<string>;
    readonly vars?: Record<string, string | undefined>;
}
export const serve = (options: ServeOptions) => Effect.gen(function*() {
    const logging = yield* liveLevel;
    return yield* serving(options, logging).pipe(Effect.provide(logging.layer));
});
const serving = (options: ServeOptions, logging: Effect.Success<typeof liveLevel>) => Effect.gen(function* () {
    // THE STATE HOME IS SWEPT ONCE PER BOOT, and this is the first statement
    // because it is the only one in this function that nothing else waits on.
    // Every temp directory a test or a script ever served leaves
    // a record behind, and the read path can never meet one — it is only ever
    // asked about the directory being served right now, which by construction
    // exists — so the home grows a file per directory the machine has ever seen
    // and nobody is ever the one to notice. `@olai/state`'s header carries the
    // ruling this obeys, ENOENT and nothing else.
    //
    // FORKED because `pruneGone` is plain synchronous `readdirSync`/`statSync`
    // over a home whose size no serve is allowed to assume: run in line it
    // stands between the person and the bind, and run after `transports.start`
    // it stalls the event loop with a port already accepting. Forked and FIRST,
    // it lands in the boot's own idle, before there is a socket for it to hold
    // up. SCOPED rather than daemon-forked so it is this serve's fiber: a boot
    // that dies on the port two dozen statements down interrupts the walk with
    // the scope instead of leaving it running against a process that is already
    // unwinding.
    yield* Effect.forkScoped(Effect.suspend(() => {
        const count = pruneGone();
        return count > 0 ? Effect.annotateLogs(Effect.logInfo("pruned state records for directories that are gone"), { count }) : Effect.void;
    }));
    const profile = options.profile ?? "web";
    // EVERY ROW THIS BUILD HAS, read before the profile patch and before
    // the file’s row selection — which is what makes it the right list for all three of its
    // readers. `settled` below waits out MOVEMENT rather than readiness
    // (`@olai/effect-cordis`'s `settled`), so a row the patch disabled never
    // entered the registry, holds no inertia, and costs the barrier one `has`;
    // a list narrowed to enabled rows would miss declarations from inactive providers
    // beside the row patch's, and the two would drift. `openLoading` takes it
    // as the RESERVED names, so a plugin the served directory defines cannot
    // claim a bundle row's word. And `bind` walks it to build the roster, which
    // is why a disabled row is a ROW on the plugins panel with a switch under it
    // rather than an absence: `off`, `optIn` and `switched` are three different
    // sentences about a row that is not running, and a post-patch list could
    // draw none of them (`./runtime.test.ts`, "every plugin the build has is on
    // the roster, running or not").
    const built = BUNDLE_NAMES;
    const onChange = { run: (): void => { } };
    const token = randomBytes(24).toString("hex");
    let addressPort = options.port;
    let ownPolicy = processPolicy(undefined, () => {});
    const warned = new Set<string>();
    /**
     * THE CYCLE BROKEN, and this box is the break.
     *
     * A session ticket is minted off the MCP row's `ticketMint`, which is offered
     * on `plugins.host` — so tickets need the host. And the host is opened with
     * a `ticketFor` door already in its config, because `Tools.ticket` is a
     * service every plugin reads through and core will not hand one out later —
     * so the host needs the ticket door. `ticketsFor(plugins.host)` cannot be
     * spelled before the line that mints the host, and `openPlugins` cannot be
     * spelled after it. The closure handed down captures the BINDING rather than
     * a value, so it reads whatever this box holds at CALL time, and the
     * assignment below lands before the first row is mounted.
     *
     * `?? null` IS NOT A GUARD, it is the answer. `Tools.ticket` already
     * answers `NO_TICKET` for a serve with no MCP face, and its one caller
     * refuses to seat a session on an absent credential rather than inventing one
     * (`@olai/plugin-api`'s `PluginsConfig.ticketFor`). A ticket asked for while
     * this box is still `undefined` therefore gets the same answer as a ticket
     * asked for on `olai surface` or on any headless serve — never a fabricated
     * bearer onto nothing, and never a boot that has to be ordered around the
     * question. `ticketsFor` itself is late-bound a second time, per call, so a
     * departed MCP provider leaves no old issuer installed (`@olai/bundle`'s
     * `inputs.ts`).
     */
    let issueTicket: ReturnType<typeof ticketsFor> | undefined;
    // Resolve display ownership after composition; absence means no catalogue.
    let readAdvertised: ReturnType<typeof advertisedFor> | undefined;
    const served = resolve(options.root);
    yield* Effect.annotateLogsScoped({ root: served });
    const say = yield* emitter;
    // Tool users may be acquired before a port exists. Their Deferred is
    // fulfilled only after a listener actually starts; a transport-free bundle
    // does not invent an address or report tool connectivity it never acquired.
    const toolsReady = yield* Deferred.make<ToolServer>();
    // THE FIVE STEPS THAT FOLLOW ARE ONE ORDER, and each is here because of the
    // one above it rather than because of a preference.
    //
    // `openPlugins` mints the host and stands core's own doors behind it — the
    // environment, the clock, the tool address, the ticket seam, the per-plugin
    // local-state chain. Nothing below has a host to name until it returns.
    //
    // `provideInputs` puts `VaultBoot` — the served root and the machine-local
    // path calculations — behind its key BEFORE any row exists, because the
    // vault row's `apply` reads it to open the directory. Provided after the
    // mount instead, that row would mount `waiting` on `vault.boot`, come back
    // a settle later, and every row that names `Vault`, `Ops` or `Directory`
    // would be a turn behind it for no reason a reader could find.
    //
    // Prepare the default reader profile first. The configuration follower
    // applies file policy before enabling the remaining rows.
    //
    // `openLoading` provides `HostLoading`, which is how a row publishes a
    // CATALOG of plugins it loads itself — the served directory's own
    // definitions (`olai-plugin-vault-plugins`). It takes `built` as the
    // reserved names and `plugins.serviceKeys` / `browserKeys` as the metadata
    // a catalog is described against, so it needs both of the two above it.
    //
    // `reportBundle(plugins.host, loading.names())` is last because it is ONE
    // reading over ONE host: a bundle row and a plugin the vault defines are
    // the same kind of thing in the same registry, and `loading.names()` is
    // empty until the catalogs have been described. Two readings on two clocks
    // is exactly the defect that made a definition's word stick at whatever it
    // was when it mounted (`@olai/bundle`'s `reportBundle`).
    const machine = hostnameReading();
    const theMachine = machine.value;
    const plugins = yield* openPlugins({
        vars: options.vars ?? process.env,
        now: () => new Date().toISOString(),
        machine: theMachine,
        tools: toolsReady,
      advertisedFor: (server, tool) => readAdvertised?.(server, tool) ?? null,
      ticketFor: (...args) => issueTicket?.(...args) ?? null,
        rank: bundleRank,
        current: bundleCurrent,
        localStateFor: (plugin) => localStateFor(plugin, served, (line) => say(Effect.logWarning(line))),
        changed: () => onChange.run(),
    });
    issueTicket = ticketsFor(plugins.host);
    readAdvertised = advertisedFor(plugins.host);
    yield* provideInputs(plugins.host, { root: served, runtime: runtimePaths });
    yield* mountBundle(plugins.host, [], profile, true);
    const loading = yield* openLoading(plugins.host, built, () => onChange.run(), { services: plugins.serviceKeys, browserServices: plugins.browserKeys });
    const policy = yield* followConfiguration(plugins.host, () => onChange.run(), () => [plugins.offers().get(ContentRevision.cordis), plugins.offers().get(ConfigurationSource.cordis)], publication => {
      ownPolicy = processPolicy(publication, line => {
        if (!warned.has(line)) { warned.add(line); say(Effect.logWarning(line)); }
      });
      logging.set(ownPolicy.config["log-level"]);
      logging.setFormat(ownPolicy.config["log-format"]);
    }, profile);
    yield* policy.ready;
    let report = yield* reportBundle(plugins.host, loading.names());
    const switched = new Set<string>();
    const flipped = (id: string, enabled: boolean) => Effect.gen(function* () {
        const found = yield* setRow(plugins.host, id, enabled);
        report = yield* reportBundle(plugins.host, loading.names());
        if (found) {
            if (enabled)
                switched.delete(id);
            else
                switched.add(id);
        }
        return found;
    });
    const currentIdentity = (): Identity => (offered(plugins.host, Identity) as Identity | undefined) ?? NOBODY;
    // HOW MANY TIMES THE SIGN-IN PROVIDER HAS BEEN OFFERED — the roster's
    // `upgrade` (juspay/olai#766). A socket keeps what its upgrade resolved —
    // the trusted sign-in headers the provider named, and the person it made
    // of them — for its life (`upgradeHeaders` below). The provider's own
    // settings decide that person too, without touching the header list, and
    // an edit to them restarts the row, which offers the service again. So a
    // tab must replace its connection when the provider is offered again or
    // withdrawn, as it must when a plugin serving a surface is mounted again
    // (`@olai/web`'s `refreshesConnection`). Read whenever the roster is
    // published, which a plugin change always does once it has settled.
    const signings = offersOf(plugins.host, Identity);
    const who = readingOf(currentIdentity);
    // First barrier: independent providers have either acquired their services
    // or reported why they cannot. Transport rows may still wait for the door
    // below; waiting is a real state, not successful browser activation.
    //
    // IT WAITS OUT MOVEMENT, NOT READINESS, which is what makes it safe to name
    // `built` — every row the build has — rather than the ones that are going to
    // run. A fiber genuinely `PENDING` on a key nothing in this build offers
    // holds no inertia at all, so it settles at once and stays `waiting`; a row
    // the patch disabled never entered the registry and there is nothing to
    // wait on. What the barrier buys is the case a bundle whose own rows stand
    // behind each other's doors creates: one row provides while it applies, and
    // every row that named that key is woken a whole turn later. Without it the
    // report taken on the next line calls a running row `waiting` until
    // something else republishes, and the roster a first tab reads is the
    // bundle mid-assembly (`@olai/effect-cordis`'s `settled` argues the loop).
    yield* settled(plugins.host, built);
    report = yield* reportBundle(plugins.host, loading.names());
    const startedAt = new Date(Date.now() - process.uptime() * 1000).toISOString();
    const wired = yield* bind({
        hostname: theMachine,
        startedAt,
        plugins: {
            plugins,
            onChange,
            built,
            instance: () => ({ host: options.host, port: addressPort,
              hostAuthor: options.addressAuthors?.host ?? "process", portAuthor: options.addressAuthors?.port ?? "process", policy: ownPolicy.values, ...(ownPolicy.node === undefined ? {} : { configurationNode: ownPolicy.node }),
              hostname: theMachine, hostnameAuthor: machine.author, origins: options.allowedOrigins, bearer: { set: token.length > 0 } }),
            offByDefault: ROWS.filter((row) => row.disabled).map((row) => row.id),
            browserOnly: ROWS.filter((row) => row.browserOnly).map((row) => row.id),
            report: () => report,
            names: () => rowsNaming(plugins.host),
            configs: () => configsOf(plugins.host),
            configuration: policy.current,
            configurationDefaults: policy.defaults,
            environment: policy.environment,
            persistent: policy.persistent,
            configure: policy.configure,
            set: (id, enabled) => policy.set(id, enabled, () => flipped(id, enabled)),
            reread: Effect.gen(function* () {
                report = yield* reportBundle(plugins.host, loading.names());
            }),
            switched: () => switched,
            catalogs: loading.catalogs,
            upgrade: signings,
        },
    });
    // Observe fatal runtime exits before publishing a listener: `watchFault`
    // has to be holding `wired.bound.done` before anything can close it, or the
    // one settle that matters happens with nobody reading.
    //
    // FOUR FINALIZERS CLOSE THIS SERVE, AND THEY ARE NOT ALL WRITTEN HERE.
    // Effect runs a scope's finalizers in REVERSE registration order (`Scope`'s
    // own doc worked example: three registered, three run last-first), so the
    // shutdown order is the reverse of the reading order and the last two are
    // twenty and thirty lines below. In the order they actually RUN:
    //
    //   1. `runtime.stopped` — registered LAST, so it runs FIRST, and that is
    //      the whole of its job. It says we are no longer meant to be serving,
    //      which is what turns every settle after it from news into an ordinary
    //      shutdown. Registered anywhere earlier it would run after something
    //      had already closed the surface runtime, and a Ctrl+C would print
    //      `surface runtime faulted — unrecoverable` over the real reason
    //      (`./fault.ts` carries the argument; `./serve.test.ts`'s "a listen
    //      failure is reported as itself, not as a faulted runtime" holds it).
    //   2. `transports.stop` — the port goes first among the real teardowns:
    //      sockets are dropped rather than waited on, because a websocket or an
    //      HTTP keep-alive outliving a tab's last visible activity would keep a
    //      stopped process holding the directory lock (`./listener.ts`).
    //   3. `plugins.close` — the rows drain. Each dispose unwinds that row's
    //      registrations and rings `onChange`, which is still `./runtime.ts`'s
    //      `notifyChange` at this point, so a departing sibling is actually
    //      dropped from the composed generation rather than left mounted over a
    //      closed host. The `TransportSurface` provision withdraws between this
    //      and the step above, on its own `provide` finalizer.
    //   4. `wired.bound.close()` — the composed Surface last, after the
    //      providers whose handlers it serves. Closing it first would retract
    //      every sibling's ctx and wire face out from under a row that is still
    //      running its own teardown through them.
    //
    // Each of the four keeps a failed or hanging teardown as a failure on its
    // own scope rather than swallowing it.
    const runtime = yield* watchFault(wired.bound);
    yield* Effect.addFinalizer(() => Effect.promise(() => wired.bound.close()));
    yield* Effect.addFinalizer(() => plugins.close);
    // Stop the root's patch worker before row withdrawal starts. The reader's
    // offer then disappears without scheduling reconcile work during teardown.
    yield* Effect.addFinalizer(() => policy.close);
    const transports = yield* listener({ host: options.host, port: options.port });
    // WHERE A TAB'S CONNECTION DIARY LANDS, core's own and on the serve's scope
    // rather than on the `ws` row's: the diary matters most exactly when the
    // tab's socket cannot open, and that includes the row being off. Passive,
    // so it never opens a port on its own (`./diary.ts`).
    yield* transports.register({ passive: true, routes: diaryRoute({ allowedOrigins: options.allowedOrigins, say, now: Date.now }) });
    // Handlers and exposure are read at each connection, not captured at boot:
    // a capability switch must revoke old authority and affect the next dial.
    // No notebook schema is needed to publish this transport description.
    //
    // AFTER THE LISTENER AND BEFORE THE SECOND BARRIER, and both halves of that
    // are the door's own shape. It carries `transports.register`, so the shared
    // port has to exist before there is a door to hand out; and a transport row
    // is `waiting` on `transport-surface` until it can register, so the barrier
    // below — whose whole claim is that transports have registered their actual
    // routes — would settle on a bundle that had never been given the chance.
    // Nothing is bound by publishing it: the listener accumulates entries
    // without opening a port until `start`, which is what lets a transport-free
    // profile compose the same door and never become a network server.
    //
    // Publishing it before the generation has settled is safe because what
    // crosses is a READER and not a snapshot — `live()` and `agent()` are
    // thunks over `wired.bound`, re-read at each accept, and kolu's
    // `restrictServedGeneration` takes the triple as one generation per socket.
    yield* provide(plugins.host, TransportSurface, () => ({
        register: transports.register,
        live: () => ({ group: wired.bound.group, handlers: wired.bound.handlers, expose: wired.faces.browser }),
        // Who is asking, and the serve's own logging with the connection named
        // on every line: kolu builds a connection's RPC server on Effect's
        // default runtime, so this is the only way its lines reach our sinks.
        services: (connection) => Layer.merge(
          Layer.succeed(CurrentWho)(who(connection.headers)),
          connectionLogging(connection, logging.layer, { root: served }),
        ),
        routes: whoRoute(who),
        upgradeHeaders: () => currentIdentity().headers,
        allowedOrigins: options.allowedOrigins,
        report: (event) => reportTransport(event, say),
        who,
        clientDist: typeof options.clientDist === "string" ? Effect.succeed(options.clientDist) : options.clientDist,
        browserBoot: () => ROWS.filter((row) => row.browserOnly && report.get(row.id)?.state === "running").map((row) => row.id),
        hostname: theMachine,
        token,
        agent: () => ({ group: wired.bound.group, handlers: wired.bound.handlers, expose: wired.faces.agent, writes: wired.bound.writes }),
        // `resources ?? {}` because MOST ROWS PUBLISH NONE — a row whose whole
        // agent face is verbs has nothing addressable, and the empty map is
        // what `siblingsOf` reads to leave it out of the bundle. Dropping this
        // line is not a missing resource but an empty bundle:
        // `serveSurfaceAsMcp` would be handed no siblings and the served face
        // would publish no `surface://` URI at all.
        agentRows: () => wired.bound.rows.map(row => ({ name: row.name, surface: row.surface, resources: row.resources ?? {}, tools: row.tools ?? [], charter: row.charter })),
        agentRosterMoved: wired.bound.rosterMoved,
        writeReservations: WRITE_RESERVATIONS,
    }));
    // Shutdown step 2 of the four the paragraph above orders — registered here,
    // after the door the rows register their routes through, so it runs before
    // the rows that hold those routes drain.
    yield* Effect.addFinalizer(() => transports.stop);
    // Second barrier: transports have registered their actual routes. The
    // listener chooses whether a port is needed; passive media routes alone
    // must not turn a headless, transport-free selection into a network server.
    yield* settled(plugins.host, built);
    report = yield* reportBundle(plugins.host, loading.names());
    onChange.run();
    // THE OPERATOR'S TYPO STOPS THE BOOT RATHER THAN EVERY SOCKET. The trusted
    // upgrade-header names are the identity row's, read live off whatever row
    // offered `Identity` — so the list only exists after the barrier above, and
    // it is spent HERE, one statement before the port opens, on the framework's
    // own grammar check. The ws row runs the same `checkUpgradeHeaders` at every
    // accept and can only narrate a refusal and serve that connection with NO
    // named headers, because one row's defect must not take the wire down for
    // every other tenant of it (`@olai/plugin-api`'s `Identity`). That is the
    // right answer for a list that went bad mid-serve and the wrong one for a
    // serve that came up with a list nothing can ever serve: an
    // a trusted identity header an operator misspelled would then read as a
    // server that starts, accepts, and quietly attributes every request to
    // nobody.
    //
    // A SYNC EFFECT because the check THROWS rather than failing — a bad header
    // name is the app's own defect, not a condition of the machine, and kolu
    // refuses it that way on purpose so a consumer's `EADDRINUSE` policy cannot
    // retry it forever against something no port can fix.
    //
    // AND THE FAULT MUST AWAIT `runtime.stopped` FIRST, which is the same clause
    // `transports.start` carries on the next line and for the same reason: the
    // finalizer that flips it has not been registered yet at this point in the
    // scope, so unwinding from here runs `plugins.close` and
    // `wired.bound.close()` with `watchFault` still believing we are serving.
    // Closing the composed runtime settles its `done`, `watchFault` reads that
    // as a fault, and the honest failure — the misspelled header, or `cannot
    // listen on 127.0.0.1:7714` — is buried under `surface runtime faulted`
    // (`./fault.ts`; `./serve.test.ts` holds it against a real socket).
    yield* Effect.onError(Effect.sync(() => checkUpgradeHeaders(currentIdentity().headers)), () => runtime.stopped);
    const url = yield* Effect.onError(transports.start, () => runtime.stopped);
    if (url) addressPort = Number(new URL(url).port || "80");
    onChange.run();
    // Shutdown step 1 of the four ordered above — registered last so it runs
    // first, and only once the two statements that need the `onError` clause
    // are behind us.
    yield* Effect.addFinalizer(() => runtime.stopped);
    if (url && !LOOPBACK.has(options.host)) {
        yield* Effect.annotateLogs(Effect.logWarning("bound off loopback — the surface is unauthenticated, so anyone who can reach this port can read every outline here, and edit them"), { host: options.host });
    }
    if (url)
        yield* Deferred.succeed(toolsReady, toolServerAt(url, token));
    return runtime.faulted;
});
const LOOPBACK: ReadonlySet<string> = new Set(["127.0.0.1", "localhost", "::1"]);

/** THE TWO ADDRESSES A CHAT IS HANDED, in one place. Both literals are held
 *  against the route's own constants by `./mcp/route.test.ts`; `/mcp` is the
 *  ordinary door and `/mcp/jointless` the spelling an engine asking for it is
 *  handed (`@olai/plugin-api/services`'s `Registering.toolNames`). */
export const toolServerAt = (url: string, token: string): ToolServer => ({
    name: "olai",
    url: `${url}/mcp`,
    jointless: `${url}/mcp/jointless`,
    token,
});
