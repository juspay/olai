/** Real capability rows over an explicitly supplied test vault. Store fault
 * injection stays below the rows; their handlers and subscriptions are real. */
import { selectFixtureRows } from "@olai/bundle/testlib"
import { mountBundle, provide, settled } from "@olai/bundle/bundle"
import { openPlugins, Directory, FileKinds, VaultSettings, Ops, Vault, VaultViews, vaultEvents, opsEvents, mountPlugin, rowReport, openLoading } from "@olai/plugin-api/services"
import type { Plugins } from "@olai/plugin-api/services"
import type { Ops as Gate, Store } from "@olai/ops"
import { Deferred, Effect, Stream } from "effect"
import { fileAccess, openViews, OutlineRow } from "olai-plugin-vault/testlib"
import type { PluginRuntime } from "./runtime.ts"

export const CONTENT_ROWS = ["outline-olai", "hypertext", "csv", "image", "pdf", "outlines", "markdown", "files", "pins", "capture", "trash"] as const
export const runtimeFor = (plugins: Plugins, built: ReadonlyArray<string>, onChange = {run: () => {}}) => Effect.gen(function*() {
  const reports = yield* rowReport(plugins.host,built)
  return {
    plugins: {...plugins, changes: Stream.empty}, onChange, built,
    report: () => reports,
    names: () => new Map(), configs: () => new Map(), set: () => Effect.succeed(false),
    reread: Effect.void, switched: () => new Set(),
  } satisfies PluginRuntime
})

export const capabilitiesOver = (store: Store, gate: Gate, root: string, options: {readonly definitions?: boolean; readonly rows?: ReadonlyArray<string>} = {}) => Effect.gen(function*() {
  const onChange = {run: () => {}}
  const plugins = yield* openPlugins({vars:{},now:()=>"",changed:()=>onChange.run()})
  const content = options.rows ?? CONTENT_ROWS
  const rows = options.definitions ? [...content, "vault-plugins"] : content
  yield* openLoading(plugins.host, rows, () => onChange.run(), {services: plugins.serviceKeys, browserServices: plugins.browserKeys})
  const events = vaultEvents(root)
  const refusals = opsEvents()
  const first = yield* Deferred.make<void>()
  yield* Effect.forkScoped(Stream.runForEach(store.reads, ({snapshot}) => Effect.andThen(
    snapshot === null ? events.quiet : events.published(snapshot), Deferred.succeed(first,undefined))))
  yield* Deferred.await(first)
  yield* provide(plugins.host, Directory, () => ({root,store}))
  yield* provide(plugins.host, Ops, plugin => ({
    gate, reading: Effect.catch(gate.read,()=>Effect.succeed(null)),
    page: request => gate.page(request as import("@olai/format").PageRequest),
    prop: write => Effect.asVoid(gate.run({op:"prop",id:write.node,key:write.key,value:write.value},"web")),
    document: file => Effect.asVoid(gate.run({op:"create-doc",file},"web")),
    refused: refusals.listen(plugin),
  }))
  /**
   * THE VAULT ROW'S OTHER DOOR, stood in for the way `Vault` above is.
   *
   * Git and search register their ledger and matcher through `VaultViews`, so
   * a fixture that hands out `Vault` without mounting the vault row has to hand
   * out this one too or those rows wait forever. The registrations go NOWHERE
   * on purpose: the `gate` this fixture was made with has no ledger and no
   * matcher, which is the whole of what keeps the refusals below saying what a
   * serve without those providers says.
   */
  yield* provide(plugins.host, VaultViews, () => ({ ledger: () => Effect.void, search: () => Effect.void }))
  const views = openViews()
  yield* provide(plugins.host, FileKinds, views.fileKinds.provision)
  yield* provide(plugins.host, VaultSettings, () => ({
    root, runtime: null, kinds: null, ledger: views.ledger, search: views.search,
    claims: { get current() { return views.fileKinds.current() } },
  }))
  yield* provide(plugins.host, OutlineRow, () => ({ current: () => "outline-olai", changes: Stream.empty }))
  yield* provide(plugins.host, Vault, events.door)
  yield* mountPlugin(plugins.host,fileAccess)
  yield* mountBundle(plugins.host,selectFixtureRows(rows),"surface")
  yield* settled(plugins.host,rows)
  // THE BENCH'S BUILD: the rows it mounted, and `file-access`, which it mounts
  // as a plugin of its own above. In a serve that is a component of the vault
  // row, so it is the build's; a sibling whose name is not in this list is
  // taken to be from outside the build, and its agent grants are held to its
  // `writes` (`./composition.ts`'s `mount`), which would refuse it here.
  return yield* runtimeFor(plugins,[...rows, fileAccess.name],onChange)
})
