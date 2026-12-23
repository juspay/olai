/**
 * THE SERVICES A SERVER HALF NAMES — the whole of what core offers a plugin,
 * and the door a plugin's `./server` opens.
 *
 * ## What a plugin is now, in one breath
 *
 * ```ts
 * export default definePlugin({
 *   name,
 *   needs: [Clock, Deliveries, Env, Kinds, SessionStart, Surfaces, Vault, Wakes],
 *   apply: Effect.gen(function*() {
 *     const kinds = yield* Kinds
 *     for (const kind of ours) yield* kinds.register(kind)
 *   }),
 * })
 * ```
 *
 * `needs` is the list; the `R` of `apply` is computed from the SAME list, so a
 * plugin that yields a tag it did not name is a `tsc` error at its own
 * `definePlugin` call. `register` returns an Effect whose undo is a finalizer on
 * the plugin's `Scope`, so unloading the plugin takes the registration with it
 * and nothing on either side of the wall remembers to say so. Nobody calls
 * `ctx.effect`, and nothing here imports `cordis` — `@olai/effect-cordis` is the
 * one package that does.
 *
 * ## What replaced what
 *
 * It was `PluginServices`: one blob of seven fields, built per plugin by the
 * composition root and pushed in whole, so every plugin received everything
 * whether or not it had any use for it. Then it was ten `Service`
 * classes, which fixed the blob and left two runtimes meeting in the open —
 * `Effect.promise` around the mount, `ring(Effect.logWarning(line))` callbacks
 * back out of every service, and plugin bodies that were plain TypeScript
 * reaching into Effect by hand. Each of those was an escape hatch and each new
 * plugin copied them.
 *
 * Three things fall out of the tags, and none of them is a convenience:
 *
 *   - **A plugin that does not name `Deliveries` never sees it.** The runtime
 *     holds the fiber PENDING until every named service exists, unloads it when
 *     one leaves, and re-applies it when one returns. The compiler holds the
 *     same line one step earlier.
 *   - **The per-plugin STAMP is not threaded and cannot be spelled.** A keyed
 *     service is a {@link Provision} — a function from the plugin's word to that
 *     plugin's own view of it — and the facade calls it once, with the name it
 *     read off the fiber. So `deliveries.deliver(...)` has no parameter for
 *     "who", and there is no arm of this file where one could be added.
 *   - **A registration carries its own undo.** Every `register` here is an
 *     `Effect.acquireRelease` on the calling plugin's scope, so a plugin whose
 *     `apply` died before it reached one installed nothing at all, and one that
 *     unloads unregisters exactly what it registered, in reverse.
 *
 * ## `log` is gone, and its absence is the phase
 *
 * There was a `Log` service with a `say` and a `warn`, wired by the composition
 * root to `ring(Effect.logDebug(line))` and `ring(Effect.logWarning(line))` — an
 * Effect run from a callback, per line, because the plugin had no fiber to emit
 * from. A plugin's `apply` IS a fiber now, so `Effect.logDebug` and
 * `Effect.logWarning` are what a plugin says its lines with, and they arrive
 * with the level the operator asked for, the annotations the serve set and the
 * span it was inside. WHICH LEVEL a sentence goes at is still the plugin's
 * decision and still the same one: routine narration at debug, because on a
 * machine that is not running the tool it is a line every few seconds and it is
 * not news; what the OWNER must read at warning, because the default console
 * level is `info`.
 *
 * ## What is NOT here
 *
 * No browser face, and the door's whole discipline is that: this module names
 * `@olai/effect-cordis`, `effect` and `./contract.ts`, so a process that renders
 * nothing can reach it. `./plugin.ts` — what a browser half is written against —
 * returns `JSX.Element` from every field and is deliberately on the other side
 * of the package.
 *
 * No `intercept` on the vault, either, and that is a phase and not an oversight:
 * node-agent scopes arrive with a credential, not with interception metadata
 * on {@link Vault}.
 */

import type { Leg, Registering as ProtocolRegistering } from "@kolu/acp/engine"
import {
  broadcast,
  contained,
  type Host,
  openHost,
  gate,
  offered as readOffered,
  hostChanges,
  closeHost,
  offer,
  OfferConflict,
  provide,
  type Provision,
  registry,
  roster,
  serviceChanges,
  serviceTag,
  type ServiceKey,
} from "@olai/effect-cordis"
import type { AgentItem } from "@olai/format"
import type { Ops as Gate } from "@olai/ops"
import { ConfigurationSource, ConfigurationWatch } from "./configuration.ts"
export { ConfigurationSource, ConfigurationWatch } from "./configuration.ts"
import { Deferred, Effect, Exit, Fiber, Scope, Semaphore, Queue, Stream } from "effect"

import { ownedKey, ownService, type OwnServices } from "./owned.ts"
import {
  type ConversationSeen,
  type Deliveries as DeliveryDoor,
  type Forbidden,
  kindWordOf,
  type MintedTicket,
  NO_TICKET,
  NOWHERE_TO_WRITE,
  type Probed,
  type PropKind,
  type PropWrite,
  type Refusal,
  type Refused,
  type Wake,
} from "./contract.ts"

/** WHAT A PLUGIN IS WRITTEN WITH, re-exported so a server half opens ONE door —
 *  {@link ./runtime.ts}, which is the same list `./index.ts` hands the browser
 *  half and which argues there why it is one list. */
export * from "./runtime.ts"

/**
 * WHAT THE PROCESS CAN SEE, plus the one seam a test fills.
 *
 * `vars` is what a plugin's rendezvous is decided from — `$PADI_SOCKET`,
 * `$OLAI_REPOS_DIR` — read here so a composition root is the one place a real
 * environment is reached for. A plugin that read `process.env` itself would be a
 * plugin a test cannot drive.
 *
 * `dial` is THE INJECTABLE, for a test: a fake padi, a fake coordinator,
 * whatever the calling plugin talks to. `unknown`, and the honesty of that is
 * the point rather than a gap — core cannot type a plugin's own test double
 * without learning what the plugin talks to, which is the one thing this whole
 * arrangement exists to prevent. It travels opaque and is narrowed by the
 * plugin, once, at its own edge.
 *
 * IT IS A VALUE AND NOT A LOOKUP, which is the stamp doing its job: the root
 * used to close over `dials[plugin.name]` and then a service read
 * `this.ctx.fiber.name` off a shadow. The provision resolves it once, from the
 * word the registry bound the fiber under, so a plugin cannot ask for another's
 * double by spelling its name — there is no name to spell. A fiber with no entry
 * gets `undefined`, which is every real serve.
 */
export interface Env {
  readonly vars: Record<string, string | undefined>
  readonly dial: unknown
}
export const Env = serviceTag<Env>("env")

/**
 * ## `HostServices` IS GONE, and the absence is the phase
 *
 * There was a capability here whose whole shape was *give me whatever stands
 * behind this key* — `current: <A>(key: ServiceKey<A>) => A | undefined`, over
 * the host, for any key. Two rows named it: the MCP row spent it on `Directory`,
 * `Ops` and `Ledger`, and the vault row's settings on `Ledger` and `Search`.
 * None of those five dependencies was DECLARED anywhere, so the graph a person
 * reads — a row's `needs`, `plugins.inspect`, the panel's sentence about what
 * would go `waiting` if this row were turned off — said one thing while the
 * code did another (the Cordis audit's §5).
 *
 * ## A COMPONENT IS THE WRONG REPAIR, and the reason cost a CI run
 *
 * The obvious answer is a component per optional key: the runtime holds it
 * `waiting` while its provider is absent, says which key on the panel, and
 * unwinds it when the provider leaves. It is wrong, and the paragraph is here
 * because nothing else on this page would tell you why: a row's report FOLDS
 * its components, so a component waiting for a provider that will never arrive
 * makes the whole ROW read `waiting` — and `@olai/server`'s runtime reports a
 * row as `running` only when it does not. A vault short of git would have
 * stopped being loaded by the tab at all. A component is for a half that is
 * *optional to have*; it is not for a provider that is *optional to exist*.
 *
 * ## What replaced it is two shapes, and both are declared
 *
 * The PROVIDER REGISTERS, wherever the arrow can be turned around:
 * {@link VaultViews} is a door the vault stands behind, and git and search tell
 * it about their {@link Ledger} and {@link Search}. Both already name
 * {@link Vault}, so neither gains a wait, the edge is in the graph at the end
 * that can carry it, and the registration is a finalizer on the PROVIDER's
 * scope. It is the shape {@link Kinds.register}, {@link Surfaces.register} and
 * {@link Wakes.register} already have.
 *
 * ...and a NARROW BROKER where it cannot: {@link Served} carries the served
 * directory and its write gate for MCP, which must stand up with no vault at
 * all and cannot invert (a vault registering its gate with the transport would
 * be the directory knowing what an MCP endpoint is). What makes that legitimate
 * where `HostServices` was not is that it is CLOSED — two readings, named in
 * the type, about one provider — rather than a lookup over every key there is.
 *
 * The fifth reach was DEAD: `bindAgent` took a `ledger` predicate the lookup
 * answered and no line in that package ever read.
 *
 * Every optional behaviour the lookup was reached for is kept — **MCP works
 * without a vault, and the vault works without git** — and neither shape
 * introduces the cycle a mandatory `needs` would.
 */

/** Inert module declarations from the selected bundle, including disabled rows. */
export interface BundleModules {
  readonly read: Effect.Effect<ReadonlyArray<{
    readonly name: string
    readonly exports: unknown
    /** The word this row had, when it had another one. */
    readonly formerly?: string
  }>>
}
export const BundleModules = serviceTag<BundleModules>("host.bundle-modules")

/** THE CLOCK, as ISO-8601 — what a link's `since` is stamped from, and the
 *  reason a test that asserts "connected · just now" can own the instant it was
 *  rendered from.
 *
 *  SYNCHRONOUS, and deliberately not an Effect: a plugin hands `() =>
 *  clock.now()` to an appliance that is not written in Effect, and a clock that
 *  had to be run would put a fiber inside somebody else's callback for a value
 *  that is one function call. */
export interface Clock {
  readonly now: () => string
}
export const Clock = serviceTag<Clock>("clock")

/** THE NAME OF THE COMPUTER THIS SERVE RUNS ON — the word the app puts after
 *  "olai" in its tab, read once by the composition root, so a plugin that
 *  writes which computer does something writes the same word a person reads.
 *  A plain value: it does not move under a running serve. */
export interface Machine {
  readonly name: string
}
export const Machine = serviceTag<Machine>("machine")

/**
 * THE DIRECTORY THIS SERVE IS ABOUT, and the two doors its revisions ring.
 *
 * ## Why the served path is the vault's and not the environment's
 *
 * It is half of where a relative path in a property resolves to, and it is a
 * fact about the SERVE rather than about whoever asked — a plugin that read it
 * off the store would be a second answer to a question the composition root
 * already holds.
 *
 * ## The doors, and the one that is NOT teardown
 *
 * {@link revision} is rung once per published revision, carrying the whole
 * snapshot, and every listener narrows it in its own signature to the part it
 * reads. {@link unloaded} means THE STORE HAS NEVER PUBLISHED: a directory the
 * server can no longer see, so whatever a plugin derived FROM the vault is
 * yesterday's reading and says so, while what it holds from its own daemon is
 * untouched. A half that has teardown beyond its own registrations puts it in a
 * finalizer on its own scope, which is where the runtime looks for one; reading
 * `unloaded` as a teardown hook would disown a live daemon every time a disk
 * went away for a beat.
 *
 * ## HANDLERS, and not a `Stream`
 *
 * The phase's design says these two become `Stream`s, and they are not, for one
 * reason that outranks the shape: the root publishes a revision from inside the
 * directory binding's own connector, and the statements AFTER that line write
 * the collections, the heads and the roster off a world every plugin has
 * already re-derived. A `Stream` subscriber is a fiber of its own, so the
 * publisher could only offer and walk on — and "the vault moved, and every
 * reading of it has moved with it" would stop being one statement. So the door
 * takes a handler that answers an Effect and the publisher AWAITS every one of
 * them, in subscription order, which is exactly what the synchronous loop it
 * replaces did.
 *
 * What the Effect buys instead is the containment that loop never had: a
 * handler that dies is caught HERE, with the calling plugin's word on the line,
 * so one plugin throwing on a revision cannot take the later ones down with it
 * — nor the owned fiber that published it.
 */
/** One scoped owner publishes the Inbox convention; absence never waits on a plugin.
 * The vault owns the registry, while the registering scope owns its entry. */
export interface InboxRegistry {
  readonly current: () => string | null
  readonly register: (file: string | null) => Effect.Effect<
    (file: string | null) => Effect.Effect<void>, never, Scope.Scope>
  readonly changed: (handler: (file: string | null) => Effect.Effect<void>) =>
    Effect.Effect<void, never, Scope.Scope>
}

export interface Vault {
  readonly inbox: InboxRegistry
  /** The directory, resolved — what every path answer downstream is relative
   *  to. */
  readonly served: string
  /**
   * A published revision reached the store — for as long as this plugin is
   * loaded.
   *
   * THE PAYLOAD IS THE HANDLER'S TO NAME, and each of the three halves that
   * takes one names a different part of it: a snapshot carries the whole
   * published world, and no plugin wants all of it. So the narrowing is
   * INFERRED from the handler's own signature and written in the plugin's own
   * file, which is where a reader looking for what this half reads would go.
   *
   * ## THE ANNOTATION IS A CLAIM, NOT A CHECK. Say it plainly.
   *
   * `A` is free — the CALLER picks it — so nothing holds a handler's parameter
   * type against what the root actually rings, and the provision below satisfies
   * this signature with one `as`. A half that named a field the snapshot does
   * not carry would compile and read `undefined` at runtime, exactly as it would
   * have through the cast this replaced.
   *
   * What changed is the count and the honesty, not the soundness. It was
   * `unknown`, and all three halves opened with the same `snapshot as
   * VaultRevision` under a paragraph saying the compiler had checked it: three
   * casts and three copies of a false sentence. There is one `as` now, in the
   * provision, and the plugins' paragraphs say what they are doing.
   *
   * A CHECKED version needs a type both ends can spell, and the shape is
   * `@olai/format`'s (`OutlineSet`, `Derived`) — which this package refuses as a
   * dependency for the reason its manifest gives: the kind table travels as
   * DATA, and a floor package importing the vocabulary would be the format
   * learning what a terminal is. Naming the fields structurally instead would
   * not help, because `derived: unknown` is not assignable to `derived: Derived`
   * and every half would be back to a cast. The sound version is a schema the
   * root supplies and each half DECODES, which can fail and so is a behaviour
   * change rather than a signature.
   */
  readonly revision: <A>(
    handler: (snapshot: A) => Effect.Effect<void>,
  ) => Effect.Effect<void, never, Scope.Scope>
  /** ...and the store has never published. NOT teardown — see the header. */
  readonly unloaded: (
    handler: Effect.Effect<void>,
  ) => Effect.Effect<void, never, Scope.Scope>
}
export const Vault = serviceTag<Vault>("vault")

/** Core's directory seam. The composition root checks the store's concrete
 * type against the floor; the plugin API does not import the vault grammar. */
export interface Directory {
  readonly root: string
  readonly store: unknown
}
export const Directory = serviceTag<Directory>("directory")

/** Core supplies these after mounting declarations. Floor-specific values are
 * opaque here; the provider checks them against @olai/ops’s typed half. */
export interface VaultSettings {
  readonly claims: unknown
  readonly runtime: unknown
  readonly root: string
  readonly kinds: unknown
  readonly ledger: unknown
  readonly search: unknown
}
export const VaultSettings = serviceTag<VaultSettings>("vault-settings")

/** A provider owns both buses. Registration replays its current reading so a
 * tenant activated after the first disk read still receives the vault. */
export const vaultEvents = (served: string) => {
  const delivery = Semaphore.makeUnsafe(1)
  let latest: unknown | null = null
  const revisions = broadcast<unknown>("a vault revision")
  const quieted = broadcast<void>("the vault going quiet")
  const inboxChanges = broadcast<string | null>("the Inbox path changing")
  const inboxGate = Semaphore.makeUnsafe(1)
  let inbox: { readonly owner: symbol; file: string | null } | null = null
  const inboxFor = (plugin: string): InboxRegistry => ({
    current: () => inbox?.file ?? null,
    register: (file) => Effect.gen(function*() {
      const owner = Symbol(plugin)
      yield* Effect.acquireRelease(
        inboxGate.withPermit(Effect.gen(function*() {
          if (inbox !== null) return yield* Effect.die(new Error("The Inbox already has an owner"))
          inbox = { owner, file }
          yield* inboxChanges.tell(file)
        })),
        () => inboxGate.withPermit(Effect.gen(function*() {
          if (inbox?.owner !== owner) return
          inbox = null
          yield* inboxChanges.tell(null)
        })),
      )
      return (next: string | null) => inboxGate.withPermit(Effect.gen(function*() {
        if (inbox?.owner !== owner || inbox.file === next) return
        inbox.file = next
        yield* inboxChanges.tell(next)
      }))
    }),
    changed: (handler) => inboxGate.withPermit(Effect.gen(function*() {
      yield* inboxChanges.listen(plugin)(handler)
      yield* contained(plugin, "the Inbox path", Effect.suspend(() => handler(inbox?.file ?? null)))
    })),
  })
  return {
    door: (plugin: string): Vault => ({
      served,
      inbox: inboxFor(plugin),
      revision: ((handler: (snapshot: unknown) => Effect.Effect<void>) => delivery.withPermit(Effect.gen(function*() {
        yield* revisions.listen(plugin)(handler)
        if (latest !== null) {
          yield* contained(plugin, "a vault revision", Effect.suspend(() => handler(latest)))
        }
      }))) as Vault["revision"],
      unloaded: (handler) => quieted.listen(plugin)(() => handler),
    }),
    published: (snapshot: unknown) => delivery.withPermit(Effect.andThen(
      Effect.sync(() => { latest = snapshot }), revisions.tell(snapshot))),
    quiet: delivery.withPermit(Effect.andThen(
      Effect.sync(() => { latest = null }), quieted.tell(undefined))),
  }
}

/**
 * THE DOORBELL'S DOOR — which conversations opted into the CALLING plugin's
 * wakes, and the one write-only verb that reaches them.
 *
 * ## The keying is the fence, and there is no argument for it
 *
 * A door keyed by nobody would hand one plugin the conversations a person
 * scoped to another, and would let one plugin sign another's name onto a row
 * that reaches an agent. Neither verb here takes a plugin: the door was minted
 * from the word the registry bound this fiber under.
 *
 * ## Still write-only, and that is the load-bearing half
 *
 * There is no `read`, no `transcript`, no `history`, and there is no arm of this
 * service where one could be added without saying so in the type. A plugin can
 * put a sentence INTO a conversation and can never learn what is in one.
 *
 * ## `scopes` is synchronous and `deliver` is not
 *
 * The list is an in-memory table core mirrors, read from inside a doorbell's own
 * derivation — often from a heartbeat that is counting rows. The delivery is a
 * real effect on a conversation and answers an Effect, which is also what
 * carries a plugin's log lines and the chat's own fiber settings with it.
 *
 * ## The chat arrives LATE, and the door is asked for per call
 *
 * The plugin fibers mount before the store opens — they have to, because a
 * plugin teaches the vault its vocabulary and the store validates through it —
 * and the chat is built after. A serve with no ACP agent installed has no chat
 * at all and never will. Both are the same answer: `scopes()` is the empty list
 * and `deliver` is a no-op, which is the honest machine-without-the-tool state
 * and needs no failure channel on a verb that cannot fail.
 *
 * ...AND THE DOOR SAYS WHICH SIDE OF THAT WINDOW IT IS ON. A plugin that read
 * the empty list as "this conversation is not here" would be wrong for as
 * long as the chat is being built, so `reaches` answers whether the door
 * reaches conversations yet and `reached` completes the moment it does. On a
 * serve that never builds a chat, neither ever says yes.
 */
export interface Deliveries extends DeliveryDoor {
  /** Whether this door reaches conversations yet. */
  readonly reaches: () => boolean
  /** Completes once it does — at once if it already does. */
  readonly reached: Effect.Effect<void>
}
export const Deliveries = serviceTag<Deliveries>("deliveries")

/** A conversation that changes nothing ({@link Conversations.open}'s
 *  `readOnly`): the plugin whose own tools it keeps, and whether it reads only
 *  the directory and the lists' own read tools besides them. */
export interface ReadOnly {
  readonly keeps: string
  readonly reads?: "lists"
}

/**
 * STARTING A CONVERSATION, AND SAYING SOMETHING INTO ONE — the door a row
 * stands behind when it can run a chat, and the second of the two things core
 * knows about conversations.
 *
 * {@link Deliveries} is speaking into one that already exists, which is a
 * doorbell's whole need. This is the other half: a row that offers a person a
 * BUTTON which brings a conversation into being — *New plugin*, today — and
 * then hands it its first message with whatever the row needs the agent to
 * know before it starts.
 *
 * ## `teach` RIDES THE PROVIDER'S OWN SEAM, and that is the point of it being
 * here rather than a message the caller composes
 *
 * Whatever olai says to an agent beside a person's words is said in one lane,
 * marked, and delivered once per conversation. A caller that composed a first
 * message by hand would be a second channel with none of that — re-taught on
 * every turn, unmarked, and put in the person's mouth on replay. So the lines
 * are an input and the provider's teaching seam is what carries them.
 *
 * ## WRITE-ONLY, like the delivery door beside it
 *
 * There is no read of a transcript on this type and no arm where one could be
 * added without saying so. A row may create a conversation and may speak into
 * one; it can never learn what is in one. {@link Conversations.say} lands the
 * way a delivery does — an idle agent takes it as a turn, a running one takes
 * it at the boundary — and which arm it took is deliberately not reported back
 * either: a caller that could tell them apart would be reading the state of a
 * conversation through the one door that promises it cannot.
 *
 * ## WHY THIS IS CORE'S KEY, and was briefly chat's own
 *
 * It was `chat.conversations`, offered by chat with `Offers.own`, and a
 * consumer named it on a component of its own. That is the right shape for a
 * provider which is optional to HAVE and the wrong one for a provider which is
 * optional to EXIST — the `HostServices` paragraph above says why, and a serve
 * proved it: a row's report FOLDS its components, so the component waiting for
 * a chat that was switched off made the whole `vault-plugins` row read
 * `waiting`, out of the roster, chunk never loaded, and a plugin's page that
 * has nothing to do with chat gone with it. So the key is core's, it is in
 * `OFFERABLE` for chat to stand behind, and the optionality is brokered one
 * door down ({@link ConversationsWatch}) where absence is a value rather than
 * a wait.
 */
export interface Conversations {
  /** Open the chat OF AN ITEM — a node or a note that already exists — start
   *  it on `engine`, and send `say` as its first message with `teach` riding
   *  the provider's teaching seam. An item has one chat, so one that already
   *  has a started chat is refused in words; an item whose earlier start was
   *  refused is started again on the same item rather than given a second
   *  chat.
   *
   *  NOTHING IS MINTED, which is the whole of why only a refusal comes back:
   *  the item is the caller's own — a `README.md` it has just written, a node
   *  it is looking at — so there is no new address for this door to report. A
   *  conversation that exists and has not begun is something a person can open
   *  later, from the item itself.
   *
   *  THAT PROMISE HOLDS WHEN THE PROVIDER GOES AWAY MID-CALL, which is the one
   *  case worth stating because it is the one a reader would assume otherwise.
   *  A caller reaches this door through {@link ConversationsWatch} and does not
   *  name {@link Conversations}, so chat being switched off does not unload the
   *  caller: the acts stop where they got to, a tie already written to the
   *  vault STAYS written, and the call answers with the refusal rather than
   *  failing whole. */
  readonly open: (input: {
    readonly about: AgentItem
    readonly engine: string
    readonly say: string
    readonly teach: ReadonlyArray<string>
    /**
     * ...AND THE CONVERSATION MAY BE ONE THAT CHANGES NOTHING — absent is the
     * ordinary chat, and a value says this one READS.
     *
     * `keeps` is the plugin whose own changing tools it keeps, which is the
     * whole shape of the input: a caller asks for a read-only conversation
     * BECAUSE it has something for that conversation to do, and a restriction
     * with no exception would be a chat that cannot do the one thing it was
     * opened for. Everything else that changes anything is refused — the vault
     * write door answers `closed` for every call, and any other row's tool
     * that mutates is refused in a sentence — and reading stays.
     *
     * THE PROVIDER WRITES IT DOWN BESIDE THE TIE, so it is a fact about the
     * conversation rather than about this call: it survives a restart, and a
     * fresh start of that same chat, exactly as the tie does.
     *
     * `reads: "lists"` narrows it further: the chat keeps the tools that read
     * the directory olai serves, the keeping plugin's own, and the read tools
     * a list registered now names ({@link AttentionSource.tools}). Any other
     * plugin's tool is refused, whether or not it changes anything, and so is
     * a named tool that changes something.
     */
    readonly readOnly?: ReadOnly
  }) => Effect.Effect<{ readonly refusal: string | null }, Refusal>
  /** Say something into the chat OF AN ITEM — the same conversation a person
   *  sees on that note or that node. `false` is one of FOUR ordinary absences:
   *  the asking activation has left, the item is gone, it has no chat, or the
   *  chat it has was never started. The first of them is the gate the
   *  broker's forwarded lifetime closes ({@link ConversationsWatch}), and it is
   *  why this is an answer rather than a failure: none of the four is anything
   *  going wrong. */
  readonly say: (input: { readonly about: AgentItem; readonly text: string }) => Effect.Effect<boolean>
  /** WHICH OF THESE ITEMS HAS A CHAT — the KEYS of the ones that do
   *  (`@olai/format`'s `itemKey`), and nothing about what any of them said:
   *  the door stays write-only. A list and one answer because that is the
   *  question a caller holding a roster asks, and because every item is then
   *  read off ONE reading of the vault: no two of them can come back from two
   *  different revisions. Asked of the vault as it stands when the call runs,
   *  so a caller following a revision is answered about that revision or a
   *  later one, never an earlier. */
  readonly here: (input: {
    readonly about: ReadonlyArray<AgentItem>
  }) => Effect.Effect<ReadonlySet<string>>
  /** The engines this machine can actually start, best first — the MACHINE's
   *  answer rather than the vault's, because a caller that has to choose one
   *  needs the list the panel's own picker draws from. An empty list is a serve
   *  with nothing to talk to, on which {@link Conversations.open} refuses in
   *  the provider's own words. */
  readonly engines: () => ReadonlyArray<{ readonly id: string; readonly name: string }>
}
export const Conversations = serviceTag<Conversations>("conversations")

/**
 * A RESTRICTION AS A TICKET HOLDS IT, asked on every call: the written rule,
 * and whether the turn the call arrives in is the person's own.
 *
 * The written rule is the vault's — `keeps`, and `reads` — and the turn is the
 * provider's live fact. They are two kinds of thing and they travel together
 * because one question is asked of both: may this call change anything? A
 * plain `keeps` chat changes nothing in any turn; only a chat that reads the
 * lists has a turn that may, and only the person's. ({@link ReadOnly} stays
 * what a vault writes; this is never written down.)
 */
export interface Restricted {
  readonly rule: ReadOnly
  readonly person: boolean
}

/**
 * ...AND CORE'S NARROW BROKER OVER IT, which is the whole reason a row can
 * offer a person a *New plugin* button on a serve with no chat at all.
 *
 * {@link ConfigurationWatch}'s arrangement, one door over, for the reason that
 * one gives and the `HostServices` paragraph above states as a rule: a row that
 * named {@link Conversations} directly would go `waiting` with chat switched
 * off — and a row's report folds its components, so a COMPONENT naming it does
 * the same to the whole row. For a plugin whose conversations are an optional
 * half of one feature that is the wrong answer twice over: the row leaves the
 * roster, the tab stops loading its chunk, and a page that had nothing to do
 * with chat goes with it.
 *
 * `undefined` is the absence, and every consumer draws its own arm for it —
 * here, a folder that is minted with nobody building it and a page that says
 * so. Read PER CALL, because the roster moves under a standing reader.
 *
 * ## WHAT RIDES THROUGH, and why a broker that dropped it would be worse than
 * no broker
 *
 * A broker is a provision over a provision, and both halves of what the facade
 * stamps an activation with have to survive the hop: the consumer's WORD, so a
 * message lands under the row that asked for it and no row can sign another's
 * name to one; and the consumer's LIFETIME, so a row that has since unloaded
 * cannot have words land under its name at all. The door behind this one gates
 * `say` on that lifetime because a delivered body may be HELD for the length
 * of a turn — or until somebody opens a conversation nobody is in, which can
 * be days. Core forwards the lifetime it was handed; a `current()` read
 * without one would hand every consumer a door whose gate always answers
 * "still here", which is precisely the fence the provider thinks it has.
 *
 * The door is the consuming ACTIVATION's, not the plugin's: a row that unloads
 * and comes back asks again and is handed a door gated on the new activation.
 *
 * ## CHAT COMING AND GOING is said, not left for a reader to notice
 *
 * A consumer that holds something across a turn — a message it said and an
 * answer it waits for — has to know the moment the provider it said it to is
 * gone, because nothing that provider promised survives it: its turns end
 * with no word, and a reader polling `current()` sees chat off and on again as
 * no change at all. `changes` is that word, {@link ConfigurationWatch}'s shape:
 * the door standing when it is run, then each provider change in order — gone
 * as `undefined`, and every arrival as the new provider's door — so a
 * departure and a return are two values, never one.
 */
export interface ConversationsWatch {
  /** The door while a provider stands behind it, gated on the asking
   *  activation, and `undefined` while none does. */
  readonly current: () => Conversations | undefined
  /** The door standing when the stream is run, then one value for every
   *  change of provider behind it: `undefined` when it goes, its door when
   *  one arrives. Taken in the consumer's own scope. */
  readonly changes: Stream.Stream<Conversations | undefined>
}
export const ConversationsWatch = serviceTag<ConversationsWatch>("conversations-watch")

/**
 * ...AND THE SAME BROKER OVER {@link Deliveries}, for a row that speaks into
 * conversations as one optional half of what it does: naming `Deliveries`
 * directly would take the row out of the roster while chat is off, and with
 * it whatever the row draws and records that has nothing to say to a chat.
 *
 * `undefined` is the absence, read PER CALL like {@link ConversationsWatch}'s
 * door, and the consumer's word and lifetime ride through to the provider, so
 * a body held for a turn boundary that arrives after the consumer left is
 * dropped rather than said in its name.
 *
 * THE DOOR IS HANDED OUT ONLY ONCE IT REACHES CONVERSATIONS
 * ({@link Deliveries.reaches}): a door that lists nothing and drops what it is
 * handed while chat is still starting is the capability missing, and is
 * answered as the absence it is. `changes` follows that answer in
 * {@link ConversationsWatch.changes}' shape, so the moment chat can be reached
 * is a value a consumer is told.
 */
export interface DeliveriesWatch {
  /** The door while a provider stands behind it and reaches conversations,
   *  gated on the asking activation, and `undefined` otherwise. */
  readonly current: () => Deliveries | undefined
  /** The door standing when the stream is run, then one value for every
   *  change: `undefined` when the provider goes or stands without reaching
   *  conversations yet, its door once it does. Taken in the consumer's own
   *  scope. */
  readonly changes: Stream.Stream<Deliveries | undefined>
}
export const DeliveriesWatch = serviceTag<DeliveriesWatch>("deliveries-watch")

/**
 * WHAT THE PLUGINS TEACH THE VAULT'S VOCABULARY — a table the format takes as
 * data and never imports.
 *
 * ## The word is composed HERE, from the fiber
 *
 * A plugin contributes the bare kind `terminal` and a vault declares
 * `kolu-terminal`. The prefix is the plugin's word, read off the registry
 * binding and closed over by the provision, never off the row the caller handed
 * over — which is what makes a plugin's built-in declaration claim the key equal
 * to its own composed word and nothing else, and is why a person's own
 * `terminal` column is not something a flag on the machine can take over.
 *
 * ## Two plugins may not claim one word
 *
 * Prefixing makes that unreachable and it is counted anyway, because the
 * assembly underneath is a `Map.set` and a collision would resolve silently in
 * favour of whichever registered last — one plugin's `admits` quietly judging
 * another plugin's values, with nothing red anywhere. A collision DIES out of
 * `register`, which lands the offending fiber in `FAILED` with its siblings
 * untouched rather than killing the boot.
 */
export interface Kinds {
  readonly current: () => ReadonlyMap<string, ComposedKind>
  readonly changes: Stream.Stream<void>
  /** Teach one word, for as long as the calling plugin is loaded. */
  readonly register: (kind: PropKind) => Effect.Effect<void, never, Scope.Scope>
}
export const Kinds = serviceTag<Kinds>("kinds")

/** ONE PLUGIN'S KIND, COMPOSED — its word prefixed with the plugin's name, and
 *  the KEY it claims by convention, which is that same word. What the format
 *  reads is this rather than the bare row a plugin wrote. */
export interface ComposedKind extends PropKind {
  readonly claims: string
  /** Which plugin taught it — read by the collision message and by nothing
   *  else. */
  readonly by: string
}

/**
 * ONE SIBLING SURFACE, as its plugin hands it over.
 *
 * The three fields that are a plugin's wire identity, plus what a composition
 * root needs to IMPLEMENT it: the deps (opaque here — the plugin annotates them
 * against its own spec inside its own package) and an optional hand-back for the
 * sibling's own write face.
 *
 * NO `name`. It used to be the first field of every one of these shapes and it
 * was always the same word twice: the plugin's manifest said it, the registry
 * keyed by it, and the composition root re-read it off the value it had already
 * filed. {@link Surfaces.register} takes it off the FIBER instead — so a half
 * cannot register under a name that is not the one it was mounted as, and there
 * is no line anywhere for the two to drift apart on.
 */
export interface Sibling {
  /** Public procedure tags whose calls use transport-supplied attribution,
   * named as this plugin's OWN surface spells them. The composition root is
   * what puts them under `surface/<name>/`, so four rows declaring
   * `["surface/ops/run"]` is four rows each naming their own member. */
  readonly writes?: ReadonlyArray<string>
  /** The plugin's own surface — a `Surface<Spec>`, opaque on this side of the
   *  wall for the reason `deps` is. */
  readonly surface: { readonly spec: unknown }
  /** Which of its members each face may see — its own `ExposeMap` per face,
   *  written against its own spec.
   *
   * ONE GRANT, NOT TWO. This used to have a `scopedFaces` beside it, because a
   * row could register `root: true` and keep its members answering under the
   * monolith's bare tags as well: `faces` granted those and `scopedFaces`
   * granted the qualified ones, and a member could be on one and not the other.
   * #546 deleted the bare tags, so a member has one name and this is the map
   * that says who may reach it. */
  readonly faces: Readonly<Record<string, Readonly<Record<string, unknown>>>>
  /**
   * WHICH OF ITS MEMBERS AN AGENT MAY ADDRESS AS A `surface://` RESOURCE — this
   * row's OWN `ExposeMap`, written against its own spec, opaque here for the
   * reason `faces` is.
   *
   * A SECOND MAP RATHER THAN A READING OF `faces.agent`, and the difference is
   * the one `olai-plugin-markdown`'s `surface.ts` argues: `faces.agent` is what
   * a caller may CALL, and every `ops.*` on it is reachable and is no resource,
   * because a procedure is not a thing with an address. Deriving one from the
   * other would either publish a URI for a verb or take a resource away from a
   * row that grants both.
   *
   * ABSENT ON MOST ROWS, and that is the ordinary case rather than an omission:
   * a row whose whole agent face is verbs publishes nothing addressable. It is
   * still a sibling of the served bundle — EVERY standing row is, whatever it
   * declares — because its `tools` ride the same entry and that is what makes a
   * verb leave with the row that brought it. An empty map beside them says it
   * has no addresses to give.
   *
   * IT WAS `@olai/bundle`'s `MCP`, one flat map naming three rows' members from
   * a package none of them could edit, resolved against one flat aggregate
   * spec. #546 sent each line home to its row and juspay/kolu#2234 made the
   * per-sibling map the framework's own shape; this field is the wall those
   * maps travel across, and without it the served bundle has no siblings at all
   * — `@olai/server`'s `mcp/face.test.ts` reads the URIs that proves.
   */
  readonly resources?: Readonly<Record<string, unknown>>
  /**
   * THIS ROW'S AGENT VERBS — the tools an MCP host is offered while this row is
   * standing, opaque here for the reason `deps` and `faces` are.
   *
   * They used to be one closed table in `@olai/ops`, thirty entries naming
   * every row's vocabulary from a general package, with a second table in
   * `olai-plugin-mcp` saying which row each one belonged to. That is the same
   * permissions duplication `faces` was pulled apart to end, one seam over: a
   * row switched off left its verbs advertised until somebody edited a filter
   * two packages away. A tool leaves with its row now, because the row is what
   * brought it.
   */
  readonly tools?: ReadonlyArray<unknown>
  /**
   * THIS ROW'S SENTENCE TO AN AGENT — one paragraph of what the row IS to a
   * caller as an application rather than as a set of verbs, and, like
   * {@link tools}, present only while the row is standing.
   *
   * The prose twin of `tools`. `olai-plugin-mcp` composes the two the same
   * way: `initialize`'s `instructions` is its own transport paragraph followed
   * by every standing row's charter, read off the roster at each host
   * connection, so a sentence leaves with its row for the reason a verb does.
   * A row that is off has no verbs on the list and no sentence in the text.
   *
   * IT WAS ONE STATIC STRING IN `@olai/surface`, and that was the tools table
   * in `@olai/ops` again in words: core asserting that a person reads the
   * answer in a chat panel, that a backticked id there is pressable, that a
   * link is followed in place — every one of them `olai-plugin-chat`'s
   * behaviour, on a serve that may run `mcp` with no `chat` row at all
   * (`@olai/server`'s `mcp/face.test.ts` mounts exactly that), and to an
   * external host that dials `/mcp` with no panel anywhere. A charter an agent
   * can disprove teaches that the rest of the text is decoration; this field is
   * what lets the sentence be true, because the row that makes it true is the
   * one that says it.
   *
   * ABSENT ON MOST ROWS, and that is the ordinary case: a row whose whole
   * contribution is verbs is already described by them. Only a row that owns a
   * fact about where an agent's words LAND — who reads them, what is pressable
   * — has a paragraph to add, and it is one paragraph: Claude Code truncates
   * server instructions at 2 KB, silently, and the composed whole is held
   * under that by `@olai/server`'s `profiles.test.ts`.
   */
  readonly charter?: string
  /** This plugin's `ImplementSurfaceDeps`, against its own spec. */
  readonly deps: unknown
  /** This plugin's OWN ctx, handed back the moment its sibling is implemented.
   *  Absent on a half that writes to its members from inside the framework's own
   *  connectors and so has nothing to be handed. */
  readonly published?: (ctx: unknown) => void
}

/**
 * ...AND ONE AS THE COMPOSITION ROOT HOLDS IT — the sibling with the name the
 * fiber stamped on it.
 *
 * A separate type from {@link Sibling} rather than an optional field, because
 * the two are read by different people: a plugin writes the first and can never
 * write the second, and a root reads the second and never has to trust the first
 * about who it belongs to.
 */
export interface Registered extends Sibling {
  readonly name: string
}

/**
 * EVERY SIBLING SURFACE THIS SERVE COMPOSES — the registry a composition root
 * re-composes from, and the one service whose registrations move the wire.
 *
 * ## The re-composition is the ROOT's and not this service's
 *
 * A `recompose` inside the service would re-implement every SURVIVING sibling on
 * every register, so a plugin that had been serving since boot would get a new
 * runtime, new connectors and new channels because a different plugin arrived.
 * What this service does is hold the table and say when it moved; the root
 * composes existing runtimes with the new one and swaps what is served.
 *
 * ## What a live change reaches, and what it does not
 *
 * The roster cell moves and the fused group and handler record are replaced, so
 * nothing downstream is left holding the previous fusion. A CONNECTION that is
 * already open is a different matter: the framework takes a group and a handler
 * record at the moment it listens, and takes its sibling map at the call, so a
 * socket opened before the change keeps serving the roster it dialed. Until the
 * framework ask lands the documented contract is RECONNECT-PER-ROSTER-CHANGE,
 * and the roster cell moving is what tells a browser to.
 */
export interface Surfaces {
  /** Compose one sibling under the CALLING plugin's name, for as long as that
   *  plugin is loaded. Unloading it drops the sibling and re-composes, which is
   *  what makes `disabled` mean absent at every moment rather than only at boot:
   *  no tag, no handler, no expose row, and no `surface/<name>/` on the wire at
   *  all. */
  readonly register: (sibling: Sibling) => Effect.Effect<void, never, Scope.Scope>
}
export const Surfaces = serviceTag<Surfaces>("surfaces")

/**
 * WHICH PLUGINS RING AT ALL, and what each says when its doorbell stops
 * watching — the declaration `chat.scope` refuses a plugin for not having.
 *
 * It was a field on the server door read off the enabled halves at composition.
 * It is a registration now, for the reason every other one here is: a plugin
 * that unloads takes its declaration with it, so a scope written for a plugin
 * that is no longer mounted is refused by the same check that refuses one for a
 * plugin that never declared a wake — rather than by a second list somebody
 * remembered to update.
 *
 * ## ...AND IT IS THE ONE REGISTRY WITH A READ SIDE ON THE PLUGIN'S DOOR
 *
 * Every other table on this page is written by plugins and read only by a
 * composition root, and the asymmetry is the fence: a plugin cannot read the
 * vocabulary, cannot enumerate the siblings, cannot list the engines. This one
 * is different because the thing that ASKS the question is moving.
 *
 * `chat.scope` refuses a scope written for a plugin that declared no wake, and
 * the fault walk composes a doorbell's two broken-scope sentences out of the same
 * table. Both are the CHAT's readings, and the chat is becoming a row — so either
 * this door grows a read side or those two procedures stay behind in a
 * composition root that has stopped owning them.
 *
 * READ AFRESH, in the grain of {@link Plugins.sessionStart} and for the same
 * reason: a plugin that unloaded between one scope check and the next has taken
 * its declaration with it, and a caller holding a snapshot would go on offering
 * a doorbell nobody is behind.
 *
 * It is a READ and not a capability. What comes back is what plugins declared
 * about themselves — the sentence the strip draws and the two a broken scope is
 * owed — and there is no arm of it that reaches a conversation, a vault or
 * another plugin's registrations.
 */
export interface Wakes {
  readonly register: (wake: Wake) => Effect.Effect<void, never, Scope.Scope>
  /** The same live declarations for synchronous delivery-scope readers. */
  readonly current: () => ReadonlyMap<string, Wake>
  /** What every ringing plugin declared right now, keyed by its name. A name
   *  with no entry is a plugin that wakes nobody, which is a whole plugin. */
  readonly declared: Effect.Effect<ReadonlyMap<string, Wake>>
}
export const Wakes = serviceTag<Wakes>("wakes")

/**
 * WHAT IS WAITING ON THE PERSON — the lines a plugin hands in, and the table a
 * reader (the Now page) reads them from.
 *
 * Shaped like {@link Wakes}: a plugin registers, the registration is stamped
 * with its name and ends with its scope, and a reader reads the table. Core
 * always provides it, so a plugin that registers never waits on whoever reads
 * it, and a plugin with nobody reading is a plugin whose lines go nowhere.
 *
 * A plugin hands in what is waiting, never a judgment of what matters.
 */
export interface AttentionItem {
  /** Stable within its source. */
  readonly id: string
  /** The line. */
  readonly label: string
  /** Quieter words beside it. */
  readonly detail?: string
  /** `/…` or `https://…`; anything else draws no link. */
  readonly href?: string
  /** Absent: no mark. */
  readonly tone?: "alarm" | "notice" | "quiet"
  /** When: a day (`YYYY-MM-DD`) or an instant. A timeline needs it. */
  readonly at?: string
  /** Longer text of the item, such as the start of a mail, for whoever updates
   *  the page: never drawn, and a reader may cut it. */
  readonly body?: string
}
/** One source's reading: what is waiting, as the source answered it. */
export interface AttentionReading {
  readonly items: ReadonlyArray<AttentionItem>
  /** When these lines were read, when that is not now: a source answering
   *  the lines it kept from an earlier look says when that look was. */
  readonly from?: string
}
export interface AttentionSource {
  /** This list's name, for a plugin that hands in more than one: lowercase
   *  letters, digits and hyphens, starting with a letter. Absent, the list is
   *  the plugin's own, as a plugin with one list writes it. */
  readonly list?: string
  /** The heading. */
  readonly said: string
  /** Lower first; ties in bundle order. */
  readonly order: number
  /** Where the whole list is. */
  readonly href?: string
  /** WHAT IS WAITING ON `day` (`YYYY-MM-DD`), TRUE WHEN IT ANSWERS. A read is
   *  a look: it asks its source when called, may take a network round trip,
   *  and never answers from a copy kept to be quick. Never fails: a source
   *  that cannot look says so in one `notice` item, beside the lines it last
   *  read if it kept them. */
  readonly read: (day: string) => Effect.Effect<AttentionReading>
  /** THE WHOLE LIST AS ITS OWNER DRAWS IT ON THE NOW PAGE, for a reader
   *  outside the page: plain JSON of the owner's own shape, for `day`, or
   *  `undefined` while it has nothing to say. Answered from what the plugin
   *  already holds: never a look, so it is asked on every outside read. A
   *  list that hands one in has a part of its own on the page, and an outside
   *  reader is given it there and not under **Also waiting**. */
  readonly whole?: (day: string) => Effect.Effect<Readonly<Record<string, unknown>> | undefined>
  /** This plugin's own read tools that go with the list, by the names the
   *  plugin registers them under (`mail_search`): a conversation that reads
   *  only the lists may call them while this list is registered. */
  readonly tools?: ReadonlyArray<string>
  /**
   * ...AND WHAT A PERSON'S OWN TURN MAY ALSO CALL, BESIDE THEM.
   *
   * A conversation that reads only the lists changes nothing in a turn olai
   * started, and that stays true: what is named here answers ONLY in a turn
   * the person opened themselves, which the provider reads off its own panel
   * ({@link Restricted}). Mail's list names the tools that file mail; an
   * updated page still cannot archive a thread, and the person can.
   *
   * The same spelling {@link tools} takes, and read afresh on every call, so a
   * list withdrawn takes its `acts` with it. A tool a list names nowhere is
   * refused, whoever the turn belongs to.
   */
  readonly acts?: ReadonlyArray<string>
}
/** A registration as a reader sees it: stamped with its plugin's name, and its
 *  `read` and `whole` gated on that registration, so a reading started after
 *  the plugin left answers nothing and one already running is cut before the
 *  plugin's resources close. A read that dies, or answers no list of items, answers one
 *  `notice` line saying the list could not be read: the door keeps the
 *  source's contract for a source that broke it. */
export interface AttentionEntry extends AttentionSource {
  /** Who owns the list. */
  readonly plugin: string
  /** The list's identity: the plugin's name for its unnamed list, and
   *  `<plugin>.<list>` for a named one. The table is keyed by it. */
  readonly key: string
  /** How many times this registration said `changed`, from zero. A list
   *  registered again is another entry, from zero again. */
  readonly moved: () => number
}
/** What a list's name may be: a plugin's own names' grammar. */
export const ATTENTION_LIST = /^[a-z][a-z0-9-]*$/
export interface Attention {
  /** Hand in a source for as long as the calling scope is open. One list per
   *  name, where no name is a name: a second unnamed list, a name used twice
   *  and a name outside {@link ATTENTION_LIST} are refused. The answer is how
   *  the plugin says this list's reading may have moved: it adds one to the
   *  entry's `moved`, then pulses. Said after the registration ended, it says
   *  nothing. */
  readonly register: (source: AttentionSource) =>
    Effect.Effect<{ readonly changed: Effect.Effect<void> }, never, Scope.Scope>
  /** Every source registered now, by `order` and then bundle order. */
  readonly current: () => ReadonlyArray<AttentionEntry>
  /** A bare pulse on subscribing, and whenever a source arrives, leaves or
   *  says it changed. Which list moved is each entry's `moved`. */
  readonly changes: Stream.Stream<void>
}
export const Attention = serviceTag<Attention>("attention")
/** What a source that has left answers: it is leaving, so it says nothing. */
const NOTHING_WAITING: AttentionReading = { items: [] }
/** What a list whose own read failed answers: it cannot say what waits. */
const unread = (said: string): AttentionReading => ({
  items: [{ id: "unread", label: `olai could not read ${said} just now, and tries again by itself.`, tone: "notice" }],
})

/**
 * WHICH ACP ENGINES THIS BUILD CAN SEAT — one registration per engine plugin,
 * and the table `olai-plugin-chat`'s roster is read off.
 *
 * ## What it replaced, and why the shape had to change
 *
 * A hardcoded `KINDS` array in `olai-plugin-chat`, three rows deep, with
 * `@olai/surface`'s `AGENTS` beside it as a closed union so that every table
 * keyed by an agent id — the picker's rows, the install face, the marks, the
 * memory's fallback — was keyed by a type only a core PR could widen. A fourth
 * engine was an edit in two general packages plus a nix patch set; a THIRD
 * engine's adapter bump was an edit in a file the other two share.
 *
 * The engines are plugins now, and the three arguments for that are the same
 * three the tenants make. They share no release clock (the Claude adapter's pin
 * moved five times in a month and opencode's has never moved). the file’s row selection
 * enables them one at a time, so a policy selecting only opencode, pi is a serve with no
 * Claude row, no probe of it, and no mark for it anywhere. And each brings its
 * own adapter pin, its own patches and its own install sentence into its own
 * directory, so nothing general spells an engine at all.
 *
 * ## What a registration is, and what it deliberately is NOT
 *
 * {@link Registering} — a name a person reads, the leg that reads this agent's
 * wire, a probe that answers `Adapter | NotHere` for this host, the channel
 * its standing prompt rides, and — for an engine that can be told — how to tell
 * it where to compact, at the chat's choice — a size, or the model's own window
 * ({@link Registering.compacting}). HOW A PERSON GETS ONE is in that answer now: the
 * `NotHere` arm is the engine's own install sentence, spelled once in its
 * `install.ts` and spent where the reading is published — the roster's row, the
 * picker's greyed entry and the log's `missing` line — where for one revision
 * it rode this registration read by nothing, beside a browser slot nobody has
 * since kept.
 * The ID IS THE FIBER'S WORD and there is no field for one, so a plugin cannot
 * register under another's name.
 *
 * What is NOT here is anything about a CONVERSATION. An engine plugin does not
 * spawn, does not send, does not remember and never sees a transcript: it hands
 * over data and pure functions, and `olai-plugin-chat` does the talking. That is the
 * same wall {@link Deliveries} keeps from the other side.
 *
 * ## Two plugins may not claim one id, which is unreachable and counted anyway
 *
 * The id is the row's, and the loader will not mount two rows under one word —
 * so the reachable case is a plugin registering twice, which is a mistake in
 * that plugin. It DIES out of `register`, landing that fiber in `FAILED` with
 * its siblings untouched, exactly as the three registries above it do.
 */
export interface Agents {
  /**
   * Offer this engine, for as long as the calling plugin is loaded.
   *
   * READ ONCE, WHEN THE CHAT IS BUILT, and the sentence that said otherwise is
   * worth keeping as a warning: it read "unloading it takes the row out of the
   * picker". The registry entry is genuinely scope-held and disappears from
   * the engines table on unload — and the roster re-reads that table on every
   * move now (`olai-plugin-chat`'s `agents/roster.ts`'s `detecting`), so the
   * row genuinely does leave the picker and re-enter when the plugin comes
   * back. What stays frozen is the MACHINE's half: which engines are
   * installed is asked once per id and held, because re-deciding it under a
   * reader would flip the panel's whole face while somebody was using it.
   *
   * The BROWSER half is the half that does unwind — its faces are finalizers on
   * its own scope, so a mark does leave the tab. The asymmetry is real and is
   * the roster's, not this door's.
   */
  readonly register: (engine: Registering) => Effect.Effect<void, never, Scope.Scope>
}
export const Agents = serviceTag<Agents>("agents")

/**
 * THE CODING AGENTS THIS MACHINE FETCHES WHEN THEY ARE FIRST WANTED — one
 * agent-distro harness at a time, by the harness's own name (`codex`, `pi`,
 * `opencode`, `omp`, `agy`, `claude`), from agent-distro's published index and
 * binary cache.
 *
 * The `agent-distro` plugin builds it and hands it to chat through
 * {@link AgentFetching}. With that plugin off, chat holds none and answers for
 * that itself: it offers no engine that would have had to be fetched, and says
 * why.
 *
 * ## Who owns what
 *
 * | What | Owner | Ends when |
 * | --- | --- | --- |
 * | a download in flight | the provider's activation | it lands or fails, or the provider stops |
 * | the check that a copy answers ({@link HarnessAsk.answers}) | the caller of {@link ensure} | that call ends |
 * | the root on the copy held for a name | the provider, on disk | a newer copy is held in its place |
 * | the lease on the copy {@link ensure} hands back | the caller's scope | that scope closes |
 *
 * The check is the asker's, run inside the asker's own `ensure`, never kept
 * and called later: it starts the engine's adapter, which is the asker's
 * business, and a closure kept past its caller would start one for a plugin
 * that has gone. A download the provider started in the background is
 * therefore checked by the NEXT asker before it serves.
 *
 * Every start of a fetched program goes through {@link ensure}, a session's
 * and a one-off listing's alike: it is the one place a copy is checked by this
 * build and leased for as long as it runs.
 */
export interface Harnesses {
  /**
   * The copy held for `name`, or `null` — synchronous, because a probe reads
   * it. A copy held is not necessarily one this build has checked, and it is
   * not leased: never start it from here. {@link ensure} is the way to a copy
   * that may run.
   */
  readonly held: (name: string) => HeldHarness | null
  /**
   * Make sure `name` is held and answers, and hand it back LEASED to the
   * caller's scope: it stays on the machine until that scope closes, whatever
   * copy is held for its name meanwhile. The lease is taken before the copy is
   * handed over, in the same step, so no newer copy landing in between can
   * leave the caller holding a copy nothing keeps.
   *
   * Held and checked by this build: answers at once, and starts the
   * background look for a newer copy when upstream's schedule says one is due.
   * Held but failing this build's check: the newest copy is fetched and checked
   * for this same call. Not held: one download shared by every caller asking
   * for the same name, then the check. A copy downloaded in the background
   * since the last call is checked here and, if it answers, held in place of
   * the old one. A failure is never remembered: the next call tries again.
   */
  readonly ensure: (ask: HarnessAsk) => Effect.Effect<HeldHarness, HarnessMissing, Scope.Scope>
}

/**
 * WHERE THE AGENT FETCHER HANDS CHAT ITS {@link Harnesses} — the chat row's
 * door, and the `agent-distro` plugin's one need besides the environment.
 *
 * ## Why the arrow points this way
 *
 * Fetching is OPTIONAL to chat: every engine that ships its adapter, and every
 * engine pointed at a copy of the person's own, works without it. A chat that
 * NAMED a `Harnesses` service would wait for it, and a chat component that
 * named it would wait forever while the fetcher is off, which the plugin's
 * report would carry. So the consumer owns a registration door and the
 * optional provider adds itself to it, as {@link VaultViews} is for the
 * vault's optional views.
 *
 * One supply at a time: a second refuses, naming both, as {@link Agents} does
 * for a second engine under one id. Releasing the supply's scope takes it
 * back, and chat re-reads every engine whose program was to be fetched.
 */
export interface AgentFetching {
  readonly supply: (harnesses: Harnesses) => Effect.Effect<void, never, Scope.Scope>
}
export const AgentFetching = serviceTag<AgentFetching>("agent-fetching")

/** One copy of one harness, as {@link Harnesses} holds it. */
export interface HeldHarness {
  /** The harness's name in agent-distro: `opencode`. */
  readonly name: string
  /** The launcher's store path, `/nix/store/…-opencode`. */
  readonly path: string
  /** The program in it: `<path>/bin/<name>`. */
  readonly program: string
  /** What `<program> --version` printed, trimmed to its first line. */
  readonly version: string
}

/** {@link Harnesses.ensure}'s question. */
export interface HarnessAsk {
  readonly name: string
  /** The engine's own variable for a copy of the person's own
   *  (`OLAI_OPENCODE`): on a machine agent-distro publishes nothing for, the
   *  sentence a person reads names it, since it is their only way on. */
  readonly variable: string
  /**
   * Whether the engine answers when it is started on `program`: the last step
   * of the check a copy passes before it serves. Fails with a sentence a person
   * reads.
   *
   * `where` is the directory to start it in, and it is the fetcher's to say:
   * one of olai's own that carries no profile, the same one the copy's
   * `--version` runs in, and never the served directory. What a check decides
   * is whether THIS COPY answers, and a launcher reads the profile of the
   * directory it starts in; a directory whose profile cannot be satisfied is
   * met when a conversation starts there, as that conversation's own failure.
   */
  readonly answers: (program: string, where: string) => Effect.Effect<void, string>
  /** What is happening, as it happens, for whoever is waiting. */
  readonly progress: (step: HarnessStep) => void
}

/** A step {@link Harnesses.ensure} reports while a caller waits. */
export type HarnessStep =
  /** Fetching the copy; `detail` is Nix's own latest line about it. */
  | { readonly kind: "downloading"; readonly detail: string | null }
  /** Running the copy's checks. */
  | { readonly kind: "checking" }

/** Why {@link Harnesses.ensure} has no copy to give, in a sentence. */
export interface HarnessMissing {
  readonly _tag: "HarnessMissing"
  readonly why: string
}

/**
 * CONVERSATION EVENTS, PUSHED — doorbells that landed, agent replies that
 * settled, turns that started or ended ({@link ConversationSeen}).
 *
 * A plugin that mirrors a conversation never READS one. Core pushes what
 * happened, and human messages are simply not among the events. `deliveries`
 * stays write-only; this is a second door, the other direction, and still not a
 * transcript.
 *
 * `subscribe` is a registration on the calling plugin's scope, so a plugin that
 * unloads stops being told — which is the part a hand-rolled bus gets wrong. The
 * handler is contained here rather than at every call, because a mirror that
 * died on one event must not take a conversation's turn down with it.
 */
export interface Watching {
  readonly subscribe: (
    handler: (event: ConversationSeen) => Effect.Effect<void>,
  ) => Effect.Effect<void, never, Scope.Scope>
}
export const Watching = serviceTag<Watching>("watching")

/**
 * ...AND CORE'S NARROW BROKER OVER IT, for {@link ConversationsWatch}'s reason:
 * a row that follows a conversation it started must still stand up on a serve
 * with no chat, and naming {@link Watching} — on the row or on a component —
 * would take it out of the roster when chat is off.
 *
 * `seen` is what a watcher is told, for as long as the consuming activation
 * runs it: nothing while no provider stands behind {@link Watching}, and the
 * new provider's events once one does. The subscription behind it is the
 * consumer's, stamped with its name and lifetime, and ends with the stream.
 */
export interface WatchingWatch {
  readonly seen: Stream.Stream<ConversationSeen>
}
export const WatchingWatch = serviceTag<WatchingWatch>("watching-watch")

/**
 * A SMALL RECORD THIS PLUGIN KEEPS about this serve, in the state home — not the
 * vault.
 *
 * Core owns the file and keys it by the calling plugin's word, the way the
 * doorbell's door is keyed and for the same reason: a record keyed by nobody
 * would let one plugin read and overwrite another's. What the record SAYS is the
 * plugin's; core does not open it.
 *
 * `load` is the last snapshot that landed, or `null` on a first serve and on a
 * file that would not parse (core has already warned). `save` is ORDERED:
 * successive snapshots of one in-memory state land in the order they were handed
 * over, so a drain that persisted `queue:[B]` and then `queue:[]` cannot have
 * the empty lose the rename race to the earlier one and come back on the next
 * boot as a digest already posted. THE DOOR IS MINTED ONCE PER PLUGIN NAME, which
 * is what makes that true: the chain that orders the writes lives on the door, so
 * a second door is a second chain and orders nothing against the first.
 * The save effect settles only when its own write lands and returns the core
 * refusal when it does not; a gesture can never be told success for queued IO.
 *
 * It was minted per CALL — every save started a fresh chain and the ordering this
 * paragraph promised was not happening at all — and then per ACTIVATION, which
 * closed the reachable half and left the other one open: a plugin that unloads
 * and comes back is two fibers writing ONE FILE, and the file does not care which
 * fiber a snapshot came from. Keyed by the NAME, because the name is what the
 * file is keyed by.
 */
export interface LocalState {
  readonly load: Effect.Effect<Record<string, unknown> | null>
  readonly save: (value: Record<string, unknown>) => Effect.Effect<void, Refusal>
  /**
   * ...AND A DIRECTORY BESIDE THE RECORD, for state that is a tree of files
   * another program writes rather than a note this plugin keeps — a browser
   * profile is the one tenant. Created on first read, owner-only, and the
   * same path on every serve of this directory; core sweeps it with the record
   * once the served directory is gone. What goes inside is the plugin's.
   *
   * It FAILS rather than answering a path it could not make private, and it
   * fails on a serve that keeps no machine-local state at all: a plugin that
   * needs a directory is a plugin that must say it has none.
   */
  readonly directory: Effect.Effect<string, LocalRefusal>
}
/** Why {@link LocalState.directory} has no directory to give, in a sentence. */
export interface LocalRefusal extends Refusal {
  readonly why: string
}
export const LocalState = serviceTag<LocalState>("localState")

/**
 * WHAT TO ASK THIS HOST WHEN A CONVERSATION OPENS — the door that replaced
 * `probe()`.
 *
 * `probe` had to answer both halves at once, an invariant with an incident
 * behind it: a caller that asked once for the entry to hand over and again for
 * the sentence would start somebody's daemon twice per conversation and could
 * answer the two questions about two different instants. ONE READING per session
 * open is that invariant for free — {@link Probed}'s two fields come off one
 * answer, because there is only one answer in hand to read.
 *
 * ## WHAT IS REGISTERED IS THE ASKING, and not the answer
 *
 * A plugin hands over the Effect it WOULD run rather than what it found, and the
 * reasons are two. The list is collected per SESSION OPEN, so a plugin that
 * unloaded between conversations contributes nothing to the next one without
 * anybody keeping a second list. And the asking is then the caller's to
 * schedule: `olai-plugin-chat` runs them with a bounded concurrency because a probe
 * starts a subprocess on the session-open path, and running them one after
 * another would multiply that window by the number of plugins — the same defect
 * the bound exists to prevent, with a different shape.
 *
 * ## THE TWO THINGS THIS DOOR USED TO HAVE THAT NO OTHER DID
 *
 * A plugin SIGNED ITS OWN NAME here — `start.asking.push({ name, ask })` — where
 * every other keyed door reads the word off the fiber and gives the caller no
 * parameter to put one in. And `ask` answered a PROMISE, where everything else a
 * plugin hands over is an Effect.
 *
 * Both were the same fact about the shape: it was a WATERFALL over a plain
 * record, so what a link put in the record was whatever the record's type said,
 * and neither the stamp nor the effect channel was anything the door could
 * enforce. Both are gone, and what fixed them is that this stopped being a
 * waterfall.
 *
 * ## Why a keyed REGISTRATION rather than a waterfall
 *
 * The waterfall's own powers — transform what the later links see, decline to
 * call through and short-circuit the rest — were never used here and could not
 * honestly be: the order the links run in is the order two dynamic imports came
 * back in, so a link that short-circuited would silence a set of plugins that
 * moved between boots. What this event actually is is a COLLECTION, and a
 * collection keyed by the calling plugin is the shape every other door on this
 * page already has: `Kinds`, `Wakes`, `Watching`, `Surfaces`.
 *
 * So the name is stamped by the provision, out of the word the registry bound
 * the fiber under, and there is no parameter to put one in; the registration is
 * a finalizer on the calling plugin's scope, so a plugin that unloads stops
 * being asked; and `ask` is an Effect because everything a plugin hands core is.
 *
 * The waterfall PRIMITIVE stays where it was (`@olai/effect-cordis`), because it
 * is the translation of a Cordis dispatch mode rather than this event's
 * mechanism — the delivery policy the design names next (`chat/deliver`, whose
 * rules genuinely do short-circuit one another) is what it is for.
 */
export interface SessionStart {
  /**
   * Ask this host, once per conversation opening, for as long as the calling
   * plugin is loaded.
   *
   * IT NEVER FAILS: every way of failing is an ARM of {@link Probed}, which is
   * the whole reason that type has two fields rather than an error channel —
   * "the tool is not here" is an answer and not a fault, and "it is here and
   * would not work" is a SENTENCE somebody has to read.
   *
   * AND NOTHING CONTAINS A PROBE THAT DIES, which is why the type is the whole
   * of the contract rather than a preference. This line used to end "a probe
   * that dies is contained by the caller and costs that plugin its row", and no
   * such containment exists: the chain from here is `askingAt`
   * (`@olai/server`'s `probes.ts`) into `olai-plugin-chat`'s `probed`, which is an
   * `Effect.forEach` with no `catchAllDefect` anywhere on it, and its answer is
   * awaited inside `session/new`. So a defect here does not cost one plugin its
   * row — it fails the conversation open, for every plugin and for the person.
   *
   * Answer the arms. A probe that cannot say what it found says
   * `{ server: null, missing: … }` and describes the failure in `missing.why`,
   * which is the sentence somebody reads; a probe that throws is a bug in that
   * plugin with a blast radius this door cannot shrink for it.
   */
  readonly ask: (probe: Effect.Effect<Probed>) => Effect.Effect<void, never, Scope.Scope>
}
export const SessionStart = serviceTag<SessionStart>("session-start")

/**
 * ONE THING TO ASK, as the collector holds it — the plugin's own word and the
 * Effect it registered.
 *
 * THE NAME IS FOR THE LOG LINE and for the ORDER, and for nothing else. What a
 * roster row is called comes off the ANSWER, where whoever found the server
 * named it.
 *
 * IN NO ORDER, and the line that said otherwise is worth keeping as a warning:
 * it read "pushed in dispatch order, which is registration order, which is the
 * bundle's". The first two clauses were true and the third does not follow — a
 * plugin registers when its `apply` runs, and a row's `apply` runs when the
 * loader's `import()` for that row comes back. Two rows raced, a conversation
 * drew the winner, and the servers a session reported changed between boots of
 * one serve. Nothing that reads {@link Plugins.sessionStart} may take the order
 * it arrives in as meaningful; imposing one is the composition root's, against
 * the build's own list of rows.
 */
export interface Asked {
  readonly name: string
  readonly ask: Effect.Effect<Probed>
}

/**
 * THE LEDGER — what is waiting, record these with this writer, push.
 *
 * Core defines the door and does not stand behind it. The git row offers it;
 * `ops.commit` / `ops.push` call through it and refuse in words when nobody
 * is mounted, which is what `GIT_OFF` used to say with a mode.
 *
 * Types are structural rather than `@olai/format`'s: this package does not
 * import the floor, and a request that has a message and a list of paths is
 * the whole of what a record needs.
 */
/** One waiting outline, in the two names it has — see {@link Ledger.waiting}. */
export interface WaitingOutline {
  /** Served-root-relative: the store's own key, and what a plugin knows a file
   *  by. */
  readonly file: string
  /** Repository-root-relative: what a commit request names. */
  readonly path: string
}

export interface Ledger {
  /** A write landed and is waiting. No-op when the ledger has not yet opened. */
  readonly wrote: (writer: string) => void
  /** Why that write is not in the history — always a sentence. */
  readonly whyWaiting: (writer: string) => Effect.Effect<string>
  /**
   * WHAT IS WAITING, IN BOTH NAMES EVERY OUTLINE HAS — the name olai's own set
   * uses (served-root-relative, which is the only name a plugin knows its files
   * by) and the name git and a commit request use (repository-root-relative).
   *
   * THE PAIR RATHER THAN ONE OF THEM, and this is the whole of why the member
   * exists: a caller that wants to commit exactly the files it wrote knows them
   * as the set does, and the commit door takes them as git does, and the two are
   * the same string only when olai serves the repository root. A caller left to
   * build the other spelling itself would be guessing at a subdirectory.
   *
   * UNFAILING and empty where nobody records anything: what is waiting is a
   * question a reader is entitled to an answer to, and "nothing" is the honest
   * one for a directory with no history.
   */
  readonly waiting: Effect.Effect<ReadonlyArray<WaitingOutline>>
  /** Record what is waiting, or exactly these paths, signed by this writer. */
  readonly record: (
    request: { readonly message?: string; readonly paths?: ReadonlyArray<string> },
    writer: string,
  ) => Effect.Effect<unknown>
  readonly push: Effect.Effect<unknown>
  readonly resume: Effect.Effect<void>
  /**
   * KEEP THE QUIET WINDOW SHUT for as long as the caller's scope is open, so a
   * caller that is about to write several times and then commit them itself does
   * not have the window commit half of it in between — under `commit: auto`,
   * where the window is what records writes nobody asked about.
   *
   * AN ACQUISITION, so it is taken and released by the ordinary scope rules and
   * there is no way to leave one out: the release is registered in the same step
   * that takes it (`@olai/plugin-api`'s acquisition rule). HELD PER LEDGER — a
   * count rather than a flag, so a second holder cannot release the first's —
   * which is what makes the replacement note below a fact about this door rather
   * than a caveat about directories.
   *
   * TWO FACTS A CALLER MUST KNOW. Where nobody stands behind {@link Ledger} the
   * acquisition succeeds and holds nothing (there is no window to keep shut);
   * and a ledger REPLACED while a hold is out starts unheld, because the hold
   * was state on the ledger that left — so a git restart mid-hold may produce
   * one `auto` commit beside the caller's own. Both are argued in
   * `website/docs/architecture/cordis.md`.
   *
   * A person's Commit button is never blocked by one: this closes the TIMER,
   * not the door. Holding is a statement about writes nobody asked about.
   */
  readonly hold: Effect.Effect<void, never, Scope.Scope>
}
export const Ledger = serviceTag<Ledger>("ledger")

/** The headers a request arrived with, as a server hands them over — one
 *  value, a repeated name's values, or nothing. Structural for {@link Ledger}'s
 *  reason: this package imports neither a platform's HTTP types nor the
 *  surface's. */
export interface RequestHeaders {
  readonly [name: string]: string | ReadonlyArray<string> | undefined
}

/** WHO A REQUEST IS, already resolved — a login, what to call them, and the
 *  picture whoever stands behind {@link Identity} settled on (`null` being the
 *  silhouette a chip draws itself). The same three fields the surface's `Who`
 *  carries, spelled here because this package does not import the surface. */
export interface Person {
  readonly login: string
  readonly name: string | null
  readonly picture: string | null
}

/**
 * THE MATCHER — this query, over this reading, answered.
 *
 * Core defines the door and does not stand behind it. The search row offers it;
 * `search.nodes` and the `search_nodes` tool are one member and one table entry
 * that call through it, and refuse in words when nobody is mounted — which is
 * the state a serve minus this row is in, at all five doors at once.
 *
 * ## Why the payloads are opaque, and what checks them instead
 *
 * Everything a search says is `@olai/format`'s — a `Reading`, a `SearchRequest`,
 * a `KindVocabulary`, a `SearchAnswer` — and this package does not import the
 * floor, for the reason its manifest gives and {@link Vault.revision} argues at
 * length: the vocabulary travels as DATA, and a floor package that imported it
 * would be the format learning what a terminal is. Naming the fields
 * structurally would buy nothing either, because `derived: unknown` is not
 * assignable to `derived: Derived` and both ends would be back to a cast.
 *
 * So the four are `unknown` here and TYPED AT BOTH ENDS: `@olai/ops` spells the
 * door with the floor's own types (`Search` there), the row's `apply` satisfies
 * that spelling, and the composition root is the one file holding both — which
 * makes a drift between them a type error in one place rather than a field that
 * type-checks clean and arrives `undefined`. It is the {@link Ledger}
 * arrangement with a wider vocabulary, and the same single `as`.
 *
 * ## One call, and the reading comes IN
 *
 * A door that read the vault for itself would answer a revision of its own
 * choosing — and search's whole correctness argument is that the candidates and
 * the records they are resolved against are one snapshot (`olai-plugin-search`'s
 * `table.ts`: *it follows the reading at the door*). So the caller hands over
 * the very reading the answer is about, the clock it is asking at, and the
 * kind vocabulary this serve runs, and gets an answer about that reading.
 */
export interface Search {
  readonly nodes: (ask: {
    /** The `Reading` this answer is about — both halves, because a query
     *  answers with records and documents. */
    readonly at: unknown
    /** The `SearchRequest`: the query text, the scope, the cap, the arm. */
    readonly query: unknown
    /** When it is being asked, as the format's own stamp — what the grammar's
     *  relative words count from (`date:yesterday`). */
    readonly now: string
    /** The `KindVocabulary` this serve runs, because `prop:` reads what a key
     *  is declared as to decide between a span and an equality. */
    readonly kinds: unknown
  }) => Effect.Effect<unknown>
}
export const Search = serviceTag<Search>("search")

/**
 * WHERE AN OPTIONAL VIEW OF THE SET REGISTERS — the door a row that PROVIDES
 * one tells the store about it through, and the vault's half of the audit's §5.
 *
 * ## Why the arrow points this way
 *
 * The store is built over two readings that may have nobody behind them: where
 * a write is RECORDED ({@link Ledger}) and what a query is ANSWERED BY
 * ({@link Search}). Neither can be a `needs` on the vault row — git needs the
 * vault, so requiring its ledger would be an activation cycle, and the file’s row selection
 * composes serves with neither.
 *
 * It was a LOOKUP: `HostServices.current(Ledger)`, over the whole host, for a
 * key the vault never declared. What replaced it cannot be a component of the
 * vault either, and the reason is worth writing down because it is not obvious:
 * a row's report folds its components, and a row that reads `waiting` is a row
 * the roster reports as not running — so a vault with an optional integration
 * short of its provider would stop being loaded by the tab at all.
 *
 * So the PROVIDER registers, which is the shape every other table on this page
 * already has ({@link Kinds.register}, {@link Surfaces.register},
 * {@link Wakes.register}): git and search already name `Vault`, so they are
 * already waiting for this row, and registering costs them no new wait. The
 * registration is a finalizer on the CALLING plugin's scope, so a provider that
 * unloads takes its view with it and the store falls back to refusing in the
 * vault's own words.
 *
 * ONE VIEW EACH, and a second registration of either is REFUSED — a defect, the
 * way every other double-claim on this page is one: two rows answering "where is
 * this write recorded" would resolve silently in favour of whichever mounted
 * last. That sentence stood here for a commit while the implementation wrote
 * unconditionally; it is `olai-plugin-vault`'s `views.ts` that keeps it.
 *
 * ONE TABLE PER VAULT ACTIVATION is the other half, and it is the vault's to
 * keep rather than this door's: what a provider registers into belongs to the
 * activation that stood behind this key, so two hosts in one process are two
 * tables. A module variable would be private to a package and owned by nobody.
 */
export interface VaultViews {
  /** Record writes through this ledger, for as long as the calling plugin is
   *  loaded. */
  readonly ledger: (door: Ledger) => Effect.Effect<void, never, Scope.Scope>
  /** ...and answer queries with this matcher, the same way. */
  readonly search: (door: Search) => Effect.Effect<void, never, Scope.Scope>
}
export const VaultViews = serviceTag<VaultViews>("vault-views")

/**
 * THE SERVED DIRECTORY, AS A ROW THAT MAY BE WITHOUT ONE READS IT — the narrow
 * broker §5 permits, and MCP's half of the same finding.
 *
 * ## Why a broker here and a registration one door up
 *
 * The vault's two views could invert, because their providers already wait for
 * the vault. MCP's cannot: the protocol server, its carrier, its route and its
 * ticket mint stand up on a serve with **no vault at all**, and a vault that
 * registered its gate with the transport would be the directory knowing what an
 * MCP endpoint is.
 *
 * A COMPONENT cannot do it either, for {@link VaultViews}' reason: a row that
 * reads `waiting` is reported as not running, and `/mcp` must keep answering
 * through a failed vault and a provider stopped by its session switch.
 *
 * So this is the audit's other permitted answer — *a service whose documented
 * job includes handling the arrival and departure of its backing providers*. Its
 * job is exactly that and nothing else: TWO readings about ONE provider, named
 * in the type, where `HostServices` was `current<A>(key: ServiceKey<A>)` and a
 * row could reach anything at all with nothing in its `needs` to say so.
 *
 * BOTH ARE READ PER CALL, because the roster moves under a standing connection:
 * a vault switched off mid-session must refuse the NEXT tool call rather than
 * the one after the next reconnect.
 */
export interface Served {
  /** The directory this serve opened, or nothing. Opaque here for
   *  {@link Directory}'s reason — the vocabulary belongs to the floor. */
  readonly directory: () => unknown | undefined
  /** ...and its write gate, as {@link Ops.gate} carries it. */
  readonly gate: () => unknown | undefined
}
export const Served = serviceTag<Served>("host.served")

/**
 * IDENTITY — who is this request, from the headers it arrived with.
 *
 * Core defines the door and does not stand behind it. The identity row offers
 * it; the listener reads it at the upgrade (the per-connection `who.get`), the
 * plain-HTTP door reads it at `GET /olai/who`, and the MCP route reads it to
 * attribute a write to whoever the proxy in front says made it. No row mounted
 * is every request being nobody — which is exactly what a serve with no proxy
 * in front of it already was, so the absence needs no second vocabulary.
 *
 * WHICH names are trusted and WHICH picture a person wears are the offering
 * row's, whole: header names, an avatar template and a gravatar are how a
 * DEPLOYMENT is wired, and core knowing any of it is the second place that
 * decides it.
 *
 * ## `headers` IS READ PER ACCEPT, and there is no seam left
 *
 * A websocket carries what the upgrade was allowed to keep, and that allowlist
 * used to be fixed when the port bound — so a row offering this door mid-serve
 * named its headers at the NEXT START, the bargain {@link Agents} still takes
 * one door up. juspay/kolu#2229 closed it: `@kolu/surface-app`'s
 * `upgradeHeaders` takes a thunk read at each accept, core hands it
 * `() => identity().headers`, and a row switched on at the panel is read by the
 * next upgrade. Flipping the row OFF was always immediate, because every
 * reading goes back through {@link Identity.who} and there is nobody behind it
 * any more; switching it ON is now immediate too, for the socket as well as for
 * the two doors that read a raw request (`GET /olai/who` and `/mcp`, which have
 * no allowlist at all and always followed the row both ways).
 *
 * WHAT A LIVE LIST COSTS is worth knowing where the door is declared: a list
 * this seam cannot serve — a name outside HTTP's grammar, one wire header named
 * twice — cannot take a socket down without one row's defect reaching every
 * other tenant of the wire, so upstream serves that connection with NO named
 * headers and narrates the refusal. What is NOT quiet is the serve that came up
 * that way: the composition root spends the framework's own
 * `checkUpgradeHeaders` on the list it starts with, so an operator's typo stops
 * the boot rather than every socket. A row is asked for names, never for a
 * check — the grammar is the framework's, and a row holding an opinion about it
 * would be a second one to keep in step.
 */
export interface Identity {
  /** The header names this deployment trusts, unique — the allowlist the
   *  upgrade takes, in whatever order the offering row lists them. */
  readonly headers: ReadonlyArray<string>
  /** Who this request is, or nobody. A function of the headers it is handed,
   *  so one reading answers a socket's upgrade, an HTTP door and an MCP
   *  dispatch. */
  readonly who: (headers: RequestHeaders) => Person | null
}
export const Identity = serviceTag<Identity>("identity")

/**
 * THE DOORS A ROW MAY STAND BEHIND — a CLOSED table, and the closedness is
 * most of the safety.
 *
 * Five of them are the chat row's: what engines this build seats, where a
 * doorbell may deliver, what a plugin may be told a conversation did, what to
 * ask this host when one opens, and where the agent fetcher hands over what it
 * fetches. Then there are the git row's ledger, the search row's matcher and
 * the identity row's reading of who is looking. The set of core keys is
 * closed; their providers are replaceable.
 * Plugins contribute new keys through Offers.own, under their own namespace.
 */


/**
 * PROVIDING A SERVICE WITHOUT HANDING OVER THE HOST.
 *
 * A plugin gets Offers, never provide or openHost. A host would let it mount
 * a fiber under another name, forging the identity that keyed services use
 * for registrations. The bridge reads that identity from the calling fiber;
 * this door exposes neither a host nor a provider-name argument.
 *
 * Two independent choices meet here: offer selects a core-defined key from
 * OFFERABLE; own composes a new key from the fiber name and a local word.
 * Any row may provide a core door. Cordis refuses a second provider, and
 * both paths share the same activation, conflict reporting and scoped undo.
 * The bridge withholds provisions until initialization succeeds and awaits
 * dependent cleanup before releasing the provider resources.
 *
 * serviceTag is deliberately part of the plugin vocabulary: a consumer
 * names a plugin-owned key and its shape once, then uses that tag in needs
 * and yields it in apply. Minting a tag only names a dependency; it grants
 * no provision or host access. Offering remains a stamped capability the
 * provider must explicitly name in needs.
 */
export interface Offers extends OwnServices {
  /**
   * A browser contract discoverable without running browser code on the server.
   * The declaration promises that this plugin authors these local words; the
   * same namespace grammar and owner stamp apply as for own. It does not
   * provide a server dependency, validate the browser implementation's shape,
   * or prove that any tab loaded or activated that implementation.
   *
   * This is why inspect says `declared`, not `provided`. Browser activation
   * belongs to each tab's host and its panel; discovery belongs to the server
   * an agent can ask without opening a tab. Unloading the declaring scope
   * withdraws its entries, so discovery does not retain a stopped author's
   * claims. Built plugins share their word constants between both halves.
   */
  readonly browser: (words: ReadonlyArray<string>) => Effect.Effect<void, never, Scope.Scope>
  /** Stand behind one door, for as long as the calling plugin is loaded. */
  readonly offer: {
    (key: typeof ConfigurationSource, door: Provision<ConfigurationSource>): Effect.Effect<void, never, Scope.Scope>
    (key: typeof Conversations, door: Provision<Conversations>): Effect.Effect<void, never, Scope.Scope>
    (key: typeof VaultSettings, door: Provision<VaultSettings>): Effect.Effect<void, never, Scope.Scope>
    (key: typeof Ops, door: Provision<Ops>): Effect.Effect<void, never, Scope.Scope>
    (key: typeof Vault, door: Provision<Vault>): Effect.Effect<void, never, Scope.Scope>
    (key: typeof Directory, door: Provision<Directory>): Effect.Effect<void, never, Scope.Scope>
    (key: typeof Agents, door: Provision<Agents>): Effect.Effect<void, never, Scope.Scope>
    (key: typeof AgentFetching, door: Provision<AgentFetching>): Effect.Effect<void, never, Scope.Scope>
    (
      key: typeof Deliveries,
      door: Provision<DeliveryDoor>,
    ): Effect.Effect<void, never, Scope.Scope>
    (
      key: typeof SessionStart,
      door: Provision<SessionStart>,
    ): Effect.Effect<void, never, Scope.Scope>
    (key: typeof Watching, door: Provision<Watching>): Effect.Effect<void, never, Scope.Scope>
    (key: typeof Ledger, door: Provision<Ledger>): Effect.Effect<void, never, Scope.Scope>
    (key: typeof Search, door: Provision<Search>): Effect.Effect<void, never, Scope.Scope>
    (key: typeof VaultViews, door: Provision<VaultViews>): Effect.Effect<void, never, Scope.Scope>
    (key: typeof Identity, door: Provision<Identity>): Effect.Effect<void, never, Scope.Scope>
  }
}
export const Offers = serviceTag<Offers>("offers")

/**
 * AN MCP SERVER TO HAND A SESSION, in olai's terms — the vault's own tools, as an
 * address and a bearer token.
 *
 * ## Re-declared here rather than imported, and that is the fence rather than a
 * ## duplication
 *
 * The shape is `olai-plugin-chat`'s (`agent.ts`'s `ToolServer`, which `mcpServersOf`
 * renders into what the protocol wants). This package may not import it and never
 * will: `olai-plugin-chat` is on its way to being a ROW, and a core tag that imported a
 * plugin-to-be would be the registry arrow pointing backwards — the exact cycle
 * `@olai/plugin-api` names no plugin in order to avoid.
 *
 * Three fields, structurally identical, and contravariance makes the agreement
 * the STRONG direction: whoever completes {@link PluginsConfig.tools} hands over
 * a value that has to satisfy both spellings at the composition root, so a drift
 * between them is a type error in the one file that holds both.
 */
export interface ToolServer {
  readonly name: string
  readonly url: string
  /** THE SAME SERVER, with every tool listed and called under its jointless
   *  name (`@olai/plugin-api/tool-names`'s `jointless`): `markdown_read` is
   *  `markdownRead` there. Handed to an engine whose wire cannot tell where a
   *  server's name ends in `mcp_<server>_<tool>` ({@link Registering.toolNames}).
   *  Same roster, same bearer rules, one owner with {@link url}. */
  readonly jointless: string
  /** Presented as a bearer token. The route is on the same loopback listener as
   *  everything else, and a WRITE surface any page could POST at is a different
   *  bargain from a read-only one. */
  readonly token: string
}

/** Static display contract; the catalogue provider owns the live lookup. */
export interface Advertised { readonly title: string; readonly owner: string }

/**
 * THE VAULT'S OWN MCP TOOL SERVER, once the listener has bound.
 *
 * AN EFFECT THAT WAITS, and that is the design rather than a convenience. The
 * address is not knowable until `listen` returns, which is long after every
 * plugin fiber was mounted — so the tag is PROVIDED EARLY and RESOLVED LATE.
 *
 * The earliness is load-bearing and it has a defect behind it. A plugin naming a
 * key nobody has provided sits PENDING, and the vocabulary is read two statements
 * after the bundle is mounted — so a `Tools` that only appeared after `listen`
 * would leave every plugin that named it un-applied at exactly the moment the
 * store's codec is built, and the codec holds its answer for the life of the
 * process. A tenant's property kind would go missing from a serve, silently,
 * until the next start.
 *
 * READING IT IS ALSO THE ONE SIGNAL CORE HAS THAT THE SERVE IS UP, which is what
 * a boot conversation wants to be gated on: the composition root's hand-kept
 * "the chat is built, the surface is bound, and only then is the agent started"
 * becomes an Effect dependency that a reader can see rather than a comment
 * guarded by a loud throw.
 */
export interface Tools {
  /** Deliberately carried by Tools rather than a second optional broker.
   * Null means no catalogue is serving, or the server/tool is not ours.
   * Resolve per call so withdrawal and replacement take effect immediately. */
  readonly advertised: (server: string, tool: string) => Advertised | null
  readonly server: Effect.Effect<ToolServer>
  /**
   * ...AND A CREDENTIAL FOR ONE SESSION.
   *
   * A node agent's door is the same write door loopback MCP has, under the
   * node's credential. The remaining rule is the keys on {@link Forbidden}: an
   * agent may not rewrite who is seated where, its own binding included. The
   * ENFORCEMENT is `@olai/ops`', between `plan` and `commit`; the CHANNEL is
   * a bearer the MCP route resolves per request; and what is minted here is
   * the pairing of the two, so a session handed this bearer reaches a door
   * that is the same face with that property rule on it.
   *
   * A FUNCTION AND NOT A VALUE, and it is read per request rather than
   * closed over. The list is asked because the keys a vault declares this
   * kind on may move mid-conversation — a migration row landing is a
   * different forbidden table, which is exactly the reading the plugin
   * holding the sessions has and core does not.
   *
   * `writer` is the session provider’s attribution, validated by the host’s
   * ledger vocabulary; the transport does not choose a plugin’s name.
   *
   * `about` is the item the session is seated on: the conversation a call
   * under this bearer comes from. A tool is handed it with each call, in the
   * open (`@olai/ops`' `CalledFrom`), so a plugin can say something back to the
   * conversation that asked; it is forgotten with the ticket.
   *
   * `release` is the session's own teardown, and it is the whole point of the
   * ticket being a value: reaping a node scope drops its MCP footprint in the
   * same breath rather than leaving a bearer alive for a session that is gone.
   */
  readonly ticket: (
    forbidden: () => ReadonlyArray<Forbidden>,
    writer: string,
    about: AgentItem,
    /** WHERE THIS SESSION'S WRITES MAY LAND, read per call: absent is the
     *  ordinary rule — the whole vault — and a value is a fence somebody raised
     *  for the span of their own work. Structurally `@olai/ops`' `Confinement`,
     *  which is where the fence is enforced and the argument for it is written;
     *  spelled out here because this package does not depend on that one. The
     *  caller that owns the sessions is the one that knows; core does not. */
    confined?: () => { readonly under: string; readonly says: string } | null,
    /** WHETHER THIS SESSION CHANGES ANYTHING AT ALL, read per call beside the
     *  fence: `null` is the ordinary conversation, and a value is one opened
     *  READ-ONLY ({@link Conversations.open}'s `readOnly`). The vault write
     *  door answers `closed` for every call it makes, and the MCP face refuses
     *  any other row's tool that mutates — except the keeping plugin's own,
     *  which is what `keeps` names. A THUNK for the fence's reason: the ticket
     *  outlives the reading, and what the vault says about this conversation
     *  can move under it. */
    readOnly?: () => Restricted | null,
  ) => MintedTicket
}
export const Tools = serviceTag<Tools>("tools")

/**
 * THE VAULT'S WRITE GATE, as narrow as the gestures that need it.
 *
 * ## What this is, and the door it deliberately is NOT
 *
 * `@olai/server`'s `runtime.ts` composed the things a plugin now owns: the
 * reading a message's armed ids are resolved against, the property write that
 * binds a node to a conversation, the page a plugin face draws, and the refusal
 * a person sees in their transcript when a tool call was turned down. They were composed there
 * because that was the only place both halves were in hand — and a plugin that
 * owns the conversation owns one of the halves.
 *
 * The complete gate is carried opaquely for core’s readers; the convenience
 * methods retain the gestures plugins already use. {@link PropWrite} is one key on one node, and
 * {@link reading} answers a value rather than the layer that produced it, so
 * those convenience methods do not add a second planner. What judges the write is
 * unchanged: the same planner, the same validator, the same ledger commit a
 * keystroke goes through, under the writer the composition root bound.
 *
 * ## THE READING IS OPAQUE, and it is {@link Vault.revision}'s bargain
 *
 * A reading is `@olai/format`'s `Reading`, which this package refuses as a
 * dependency for the reason its manifest gives. So the value travels `unknown`
 * and the plugin narrows it once, at its own edge, in its own file — which is
 * where a reader looking for what a half reads would go. As with the revision
 * door, the narrowing is a CLAIM and not a check, and this sentence is here so
 * nobody has to find that out.
 */
export interface Ops {
  /** The complete write gate — `@olai/ops`' own type, so a plugin that writes
   *  through it, a vault plugin included, holds the gate's real signature
   *  rather than casting. Every write it runs is planned, validated and
   *  committed exactly as a keystroke's is. */
  readonly gate: Gate

  /** THE READING every write is resolved against — one answer to "there is
   *  nothing loaded yet", shared with the tools and with a keystroke. */
  readonly reading: Effect.Effect<unknown>
  /** Read one page through core's standing cache. The request and answer are
   * opaque for the same dependency-direction reason as {@link reading}; a
   * plugin narrows both at its format boundary. */
  readonly page: (request: unknown) => Effect.Effect<unknown, Refusal>
  /** ONE PROPERTY, WRITTEN — see {@link PropWrite} on why the door is the
   *  gesture's shape rather than the layer's. */
  readonly prop: (write: PropWrite) => Effect.Effect<void, Refusal>
  /** Mint one document at a path the calling plugin derived from the current
   * reading. This is the second deliberately narrow write shape: it cannot
   * edit rows, properties, or an existing file. */
  readonly document: (file: string) => Effect.Effect<void, Refusal>
  /** A WRITE THIS SERVE REFUSED, for as long as the calling plugin is loaded.
   *
   *  ON THE WRITE GATE and not on the MCP server, because it is WRITES this is
   *  a property of: a second writer would report nothing. What a plugin makes of
   *  it is its own — the writer attribution lets chat leave web refusals at
   *  their requesting surface while drawing agent refusals in the transcript.
   *
   *  Contained here, like every other bus on this page: a handler that dies
   *  costs its plugin a line rather than the write its answer was about. */
  readonly refused: (
    handler: (refusal: Refused) => Effect.Effect<void>,
  ) => Effect.Effect<void, never, Scope.Scope>
}
export const Ops = serviceTag<Ops>("ops")

export const OFFERABLE = [
  ConfigurationSource,
  Conversations,
  VaultSettings,
  VaultViews,
  Ops,
  Vault,
  Directory,
  Agents,
  AgentFetching,
  Deliveries,
  SessionStart,
  Watching,
  Ledger,
  Search,
  Identity,
] as const

/** The vault row owns refusal subscriptions with its gate. */
export const opsEvents = () => broadcast<Refused>("a refused write")

/**
 * WHERE A PLUGIN SITS IN THE BUILD'S OWN LIST OF ROWS.
 *
 * Registration order is the order two dynamic `import()`s came back in — a fact
 * about the filesystem and the module cache on the day rather than about
 * `olai.yml` — and {@link Asked} records what that cost: a person reads these
 * lists, and a list that reshuffles itself between boots is a list nobody can
 * read twice. There is an e2e failure behind that sentence.
 *
 * Imposing the bundle's order was the composition root's job while the root owned
 * the tables. A plugin that owns them owns the readings, and it may not import
 * `@olai/bundle` — the registry imports every plugin, so the arrow cannot point
 * back. So the rank arrives as DATA, the same way the kind vocabulary does.
 *
 * A RANK AND NOT A ROW LIST, deliberately. `rows(): ReadonlyArray<string>` would
 * answer every question this one does and one more — who my siblings are — and
 * nothing in this tree should hand a plugin that. The next reader would key
 * something by it.
 *
 * A stranger ranks LAST rather than first, which is what an out-of-tree plugin
 * will want the day `olai plugin add` lands.
 */
export interface Bundle {
  readonly rank: (plugin: string) => number
  /** The word a row has now, for a word it had; any other word comes back as
   *  it is. A settings row or a chat restriction written under an old word is
   *  read as the row's and never rewritten. */
  readonly current: (word: string) => string
}
export const Bundle = serviceTag<Bundle>("bundle")

/**
 * WHAT A COMPOSITION ROOT HOLDS — the other end of every door above, plus the
 * host the bundle is mounted on.
 *
 * The registries are READ here and WRITTEN by the plugins, which is why they are
 * two different shapes rather than one: `Kinds` has a `register` and no `table`,
 * and this has a `table` and no `register`. A plugin cannot read the vocabulary
 * and a root cannot teach it a word.
 */
export interface Plugins {
  /** Where the fibers hang — handed to `@olai/bundle` to mount the rows on, and
   *  opaque to everybody. */
  readonly host: Host
  /** Runtime transitions, including asynchronous initialization completing. */
  readonly changes: Stream.Stream<void>
  /** Drain plugins before the composition root releases their host resources. */
  readonly close: Effect.Effect<void>
  /** Every word registered right now, composed. */
  readonly kinds: () => ReadonlyMap<string, ComposedKind>
  /** Every sibling composed right now, in registration order. */
  readonly composed: () => ReadonlyArray<Registered>
  /** What each ringing plugin declared, keyed by its name. A name with no entry
   *  is a plugin that wakes nobody, which is a whole plugin. */
  readonly declared: () => ReadonlyMap<string, Wake>
  /**
   * WHO STANDS BEHIND WHICH DOOR — the offers table, keyed by the service tag
   * and answering the plugin's name.
   *
   * Read by the composition root and by nothing else, for one question: which
   * rows would go `waiting` if this row were turned off. That is a JOIN of two
   * live readings — this one, and which keys each running fiber names — and it
   * is the sentence the panel's switch owes a person before they press it
   * (`@olai/surface`'s `BuiltPlugin.carrying`).
   *
   * KEYED BY THE DOOR because that is what the table IS: a door stands behind
   * one row, which is the claim {@link Offers.offer} refuses a second of. The
   * inverse — a plugin and the doors it holds — would be the same fact with the
   * uniqueness rule no longer visible in the shape.
   *
   * Core row offers and plugin-owned keys appear here. Host services are
   * provided before any row is mounted and are nobody's to hold, so a row can never be
   * carrying another on `clock`.
   */
  readonly offers: () => ReadonlyMap<string, string>
  /** Public discovery: the stable authoring catalog plus currently offered
   * plugin-owned keys. Ownership also tracks internal core doors, which this
   * catalog deliberately does not expose. */
  readonly serviceKeys: () => ReadonlyArray<string>
  /** Browser declarations owned by running server providers. */
  readonly browserKeys: () => ReadonlyArray<string>
}

/**
 * WHAT THE ROOT SUPPLIES, which is everything a plugin must not reach for
 * itself.
 *
 * ## Why it is one field per service rather than a shape
 *
 * Because the alternative is the composition root calling `provide(host,
 * Deliveries, plugin => …)` for itself, which puts the PER-PLUGIN KEYING back in
 * the root — and the keying is the fence. One package decides what a plugin's
 * own view of a service is; this interface is the price of that, and the price
 * is a field count.
 *
 * ## The late one is {@link ./runtime.ts}'s `Provision`, spelled
 *
 * `localStateFor` is `(plugin: string) => X`, which is the bridge's own name for
 * exactly that. It is typed with it rather than re-described, so a reader who has
 * met the shape once meets it once.
 *
 * ## ONE ANSWER TO "NOT READY YET", and this file no longer holds a second
 *
 * Browser providers publish their scoped services through Offers; a half that
 * precedes its provider simply sits `waiting` on the runtime's own mechanism. This file used to answer it a second way,
 * with a LOOKUP ASKED PER CALL, so `deliveries` was always present and answered
 * `[]` and a no-op where there was no chat.
 *
 * The fear behind that was a provider that might never exist: a machine with no
 * ACP agent builds no chat, and kolu and odu would sit PENDING for ever. What
 * answered it is that a chat is a ROW: the row always mounts, and the emptiness
 * moved inside the door — `scopes()` is the empty list and `deliver` is a no-op,
 * which is the same honest machine-without-the-tool answer, one closure further
 * in. A serve composed with no chat row is a different thing and is a RULING
 * rather than a defect: kolu sits `waiting`, and its row says on whose account.
 *
 * So the lookup is gone, and with it the field that fed it. PENDING is the
 * answer on both faces now.
 */
export interface PluginsConfig {
  /** The variables, as the process was started with them. */
  readonly vars: Record<string, string | undefined>
  /** ISO-8601, now. */
  readonly now: () => string
  /** This computer's name ({@link Machine}). OPTIONAL, and absent means a root
   *  with no computer of its own to name (every bench here): the name is
   *  `localhost`. */
  readonly machine?: string
  /** One plugin's machine-local record, by name — minted ONCE per plugin, which
   *  is what orders its writes. Where a machine keeps olai's own files is not a
   *  plugin's business. */
  readonly localStateFor?: Provision<LocalState>
  /**
   * THE VAULT'S MCP SERVER, COMPLETED AFTER `listen` — see {@link Tools}.
   *
   * A `Deferred` rather than a value or a thunk, because the two facts about it
   * are "not knowable yet" and "knowable exactly once", and that is what a
   * Deferred IS. A thunk answering `ToolServer | null` would put the waiting back
   * on every caller and give each of them a null arm to invent an answer for.
   *
   * OPTIONAL, and absent means NO LISTENER EVER: a root that serves nothing (the
   * headless faces, every bench in this tree) has no address, so {@link
   * Tools.server} never settles and a plugin gated on it stays gated. That is the
   * honest reading rather than a fabricated address, and it is not a failure —
   * nothing in a process with no listener was going to talk to one.
   */
  readonly tools?: Deferred.Deferred<ToolServer>
  /**
   * ...AND THE SESSION CREDENTIAL MINTED OFF IT — see {@link Tools.ticket}.
   *
   * A THUNK rather than a value, and it answers `null` until the listener has
   * bound, for the reason the address above is a `Deferred` and this is not: a
   * ticket is minted per SESSION, at a moment the plugin chooses, and a plugin
   * that spawned one before there was a face to mint against would be asking
   * for a bearer onto nothing. `null` is that state said out loud, and the one
   * caller refuses to seat a session on it rather than inventing one.
   *
   * OPTIONAL, and absent means NO CREDENTIAL EVER — the headless faces and
   * every bench, which have no MCP face to mint against.
   */
  readonly ticketFor?: (
    forbidden: () => ReadonlyArray<Forbidden>,
    writer: string,
    about: AgentItem,
    confined?: () => { readonly under: string; readonly says: string } | null,
    readOnly?: () => Restricted | null,
  ) => MintedTicket | null
  /** Optional live display lookup; absence means no tool is recognized as ours. */
  readonly advertisedFor?: Tools["advertised"]
  /**
   * WHERE EACH PLUGIN SITS IN THE BUILD'S LIST OF ROWS — see {@link Bundle}.
   *
   * OPTIONAL, and absent means ONE RANK FOR EVERYBODY: a root with no bundle
   * behind it has no list to be a position in, and `Array.prototype.sort` is
   * stable, so a plugin sorting by it gets arrival order back. A default of `0`
   * rather than a refusal, because "this root has no opinion" is a real state
   * (every bench here) and not a misconfiguration.
   */
  readonly rank?: (plugin: string) => number
  /**
   * THE WORD A ROW HAS NOW, for a word it had — see {@link Bundle.current}.
   *
   * OPTIONAL, and absent means EVERY WORD IS ITS OWN: a root with no bundle
   * behind it has no old words to know, and the identity is the honest answer
   * (every bench here).
   */
  readonly current?: (word: string) => string
  /** Told after every surface register and every dispose — the composition
   *  root's re-compose. Absent on a runtime nobody is serving from, which is
   *  every test that only wants the table. */
  readonly changed?: () => void
  /** One injectable per plugin, keyed by the plugin's name — a test's, never a
   *  product serve's. */
  readonly dials?: Readonly<Record<string, unknown>>
}

/**
 * OPEN THE PLUGIN RUNTIME — the host, the services on it, and the doors back.
 *
 * SCOPED, because every `provide` is: the services stand for as long as the
 * enclosing scope is open, and a plugin whose service is revoked unloads. In a
 * serve that scope is the serve's, which is the whole process.
 *
 * NOTHING IS MOUNTED HERE. What plugins this build has is `@olai/bundle`'s
 * question, and it is asked of {@link Plugins.host} on the next line up — this
 * function has never heard of a row.
 */
export const openPlugins = (
  config: PluginsConfig,
): Effect.Effect<Plugins, never, Scope.Scope> =>
  Effect.gen(function*() {
    const host = yield* openHost

    yield* provide(host, Env, (plugin) => ({
      vars: config.vars,
      dial: config.dials?.[plugin],
    }))
    yield* provide(host, Clock, () => ({ now: config.now }))
    yield* provide(host, Machine, () => ({ name: config.machine ?? "localhost" }))
    /**
     * THE DOORS THAT CORE DOES NOT PROVIDE, which is the whole
     * of this phase and reads here as an absence.
     *
     * Four of {@link OFFERABLE} are the chat row's to keep; {@link Ledger} is
     * the git row's, {@link Search} the search row's and {@link Identity} the
     * identity row's; Vault and Directory belong to the vault row. Offered from the
     * offering plugin's own `apply`
     * ({@link Offers}). Core standing behind them was scaffolding
     * with a date on it: a stand-in whose door was `undefined` answered every
     * question with nothing — no scopes, no doorbells, and a delivery that
     * resolved into `Effect.void` — so a serve composed without a chat looked to
     * kolu and odu exactly like a serve with one that never rang. That is the
     * silence this arrangement was meant to prevent, wearing the shape of the
     * thing it prevented.
     *
     * WHAT IS TRUE INSTEAD is what the fibers already say: a plugin that names
     * `deliveries` with no row behind it is `waiting`, the reading names the tag
     * it is waiting on, and the preferences panel says on whose account. Under
     * a policy selecting only kolu alone, kolu is waiting — the paper's rule, and its
     * accepted cost.
     */

    const kindListeners = new Set<() => void>()
    const kinds = registry<string, ComposedKind>(() => { for (const notify of kindListeners) notify() })
    const kindChanges = Stream.callback<void>((queue) => Effect.acquireRelease(
      Effect.sync(() => {
        const notify = () => { Queue.offerUnsafe(queue, undefined) }
        kindListeners.add(notify)
        notify()
        return notify
      }),
      (notify) => Effect.sync(() => { kindListeners.delete(notify) }),
    ), { bufferSize: 1, strategy: "sliding" })
    yield* provide(host, Kinds, (plugin) => ({
      current: kinds.read,
      changes: kindChanges,
      register: (kind) =>
        Effect.suspend(() => {
          const word = kindWordOf(plugin, kind.kind)
          return kinds.claim(
            word,
            { ...kind, kind: word, claims: word, by: plugin },
            // REFUSED UNCONDITIONALLY, including a plugin claiming its own word
            // twice — which is the reachable half on a well-formed bundle, since
            // the prefix IS the row's id and the loader will not mount two rows
            // under one. A plugin that unloads and comes back is not this case:
            // its finalizer took the word out of the table before its `apply`
            // ran again.
            (already) =>
              `plugins: "${already.by}" and "${plugin}" both contribute the property `
                + `kind "${word}" — a vault declaring it would be judged by whichever `
                + "was composed last, which the assembly resolves silently.",
          )
        }),
    }))

    const siblings = registry<string, Registered>(config.changed)
    yield* provide(host, Surfaces, (plugin) => ({
      register: (sibling) =>
        siblings.claim(
          plugin,
          { ...sibling, name: plugin },
          () =>
            `plugins: "${plugin}" registered a second sibling surface — a plugin is `
              + "one sibling under one key, and the second would silently replace the "
              + "first.",
        ),
    }))

    // KEYED BY THE PLUGIN AND REFUSED THE SAME WAY, which it was not: this table
    // was a bare `set`, so a second declaration replaced the first silently and
    // the FIRST registration's finalizer then deleted the SECOND's entry. Both
    // are unreachable on a well-formed bundle for the reason the sibling above
    // gives — one row, one plugin, one `apply` — and the asymmetry with its three
    // neighbours was the only thing keeping it so.
    const wakes = registry<string, Wake>()
    yield* provide(host, Wakes, (plugin) => ({
      register: (wake) =>
        wakes.claim(
          plugin,
          // A registration is one activation, even when the module reuses its
          // constant declaration after unload. Readers can retain its lifetime.
          { ...wake },
          () =>
            `plugins: "${plugin}" declared a second wake — a plugin rings under one `
              + "declaration, and the second would silently replace the first.",
        ),
      // READ AFRESH, and the same `read` a composition root gets: this table has
      // one truth and both ends of the wall are looking at it. A copy is handed
      // over, so a reader that wrote into it would be writing into its own.
      declared: Effect.sync(wakes.read),
      current: wakes.read,
    }))

    // WHAT IS WAITING ON THE PERSON ({@link Attention}) — keyed by the list
    // (the plugin's name, or `<plugin>.<list>`) and refused the same way a
    // second wake is. Each registration's `read` and `whole` go through a gate
    // of its own, so a reader holding an old copy of the table cannot call into
    // a plugin that has left: nothing new starts, and a reading already
    // running is cut before that plugin's resources close.
    const attentionListeners = new Set<() => void>()
    const attentionPulse = () => { for (const notify of attentionListeners) notify() }
    const sources = registry<string, AttentionEntry>(attentionPulse)
    const rankOf = config.rank ?? (() => 0)
    let sortedFrom: ReadonlyMap<string, AttentionEntry> | null = null
    let sorted: ReadonlyArray<AttentionEntry> = []
    const attentionChanges = Stream.callback<void>((queue) => Effect.acquireRelease(
      Effect.sync(() => {
        const notify = () => { Queue.offerUnsafe(queue, undefined) }
        attentionListeners.add(notify)
        notify()
        return notify
      }),
      (notify) => Effect.sync(() => { attentionListeners.delete(notify) }),
    ), { bufferSize: 1, strategy: "sliding" })
    yield* provide(host, Attention, (plugin) => ({
      register: (source) => Effect.gen(function*() {
        if (source.list !== undefined && !ATTENTION_LIST.test(source.list)) {
          return yield* Effect.die(new Error(`plugins: "${plugin}" named an attention list ${JSON.stringify(source.list)} — `
            + "a list's name is lowercase letters, digits and hyphens, starting with a letter."))
        }
        const key = source.list === undefined ? plugin : `${plugin}.${source.list}`
        const shut = yield* gate(plugin, "an attention source")
        const whole = source.whole
        let moved = 0
        /** ONE ANSWER OF A LIST'S, THROUGH THE GATE its registration holds: a
         *  call that dies says so and answers `failed`; one never started, or
         *  cut because its plugin is stopping, answers `leaving`. */
        const answered = <A>(call: () => Effect.Effect<A>, failed: A, leaving: A, what: string): Effect.Effect<A> => shut.through(
          Effect.catchCause(
            Effect.suspend(call),
            (cause) => Effect.as(Effect.logWarning(`plugins: "${plugin}" failed on ${what}`, cause), failed),
          ),
          (started) => started === undefined
            ? Effect.succeed(leaving)
            : Effect.map(Fiber.await(started), (exit) => Exit.isSuccess(exit) ? exit.value : leaving),
        )
        const entry: AttentionEntry = {
          plugin,
          key,
          ...(source.list === undefined ? {} : { list: source.list }),
          said: source.said,
          order: source.order,
          ...(source.href === undefined ? {} : { href: source.href }),
          ...(source.tools === undefined ? {} : { tools: [...source.tools] }),
          ...(source.acts === undefined ? {} : { acts: [...source.acts] }),
          moved: () => moved,
          // A READ THAT DIES OR ANSWERS NO LIST OF ITEMS is one notice line: the
          // list cannot say what waits, which is not "nothing waits". A read
          // never started, or cut because its plugin is stopping, answers
          // nothing: that list is leaving.
          read: (day) => answered(
            () => Effect.map(Effect.suspend(() => source.read(day)),
              (reading) => Array.isArray((reading as AttentionReading | undefined)?.items) ? reading : unread(source.said)),
            unread(source.said),
            NOTHING_WAITING,
            "an attention reading",
          ),
          ...(whole === undefined ? {} : {
            whole: (day: string) => answered(() => whole(day), undefined, undefined, "its whole attention list"),
          }),
        }
        yield* sources.claim(key, entry, () => source.list === undefined
          ? `plugins: "${plugin}" registered a second attention source — a plugin hands in `
            + "one unnamed list, and the second would silently replace the first; name each list."
          : `plugins: "${plugin}" registered the attention list "${source.list}" twice — `
            + "each list's name is used once, and the second would silently replace the first.")
        return {
          changed: Effect.sync(() => {
            if (sources.read().get(key) !== entry) return
            moved++
            attentionPulse()
          }),
        }
      }),
      current: () => {
        const table = sources.read()
        if (table !== sortedFrom) {
          sortedFrom = table
          sorted = [...table.values()].sort((a, b) => a.order - b.order || rankOf(a.plugin) - rankOf(b.plugin))
        }
        return sorted
      },
      changes: attentionChanges,
    }))

    // This table reports ownership; Cordis itself refuses duplicate providers.
    const offered = new Map<string, { readonly plugin: string }>()
    const browserKeys = registry<string, string>()
    yield* provide(host, Offers, (plugin) => {
      const stand = <Shape>(key: ServiceKey<Shape>, door: Provision<Shape>) =>
        Effect.suspend(() => {
          const owner = { plugin }
          return offer(key, door).pipe(
            Effect.catchDefect((defect) => {
              return Effect.die(!(defect instanceof OfferConflict) ? defect : new Error(
                `plugins: "${defect.owner}" and "${plugin}" both offer "${key.cordis}" — a `
                  + "service stands behind one row, and the second would leave every "
                  + "plugin that named it holding whichever was mounted last.",
              ))
            }),
            Effect.andThen(Effect.acquireRelease(
              Effect.sync(() => { offered.set(key.cordis, owner) }),
              () => Effect.sync(() => { if (offered.get(key.cordis) === owner) offered.delete(key.cordis) }),
            )),
          )
        })
      return {
        own: ownService(plugin, stand),
        browser: (words) => Effect.forEach(words, (word) =>
          Effect.flatMap(ownedKey(plugin, word), (key) => browserKeys.claim(key, plugin, () =>
            `plugins: "${plugin}" declared browser service "${key}" twice`,
          )),
          { discard: true },
        ),
        offer: <Shape>(key: ServiceKey<Shape>, door: Provision<Shape>) => Effect.suspend(() => {
          if (!OFFERABLE.some((one) => one.cordis === key.cordis)) {
            return Effect.die(new Error(
              `plugins: "${plugin}" offered to stand behind "${key.cordis}", which is `
                + "not one of the doors a row may hold. Use own for a plugin-owned key; "
                + "host services cannot be replaced by a plugin.",
            ))
          }
          return stand(key, door)
        }),
      }
    })

    yield* provide(host, Tools, () => ({
      // NEVER, and not a null: a root with no listener has no address, and a
      // plugin gated on one is gated for the life of that process. See
      // {@link PluginsConfig.tools}.
      server: config.tools === undefined ? Effect.never : Deferred.await(config.tools),
      // ...and NULL rather than never for the credential, because this one is
      // asked per session and a caller has somewhere to put the absence: a root
      // with no MCP face seats a session with no remaining write rule, which is
      // the state it was already in ({@link PluginsConfig.ticketFor}).
      advertised: (server, tool) => config.advertisedFor?.(server, tool) ?? null,
      ticket: (forbidden, writer, about, confined, readOnly) => config.ticketFor?.(forbidden, writer, about, confined, readOnly) ?? NO_TICKET,
    }))

    yield* provide(host, Bundle, () => ({ rank: config.rank ?? (() => 0), current: config.current ?? ((word) => word) }))

    // TWO READINGS ABOUT ONE PROVIDER, and the only lookup left in this file.
    // {@link Served} carries the whole of why it is allowed to be one: MCP is a
    // row that must stand up with no vault and cannot invert the arrow, and a
    // component would take the row out of the roster. Per call, because the
    // roster moves under a standing connection.
    yield* provide(host, Served, (plugin) => ({
      directory: () => readOffered(host, Directory, plugin),
      gate: () => readOffered(host, Ops, plugin)?.gate,
    }))

    // THE CONFIGURATION BROKER: the settings reader is optional to exist, and a
    // row naming it directly would unload with it. `undefined` is that absence;
    // followers keep their last value ({@link ConfigurationWatch}).
    yield* provide(host, ConfigurationWatch, (plugin) => ({
      current: () => readOffered(host, ConfigurationSource, plugin)?.current(),
      changes: Stream.switchMap(serviceChanges(host, ConfigurationSource), (source) =>
        source === undefined ? Stream.succeed(undefined) : source.changes),
    }))

    // ...AND THE CONVERSATION BROKER, for the same reason one door over: a row
    // that can ask an agent to build something must still stand up on a serve
    // with no chat, and both a `needs` and a component would take it out of the
    // roster when there is none ({@link ConversationsWatch}).
    //
    // THE CONSUMER'S LIFETIME RIDES THROUGH, and it is the whole difference
    // between a broker and a hole in a fence. The door behind this one gates
    // `say` on the asking activation still being here, because a body it
    // delivers may be HELD for the length of a turn; a broker that read it
    // with no lifetime would hand every consumer a door whose gate is "nobody
    // said, so everybody is still here", and words would land under the name
    // of a row switched off minutes ago. The facade hands this provision the
    // consuming activation's lifetime; it goes straight on to the provider,
    // with the same word.
    yield* provide(host, ConversationsWatch, (plugin, lifetime) => ({
      current: () => readOffered(host, Conversations, plugin, lifetime),
      // EACH PROVIDER CHANGE, deduplicated at the service boundary by
      // `serviceChanges`, re-read through the same gate `current()` uses.
      changes: Stream.map(serviceChanges(host, Conversations), (door) =>
        door === undefined ? undefined : readOffered(host, Conversations, plugin, lifetime)),
    }))

    // ...AND THE DELIVERY BROKER, the conversation broker's twin for a row
    // that speaks into a chat that already exists ({@link DeliveriesWatch}),
    // with the consumer's lifetime riding through for the same reason.
    yield* provide(host, DeliveriesWatch, (plugin, lifetime) => {
      const reaching = (): Deliveries | undefined => {
        const door = readOffered(host, Deliveries, plugin, lifetime)
        return door?.reaches() === true ? door : undefined
      }
      return {
        current: reaching,
        // A PROVIDER THAT STANDS BUT DOES NOT REACH YET is the absence until
        // its `reached` completes, then its door; a duplicate absence (gone,
        // then a new provider still starting) is one value.
        changes: Stream.changes(Stream.switchMap(serviceChanges(host, Deliveries), (door) => {
          const mine = door === undefined ? undefined : readOffered(host, Deliveries, plugin, lifetime)
          if (mine === undefined) return Stream.succeed(undefined)
          if (mine.reaches()) return Stream.succeed(mine)
          return Stream.concat(Stream.succeed(undefined), Stream.as(Stream.fromEffect(mine.reached), mine))
        })),
      }
    })

    // ...AND THE WATCHING BROKER, for that same reason ({@link WatchingWatch}):
    // each time the provider changes, the consumer's own subscription to the
    // new one is taken in the stream's scope, so it ends with the stream or
    // with the provider, whichever goes first.
    yield* provide(host, WatchingWatch, (plugin, lifetime) => ({
      seen: Stream.switchMap(serviceChanges(host, Watching), (door) => {
        const mine = door === undefined ? undefined : readOffered(host, Watching, plugin, lifetime)
        return mine === undefined
          ? Stream.empty
          : Stream.callback<ConversationSeen>((queue) =>
            mine.subscribe((event) => Effect.asVoid(Queue.offer(queue, event))))
      }),
    }))

    // ...AND ONE LOCAL-STATE DOOR PER PLUGIN NAME, not per activation. The write chain
    // that orders a plugin's saves lives on the door, and this provision runs
    // once per ACTIVATION — so a plugin that unloads and comes back used to get a
    // second chain, and a save still in flight could land after a later one, on
    // the same file, with the earlier record winning. That is precisely the
    // defect {@link LocalState}'s own paragraph says was fixed by minting the door once
    // per plugin; it was fixed per CALL and left open per ACTIVATION.
    //
    // Unreachable while nothing unloaded a server half mid-serve — and a row that
    // stands behind another row's doors is one blip away from making it routine.
    //
    // KEYED BY THE NAME rather than by the fiber, because the name is what the
    // FILE is keyed by: two activations of one plugin are two fibers writing one
    // path, which is the whole of what has to be ordered.
    const localStates = new Map<string, LocalState | null>()
    yield* provide(host, LocalState, (plugin) => {
      if (!localStates.has(plugin)) {
        localStates.set(plugin, config.localStateFor?.(plugin) ?? null)
      }
      return localStates.get(plugin) ?? {
        load: Effect.succeed(null),
        save: () => Effect.void,
        directory: Effect.fail({ _tag: "StateFailure", why: "this serve keeps no machine-local state" }),
      }
    })

    return {
      host,
      kinds: kinds.read,
      composed: () => [...siblings.read().values()],
      declared: wakes.read,
      offers: () => new Map([...offered].map(([key, owner]) => [key, owner.plugin])),
      serviceKeys: () => [...SERVICE_KEYS, ...[...offered.keys()].filter((key) => key.includes("."))].sort(),
      browserKeys: () => [...browserKeys.read().keys()].sort(),
      changes: hostChanges(host),
      close: closeHost(host),
    }
  })

export type {
  ConversationSeen,
  Deliveries as DeliveryDoor,
  MintedTicket,
  Probed,
  PropKind,
  PropWrite,
  Refusal,
  Refused,
  Forbidden,
  StdioServer,
  Wake,
} from "./contract.ts"
export { exposeMapsOf, kindWordOf, NO_TICKET, NOWHERE_TO_WRITE, surfacesOf } from "./contract.ts"

/**
 * WHAT AN ENGINE PLUGIN HANDS {@link Agents} — `@kolu/acp/engine`'s
 * registration, and the one member olai adds to it.
 *
 * It was a bare re-export of kolu's, and it was ONE name rather than five on
 * purpose: `Adapter`, `Engine`, `PromptChannel` and `Where` came with it once,
 * on the argument that a server half should "open one door for its whole
 * registration", and none of the four was ever imported from here by anything.
 * That stays true. What is declared here is the argument of a verb declared
 * here, so when the argument grows, it grows here.
 */
export interface Registering extends ProtocolRegistering {
  /**
   * HOW TO TELL THIS ENGINE WHERE TO COMPACT ITS OWN CONVERSATION — the leg
   * and compaction point for a choice ({@link Compacting.at}), and the
   * variables that would override what decides ({@link Compacting.unset}).
   * Absent for an engine olai cannot tell where to compact, which is then
   * opened as registered.
   *
   * A STATIC VALUE WITH PURE FUNCTIONS IN IT, and that is what lets it cross
   * here: it closes over no activation's services, environment or scope, so a
   * chat holding the registration holds no live value of the engine's
   * (`website/docs/architecture/cordis.md`, "Importing a module is not
   * depending on a plugin"). Which choice to tell it, and whether to tell it at
   * all, is the CALLER's — a person's setting, read by whoever opens the
   * session — and the engine says only how to say it.
   */
  readonly compacting?: Compacting
  /**
   * WHICH AGENT-DISTRO HARNESS THIS ENGINE RUNS, by agent-distro's own name
   * for it (`opencode`, `omp`, `pi`, `agy`, `codex`, `claude`), when the
   * engine's program is fetched rather than shipped. Absent for an engine that
   * ships everything it starts.
   *
   * What it means for the probe: the {@link ProtocolRegistering.at} this
   * engine registers asks `where.found(harness)` for its program, which
   * answers the copy {@link Harnesses} holds. A chat that sees the engine ask
   * and get nothing knows the program can be fetched, and offers the engine
   * as one that downloads on first use. An engine pointed at a copy of the
   * person's own (its own override variable) never asks.
   *
   * A STATIC VALUE, like {@link compacting}: a name, and no live value of the
   * engine's.
   */
  readonly harness?: {
    /** The harness's name in agent-distro: `opencode`. */
    readonly name: string
    /** The engine's variable for a copy of the person's own: `OLAI_OPENCODE`.
     *  {@link HarnessAsk.variable} carries it to the fetcher. */
    readonly variable: string
  }
  /**
   * WHICH SPELLING OF OLAI'S TOOL NAMES THIS ENGINE IS HANDED, when it needs
   * the second one. `"jointless"` hands {@link ToolServer.jointless} instead of
   * {@link ToolServer.url}, so every tool reaches the engine as
   * `markdownRead`: no underscore in the tool half, which is what lets a name
   * `mcp_<server>_<tool>` be read one way only.
   *
   * A STATIC VALUE, like {@link compacting} and {@link harness}: a spelling,
   * and no live value of the engine's. Absent is the ordinary address.
   */
  readonly toolNames?: "jointless"
  /**
   * WHAT A PLAIN MESSAGE SENT WHILE THIS ENGINE IS WORKING DOES, where the
   * handshake cannot say it. Only one word today:
   *
   * - `"ends"`: the running turn ends, and the new message is answered instead.
   *
   * WHAT THE HANDSHAKE SAYS COMES FIRST, and is not declared here: an agent
   * that advertises a queue keeps a message for after its turn, and one that
   * advertises steering without a queue takes it into the turn it is running
   * (`@kolu/acp-harness`'s busy send). Those are facts of the running process,
   * read per conversation, and a plugin's general word for them would be a
   * second answer waiting to disagree with the first.
   *
   * ABSENT IS "NOT SAID", and is drawn as that wherever the handshake said
   * nothing either: chat makes no promise for an engine that made none, and
   * holds no table of engines to fill one in.
   *
   * A STATIC VALUE, like {@link compacting}: a word, and no live value of the
   * engine's. Chat carries it to the browser on the conversation's state.
   */
  readonly midTurn?: MidTurn
}

/** {@link Registering.midTurn}: what a message sent during a turn does, where
 *  the handshake cannot say. */
export type MidTurn = "ends"

/** The choice "compact when the model's own window is full", and also
 *  `compact-at`'s file word for it. */
export const MODEL_LIMIT = "model-limit"

/** A number of tokens, or {@link MODEL_LIMIT}. */
export type CompactAt = number | typeof MODEL_LIMIT

/** {@link Registering.compacting}: how one engine is told where to compact. */
export interface Compacting {
  /** Answers one choice with both halves — so what is told and what is shown
   *  cannot be built apart. */
  readonly at: (choice: CompactAt) => Compaction
  /** The variables that would override what decides, taken from the spawn —
   *  added to the adapter's own `unset` — whenever the chat tells the engine
   *  where to compact. */
  readonly unset: ReadonlyArray<string>
}

/** One choice's answer, from {@link Compacting.at}. */
export interface Compaction {
  /** The leg that opens every session in place of
   *  {@link ProtocolRegistering.leg}. */
  readonly leg: Leg
  /** The token count at which a session so opened compacts, given the context
   *  window the agent states. */
  readonly point: (window: number) => number
}

/**
 * WHAT A HALF MAY NAME — the two catalogs `plugins.inspect` answers with, and
 * the one place either is written down.
 *
 * ## Why a SERVE reads them at all
 *
 * Phase 12: an agent writes a plugin into a vault, and before it does it asks
 * *what may I name* (`plugins.inspect`). The honest answer is these two lists —
 * the services a server half may put in its `needs`, and the slots a browser
 * half may register a face into — and the only wrong way to answer is a second
 * copy in the composition root, which would agree with these until somebody
 * added a service and then send an agent to name a door that is not there.
 *
 * ## The service list is the TAGS, read for their keys
 *
 * A tag knows the word it is bound under, so this is the same table the runtime
 * resolves against rather than a description of it. A tag added above and left
 * out of this list is a service `plugins.inspect` does not mention, which is a
 * missing sentence rather than a wrong one — and the array is `as const` so the
 * omission is at least visible in one place.
 *
 * `Offers` is deliberately in it: a plugin that stands behind a door names that
 * tag like any other, and an agent-written plugin that wanted to is written the
 * same way a shipped one is.
 *
 * ...and so are the OFFERABLE doors a plugin may consume rather than only
 * provide. {@link Agents}, {@link Watching} and {@link Identity} are keys a row
 * NAMES to read what another row stands behind — who is looking, what a
 * conversation did — and a door an agent cannot find is a door it will not
 * write against. {@link Ledger} is not, and the asymmetry is not a rule: it is
 * that `ops.commit` and `ops.push` are how a plugin records a write, so a row
 * naming that key would be reaching past a door it already has.
 */
export const SERVICES = [
  BundleModules,
  Served,
  ConfigurationWatch,
  ConversationsWatch,
  DeliveriesWatch,
  WatchingWatch,
  VaultViews,
  VaultSettings,
  Env,
  Clock,
  Machine,
  Vault,
  Deliveries,
  Kinds,
  Surfaces,
  Wakes,
  Attention,
  Agents,
  AgentFetching,
  Watching,
  Identity,
  LocalState,
  SessionStart,
  Offers,
  Tools,
  Ops,
  Bundle,
] as const

/** ...as the words a `needs` is written with. */
export const SERVICE_KEYS: ReadonlyArray<string> = SERVICES.map((one) => one.cordis)

/** THE SLOT CATALOG, from the one module both processes may open — see
 *  `./slots.ts` on why it is not `./browser.ts`'s any more. */
export type { SlotKey } from "./slots.ts"

export { HostLoading, openLoading, type Catalog, type OwnedLoader } from "./loading.ts"

/**
 * THE WRITE GATE'S OWN VOCABULARY — the gate on {@link Ops}, what it runs, who
 * it says wrote it and what it answers, as types; and how it refuses, as the
 * schema too. A plugin the vault defines, which may import this door and
 * nothing of `@olai/ops` or `@olai/format`, writes its calls against their
 * real shapes, and declares `error: OpFailure` on a member that writes, so the
 * gate's refusal reaches its caller with the sentence the gate wrote.
 */
export type { Ops as Gate, SessionRule } from "@olai/ops"
export type { WriteRequest, WriteResult, Writer } from "@olai/format"
export { OpFailure } from "@olai/format"

/**
 * A PLUGIN'S OWN SURFACE — the one value its server file registers through
 * {@link Surfaces} and its browser file exports, so the tab dials it. The same
 * function on both doors, so a file both halves import builds the same value
 * in each. `ImplementSurfaceDeps` types the handlers a server file registers
 * against that same surface: a member's input is what it declares, and an
 * answer or a failure it does not declare is a type error.
 */
export { defineSurface } from "@kolu/surface/define"
export type { Surface, SurfaceSpec } from "@kolu/surface/define"
export type { SurfaceClient } from "@kolu/surface/solid"
export type { ImplementSurfaceDeps } from "@kolu/surface/server"

/**
 * WHO MADE THIS CALL — the writer and session rule the transport hands a
 * member a registration lists in `writes` (`./authority.ts`), typed there as
 * `@olai/ops`' `Caller`, so a handler passes both to `gate.run` as they are.
 */
export { RequestAuthority } from "./authority.ts"
export type { Caller } from "@olai/ops"

/** Rows supply policy and (for nodes) a pure parser, never the identity stamped
 * by the registry. The policy is the same inert contract format and wire readers use. */
export type FileClaim = Omit<import("@olai/format").Claim, "kind">
export type ComposedClaim = import("@olai/format").Claim

/** Owned by vault setup. Each row may acquire one claim for its scope. A
 * conflicting kind or overlapping suffix defects without installing anything. */
export interface FileKinds {
  readonly current: () => ReadonlyMap<string, ComposedClaim>
  /** The kind whose claim a path falls under, or `null` — the table's own
   *  answer (`@olai/format`'s `fileKind`): the suffix with its capitals set
   *  aside, inside the folder a scoped claim names. A row that needs to know
   *  whose file a path is asks here rather than matching a suffix itself. */
  readonly kindOf: (path: string) => string | null
  readonly changes: Stream.Stream<void>
  readonly register: (claim: FileClaim) => Effect.Effect<void, never, Scope.Scope>
}
export const FileKinds = serviceTag<FileKinds>("vault.file-kinds")
