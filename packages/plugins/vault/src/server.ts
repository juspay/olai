/**
 * The vault is the lifetime of a served directory: its exclusive claim, store,
 * write gate and revision publisher are acquired and released by this row.
 *
 * The lock comes first. Opening the store starts its watcher; doing that before
 * claiming the directory would let a losing process observe and potentially
 * write a vault it does not own. openDirectory keeps that ordering structural.
 * A failed claim, or a path that is not a directory, fails this fiber and offers
 * no doors. The transports depend on TransportSurface instead of Vault, so the
 * panel can show that failure and a person can retry after freeing the path.
 *
 * The bundle is mounted before VaultSettings is provided. Kinds is a host
 * registry, and the complete vocabulary includes declarations from disabled
 * rows as well as a live lookup of active contributions. Reading it before the
 * bundle's modules are known would misjudge a legal property declaration. This
 * late settings door expresses that dependency without making apply wait for
 * work that mountBundle must precede. Tenants wait on our offers in turn.
 *
 * The format is row config: the row id used to mint new outlines. Files
 * already present are decoded by their own claims. An absent minting row
 * refuses a create without preventing the vault from serving other files.
 *
 * The gate is acquired after the store and on this same scope. It owns its
 * caches and count of accepted writes. Scope teardown withdraws the offers and
 * drains dependent plugins before releasing our resources; the gate's release
 * then refuses fresh calls through retained handles and waits for accepted
 * writes. Only after it finishes can the store watcher and lock be released.
 * No root-owned gate or write-draining callback survives the row. Ledger and
 * search are read per call because those provider rows can change independently.
 * They are optional views in settings rather than required injects: git itself
 * needs Vault, so requiring its Ledger here would make an activation cycle.
 *
 * Turning this row off clears core's served collections and stops tenants that
 * need Vault or Ops. The panel explains that cost and remains available. On
 * return, a new store, gate and publisher are acquired from disk. The publisher
 * establishes its first reading before offering Vault; subscription replay and
 * later publications are ordered together, so a late tenant cannot see an old
 * revision after a newer one. These are registrations and lifetimes we can undo;
 * a write already accepted is an emission and must finish, not be rolled back.
 */
import { codecFor } from "@olai/ops"
import { emitter } from "@olai/log"
import { definePlugin } from "@olai/plugin-api"
import { ConfigurationWatch, Directory, Kinds, Offers, Ops, opsEvents, Vault, VaultSettings, vaultEvents } from "@olai/plugin-api/services"
import { make as makeOps, type VaultSettings as Settings } from "@olai/ops"
import { NodeServices } from "@effect/platform-node"
import { Deferred, Effect, PubSub, Stream } from "effect"
import { opsDoor } from "./ops-door.ts"
import { openDirectory } from "./directory.ts"
import { Config } from "./format.ts"
import { heardBy } from "./heard.ts"

import { name } from "./index.ts"
export { name } from "./index.ts"
export { Config } from "./format.ts"

export default definePlugin({
  name,
  needs: [Kinds, Offers, VaultSettings, ConfigurationWatch],
  config: Config,
  /**
   * A SETTINGS EDIT DOES NOT TAKE THE STORE WITH IT. `format` names the row used
   * to mint new outlines and nothing the store serves; restarting this fiber
   * would withdraw `Directory`, `Ops` and `Vault`, unload every row that stands
   * on them and — in the browser — throw away every conversation and outline
   * already drawn. So the row follows the settings file itself, as git, kolu
   * and mail do, and hands the new name to the two places that read it.
   */
  configUpdates: "live",
  apply: (config: Config) => Effect.gen(function*() {
    const settings = (yield* VaultSettings) as Settings
    const offers = yield* Offers
    /** The row `format` names, kept current by the watch below. Seeded from the
     *  reader's reading because a live row is handed the schema's default at
     *  apply, not the file's value. */
    const watch = yield* ConfigurationWatch
    let format = (watch.current()?.rows.get(name)?.config as Partial<Config> | undefined)?.format ?? config.format
    /** THE NAME IN FORCE, and the event that says it moved. The replay is what
     *  makes a late reader see the value that stands; the watch below publishes
     *  after it has assigned, so a reader of `changes` reads the new name. */
    const liveFormat = yield* Effect.acquireRelease(
      PubSub.unbounded<string>({ replay: 1 }),
      PubSub.shutdown,
    )
    yield* PubSub.publish(liveFormat, format)
    yield* Effect.forkScoped(Stream.runForEach(watch.changes, (reading) => Effect.suspend(() => {
      const live = (reading?.rows.get(name)?.config as Partial<Config> | undefined)?.format
      if (live === undefined || live === format) return Effect.void
      format = live
      return PubSub.publish(liveFormat, live).pipe(Effect.asVoid)
    })))
    yield* offers.own("outline-row", () => ({ current: () => format, changes: Stream.fromPubSub(liveFormat) }))
    const say = yield* emitter
    const directory = yield* openDirectory(settings.root, codecFor(settings.kinds, settings.claims, heardBy(say)), settings.runtime)
    const refusals = opsEvents()
    const gate = yield* Effect.acquireRelease(
      Effect.sync(() => makeOps({
        ...directory,
        kinds: settings.kinds,
        claims: settings.claims,
        // A LIVE name, so a new outline is minted with the row the settings
        // file names now rather than the one it named when this gate opened.
        get format() { return format },
        ledger: settings.ledger,
        search: settings.search,
        onRefusal: (request, failure, writer) => refusals.tell({ op: request.op, failure, writer }),
      })),
      (gate) => gate.close,
    )
    const events = vaultEvents(directory.root)
    const first = yield* Deferred.make<void>()
    yield* Effect.forkScoped(Stream.runForEach(directory.store.reads, ({ snapshot }) =>
      Effect.andThen(snapshot === null ? events.quiet : events.published(snapshot), Deferred.succeed(first, undefined))))
    yield* Deferred.await(first)
    yield* offers.offer(Directory, () => directory)
    yield* offers.offer(Ops, (plugin) => opsDoor(gate, refusals.listen(plugin)))
    yield* offers.offer(Vault, events.door)
  }).pipe(Effect.provide(NodeServices.layer), Effect.tapCause((cause) => Effect.logError("vault failed to start", cause)), Effect.orDie),
})

import fileAccess from "./file-access.ts"
import { setup, revalidation } from "./setup.ts"
import http from "./http.ts"
export const components = { "file-access": fileAccess, setup, revalidation, http }

/** Static sibling metadata matches the browser-owned client. Agent grants
 * belong to the standalone aliases registered by this activation, so copying
 * them here would advertise a second set of namespaced agent tools. */
import { faces as standaloneFaces } from "./file-surface.ts"
const siblingFaces = { browser: standaloneFaces.browser }
export { siblingFaces as faces }
export { surface } from "./file-surface.ts"
