/**
 * One rooted connection follows the server's plugin roster in place.
 * Kolu retains the core, surviving sibling clients and standing subscriptions
 * across redial. Olai loads browser halves, serializes roster changes and
 * publishes plugin registrations after the new siblings are available.
 */

import { supplyManagement } from "../host/management.ts"
import { connectSocket } from "./connection/socket.ts"
import { createDiary, mintTab, printToConsole, type Timers } from "./connection/diary.ts"
import { createOutbox } from "./connection/outbox.ts"
import { reachableOf } from "./connection/reaching.ts"
import { relayDiary } from "./connection/relay.ts"
import { subscriptionLiveness } from "@kolu/surface/subscriptions"
import { clip, type LinkEvent, STARVED_LIMIT } from "@olai/log/link"
import { refreshesConnection, restartRows, signatureOf, type Named } from "./connection/signature.ts"
import { bootstrapSelected } from "../host/bootstrap.ts"
import { heldToWord, loadRows, retryableModule } from "../host/loading.ts"
import type { bootStatus } from "../host/boot-status.ts"
import { BROWSER_BOOT_PATH, BROWSER_DIARY_PATH, BROWSER_MODULES_ID } from "@olai/plugin-api/mount"
import { connectSurfaces } from "@kolu/surface-app/solid"
import type { Surface, SurfaceSpec } from "@kolu/surface/define"
import type { BrowserHalf, BrowserRow } from "@olai/bundle"
import { surface } from "@olai/surface"
import { type Accessor, createEffect, createMemo, createRoot, createSignal, mapArray, onCleanup, runWithOwner } from "solid-js"
import { sameList } from "./same.ts"

import { browserReports, browserRequiresReload, composeTo } from "../host/runtime.ts"

/**
 * The word a degraded readout calls olai's own floor.
 *
 * It is a LABEL and never a tag segment — the root's members keep their bare
 * `surface/<member>/<verb>`, which is the whole difference between a root and a
 * sibling — so it reaches a reader and nothing else. `surfaceClientsHealth`
 * prefixes every stopped subscription with it (`olai/plugins`), which is what
 * makes a degraded readout say WHICH HALF went quiet rather than only that
 * something did. The framework has no name for an app's own floor and declines
 * to invent one, so it crosses as an argument; it must not be a plugin's name,
 * and the seam refuses at construction if it is.
 */
const CORE = "olai"

/**
 * THE CONNECTION'S DIARY (`./connection/diary.ts`), created beside the
 * connection and living as long as the page. It is the connection's, so it
 * lives in this module, the connection's argued owner, and nothing outside
 * reaches it but the one operation exported below ({@link connectionCard}).
 * Every socket kolu dials goes through its tap, so each is a numbered dial of
 * this tab. The diary says entries into an outbox (`./connection/outbox.ts`)
 * and the relay (`./connection/relay.ts`) posts them to the server's log; this
 * root owns all three, and the `pagehide` listener that says every standing
 * socket and sends what is left before the page goes. It is the module's and
 * nobody else's — detached, so importing this file under a drawing's owner
 * does not hand that drawing the connection's life.
 */
const timers: Timers = {
  set: (run, ms) => {
    const handle = setTimeout(run, ms)
    return () => clearTimeout(handle)
  },
}
const tab = mintTab()
const outbox = createOutbox()
const diary = createDiary({
  tab,
  now: Date.now,
  online: () => navigator.onLine,
  hidden: () => document.visibilityState === "hidden",
  liveness: subscriptionLiveness,
  timers,
  outbox,
  print: printToConsole,
})
runWithOwner(null, () => createRoot(() => {
  const relay = relayDiary({
    outbox,
    tab,
    post: (body) =>
      fetch(BROWSER_DIARY_PATH, {
        method: "POST",
        body,
        headers: { "content-type": "application/json" },
        keepalive: true,
      }).then((response) => response.status),
    beacon: (body) => navigator.sendBeacon(BROWSER_DIARY_PATH, new Blob([body], { type: "application/json" })),
    timers,
  })
  const leaving = () => {
    diary.unload()
    relay.leaving()
  }
  // A page the browser keeps for back and forward fires `pagehide` and may be
  // shown again; from then on its sockets are not going with it.
  const back = (event: PageTransitionEvent) => {
    if (event.persisted) diary.shown()
  }
  window.addEventListener("pagehide", leaving)
  window.addEventListener("pageshow", back)
  onCleanup(() => {
    window.removeEventListener("pagehide", leaving)
    window.removeEventListener("pageshow", back)
  })
  onCleanup(relay.dispose)
  onCleanup(diary.dispose)
}))

/**
 * THE FIRST DIAL — the root, and no siblings.
 *
 * NO `url`. It defaults to `surfaceWsUrl(location.origin)` — the ONE
 * scheme-swap and path both legs share (juspay/kolu#2165) — and a browser app
 * dialling the origin that served it is not a choice.
 *
 * `surfaces: {}` is the honest opening position and not a placeholder: this
 * page has not been told which plugins are running, and an empty sibling map is
 * exactly what "none, so far as I know" means. It is legal because the wire
 * carries a ROOT — the empty-map refusal shrank to "nothing at all was passed"
 * when the `core` slot landed, and core is always here.
 */
const live = await connectSurfaces({
  connect: connectSocket(diary),
  // Only host management is permanent. Every capability contributes its own
  // descriptor and receives a namespaced client after redial; removing it
  // withdraws that client without teaching this module any application verbs.
  core: { surface, name: CORE },
  surfaces: {} as Record<string, Surface<SurfaceSpec>>,
  // The heartbeat's verdict, in the diary rather than kolu's default console
  // line: it is what names a half-open drop.
  heartbeat: { onStale: () => diary.stale() },
  // What happens when the server retires this wire. Required by the seam, with
  // no default, so a wire that compiles has been asked what happens when it
  // dies.
  //
  // What a READER sees is not wired from here: the indicator and the reload
  // screen ride `readout()`, so the retirement has ONE source and the dot and
  // the screen cannot disagree about it. This is the RECORD — one entry naming
  // the moment. A `warn`, not an `error`: nothing is broken, the server was
  // replaced.
  retired: () => diary.retired(),
})

/** WHAT A TAB FOLLOWS, from one roster frame: the running rows, and how many
 *  times the sign-in provider has been offered (`PluginRoster.upgrade`). One
 *  frame, so the two are held, compared and written together. */
interface Following {
  readonly rows: ReadonlyArray<Named>
  readonly upgrade: number | undefined
}
const signatureFor = (one: Following): string => signatureOf(one.rows, one.upgrade)

/** THE ROSTER THIS TAB HAS ACTUALLY COMPOSED — one value read by both the
 * redial guard and the restart set, so the two cannot disagree. A failed redial
 * leaves it where it was; `undefined` is "nothing composed yet", which is also
 * what an explicit retry asks for. */
let composed: Following | undefined

/**
 * BRING THE WIRE INTO LINE WITH THE ROSTER — load, dial, then mount.
 *
 * The ORDER is the whole of it and none of it is arbitrary:
 *
 *   1. **load** the chunks the roster names. Nothing is fetched for a plugin
 *      this serve is not running, which is the browser's form of *no fiber, no
 *      surface, no handler* (`@olai/bundle`'s `rows.ts`).
 *   2. **redial** with their surfaces. A fiber must never be started over a
 *      wire that does not carry its sibling — that is the subscribe licence the
 *      old arrangement spent a module arguing, and here it is a line of
 *      sequencing instead.
 *   3. **compose** the fibers, which is where a plugin's faces are registered
 *      and its own client is first reachable.
 *
 * Module failures are contained per row and carried to the browser inspector.
 * Successful halves still redial before mounting, preserving Surface readiness.
 * A failed redial leaves the previous composition intact and is retried when
 * the roster next changes. Loading a module is not proof of activation: the
 * browser runtime reports initialization and dependency failures separately.
 */
/**
 * WHETHER A ROSTER CHANGE THIS PAGE MADE IS STILL IN FLIGHT — a switch can
 * publish its new state before the browser has followed it, and controls that
 * change the roster stay frozen through the entire queue so a second press
 * cannot be sent on a socket about to be handed over.
 *
 * TWO HALVES, because there are two causes, and only one of them is a
 * published fact. A roster the serve PUBLISHED that this page has not composed
 * yet is DERIVED — the signature wanted against the one the queue last
 * finished with — so the frame that brings the new roster in is the frame that
 * freezes the controls. Relayed instead (an effect that saw the frame and
 * wrote a flag), everything reading both the roster and the freeze painted the
 * new roster unfrozen first and the freeze a flush later. An explicit retry
 * and the first bootstrap have no published frame behind them: they are
 * imperative entries, and they say so by holding the count below for as long
 * as they run.
 */
const [rosterRuns, setRosterRuns] = createSignal(0)
/** The signature the redial queue last FINISHED with, whatever it said — a
 *  failed redial leaves the tab on the roster it had, and nothing more is
 *  pending for that frame. */
const [rosterSettled, setRosterSettled] = createSignal<string | undefined>(undefined)
/** The roster the serve wants, as a signature. Assigned by the root below,
 *  which is where the cell this page follows is subscribed. */
let wantedSignature: Accessor<string | undefined> = () => undefined
const rosterChanging = (): boolean => {
  if (rosterRuns() > 0) return true
  const want = wantedSignature()
  return want !== undefined && want !== rosterSettled()
}
/** The page has finished following the first roster its socket published —
 *  composed it, or found the bootstrap had already. Before that the page is
 *  still LOADING: the bootstrap composes from the serve's boot selection, and
 *  the first published roster can differ from it only in the mount counts the
 *  boot selection cannot know, which is page load, not a plugin change. */
const [rosterFollowed, setRosterFollowed] = createSignal(false)
/** THE PAGE LOADING ITS PLUGINS: a roster change before the first published
 *  roster is followed — the outage card's to draw (`./connection/freeze.ts`). */
export const loadingPlugins = (): boolean => rosterChanging() && !rosterFollowed()
/**
 * A PLUGIN CHANGE IN FLIGHT on a page that has composed once — what the
 * plugin card (`./connection/PluginChange.tsx`) is up for: a person, or
 * another tab, changing which plugins run. (`rosterSettled` is first written
 * when the BOOTSTRAP composition ends, which is still the load.)
 */
export const switchingPlugins = (): boolean => rosterChanging() && rosterFollowed()

/** Hold the freeze for an imperative redial — a retry, or the bootstrap. */
const whileRosting = async (run: () => Promise<void>): Promise<void> => {
  setRosterRuns((count) => count + 1)
  try {
    await run()
  } finally {
    setRosterRuns((count) => count - 1)
  }
}

const rerost = async (want: Following): Promise<void> => {
  const signature = signatureFor(want)
  // ONE AT A TIME, and it is the roster's own shape that makes this reachable
  // rather than theoretical. `composed` is only written on SUCCESS — which
  // is right, because a failed redial must leave the next frame free to try
  // again — so between the first frame and its redial resolving, the guard the
  // loop reads still says the old roster. A second frame in that window (a
  // reconnect republishing, a plugin failing while another is being brought in)
  // passes the guard and starts a SECOND `live.redial` on the same connection,
  // which the seam refuses outright: it would dial a third wire while the
  // caller still believes it holds one.
  //
  // Queued rather than dropped. Dropping would be simpler and would lose the
  // last frame's answer if it arrived mid-flight, leaving the tab following a
  // roster the server has already moved off — silently, since nothing would
  // republish to correct it. Chaining costs one more redial in a window that
  // is one round trip wide.
  const mine = inFlight.then(() => rerostNow(want, signature), () => rerostNow(want, signature))
  inFlight = mine.then(() => {}, () => {})
  try {
    await mine
  } finally {
    setRosterSettled(signature)
  }
}

/** The tail of {@link rerost}, entered only when no other redial is running. */
/**
 * THE BUILD'S BROWSER ROWS, told rather than imported — see the note beside
 * {@link useBrowserRows}.
 *
 * Empty until the entry has said, and that is not a window anything falls
 * through: the redial below runs off a roster frame, which arrives over a wire
 * this module dials on the entry's own import, and `./main.tsx` says this
 * before it awaits the first roster.
 */
let rows: ReadonlyArray<BrowserRow> = []

/**
 * WHICH PLUGINS THIS BUILD HAS, from the one module that may know.
 *
 * `@olai/bundle` names every plugin, so a package a PLUGIN imports may not
 * import it back — and a plugin's browser half imports this app, because a face
 * that draws inside this app draws with this app's furniture. That is one
 * sentence and it is the whole reason this is a setter rather than an import:
 * without it every plugin is on every other plugin's graph, and the fence's
 * tenant derivation says so before a reader would ever notice.
 *
 * `./main.tsx` is the one caller. It is the app's ENTRY — nothing imports it —
 * so it is the one place in this package that may still name the registry.
 */
export const useBrowserRows = (built: ReadonlyArray<BrowserRow>): void => {
  const raw = document.getElementById(BROWSER_MODULES_ID)?.textContent
  const urls: Record<string, string> = raw ? JSON.parse(raw) : {}
  rows = built.map((row) => ({ ...row, load: retryableModule(row.load, () => urls[row.id], importModule) }))
}

/** The socket is authoritative once it has answered. A slow bootstrap reply
 * cannot re-enable a row which a newer roster switched off. */
let receivedRoster = false
let boot: ReturnType<typeof bootStatus> | undefined
let selected: Following = { rows: [], upgrade: undefined }
export const useBootStatus = (status: ReturnType<typeof bootStatus>): void => { boot = status }
/** An explicit retry retains the host's last selection and does not restart
 * surviving activations. Failed imports and failed activations get another try. */
export const retryBrowser = async (): Promise<void> => {
  composed = undefined
  if (!receivedRoster) return bootstrapBrowser()
  await whileRosting(() => rerost(selected))
}
export const bootstrapBrowser = async (): Promise<void> => {
  try {
    await bootstrapSelected({
      authoritative: () => receivedRoster,
      request: () => fetch(BROWSER_BOOT_PATH, { cache: "no-store", signal: AbortSignal.timeout(5000) }),
      // No roster has answered yet, so nothing says a row signs sockets in.
      apply: (ids) => whileRosting(() => rerost({ rows: ids.map((id) => ({ id, chunk: null })), upgrade: undefined })),
    })
  } catch (error) {
    if (receivedRoster) return
    diary.say({ _tag: "BootFailed", why: clip(String(error), 200) })
    boot?.failed(`olai couldn't start in this tab. Check the connection and try again. (${String(error)})`, retryBrowser)
  }
}

let inFlight: Promise<void> = Promise.resolve()

const rerostNow = async (want: Following, signature: string): Promise<void> => {
  // ...and once it is our turn, the answer may already be the one on the wire:
  // the frame ahead of us in the queue may have been for the same roster.
  if (composed !== undefined && signature === signatureFor(composed)) return
  try {
    const { loaded: halves, failed, reloadRequired } = await loadRows(
      want.rows.flatMap((one) => {
        // A PLUGIN THE VAULT DEFINES is fetched from the serve that compiled
        // it, and held to the word the roster names it by (`heldToWord`);
        // everything else is a chunk of this bundle, and a name with
        // neither is skipped rather than thrown on — a serve running a plugin
        // this build does not have is a tab talking to a newer server, and the
        // honest answer is that its faces are absent.
        if (one.chunk !== null) return [{ id: one.id, load: heldToWord(one.id, () => chunkAt(one.chunk!)) }]
        const row = rows.find((each) => each.id === one.id)
        return row === undefined ? [] : [row]
      }),
    )
    // The cast is what a tab that follows the roster costs at the type level,
    // and it is worth naming rather than hiding. The old arrangement recovered
    // a per-key surface type from a compiled-in tuple, which typed each
    // sibling's client by its own spec; a chunk loaded by a name that is DATA
    // cannot carry that, because the names are not literals until runtime.
    // Nothing downstream wanted it: `ctx.wired.client()` is `unknown` by design
    // — core cannot type a plugin's client without learning its members — and
    // every plugin narrows it once, at its own edge, against a shape it
    // declares itself.
    const established = live.connectionEpoch()
    const surfaces = surfaceMapOf(halves)
    // The socket this closes is olai's own doing, and the diary says so.
    const redialling = diary.declare("redial")
    try {
      await live.redial(surfaces)
    } finally {
      redialling()
    }
    // WHICH BROWSER HALVES START AGAIN — read against what the tab actually
    // composed, so a redial that failed or was superseded still carries the
    // whole movement into the retry. The one diagnostic for a moving frame is
    // this list, the same value the composition acts on.
    const restart = restartRows(composed?.rows ?? [], want.rows)
    // Kolu skips an unchanged surface map, and the socket stays as it is. Two
    // changes still need it refreshed, because what a socket keeps is fixed
    // when it is accepted: the row that signs a socket in offered its service
    // again (`upgrade`, `./connection/signature.ts`'s `refreshesConnection`),
    // or a row that serves a SURFACE was mounted again — its handlers on the
    // server are new, and an open socket keeps the generation it was accepted
    // over, so the new ones are reached only by a socket accepted after them.
    // Any other plugin change keeps the connection, and every subscription on
    // it, standing.
    const refresh = refreshesConnection(composed?.upgrade, want.upgrade)
      || restart.some((id) => surfaces[id] !== undefined)
    if (refresh && live.connectionEpoch() === established && live.link.wire.status() === "open") {
      // forceReconnect only initiates a close. An arriving provider (identity
      // in particular) may ask immediately when composed, so do not mount it
      // against the closing socket. Bound the wait so an unreachable server
      // cannot hold the roster queue forever. Ten seconds was shorter than a
      // reconnect on a busy host, and the tab then kept serving the previous
      // roster.
      let detach = () => {}
      let deadline: ReturnType<typeof setTimeout> | undefined
      try {
        await new Promise<void>((resolve, reject) => {
          deadline = setTimeout(() => reject(new Error("plugin roster socket refresh timed out")), 30_000)
          detach = live.link.wire.onStatus((status) => {
            if (status === "open") resolve()
            else if (status === "retired") reject(new Error("plugin roster socket retired during refresh"))
          })
          const refreshing = diary.declare("roster-refresh")
          try {
            live.link.wire.forceReconnect()
          } finally {
            refreshing()
          }
        })
      } finally {
        detach()
        clearTimeout(deadline)
      }
    }
    diary.say({ _tag: "Roster", restarting: restart.slice(0, 64).map((name) => clip(name, 64)) })
    await composeTo(
      halves,
      (plugin) => (live.clients as Record<string, unknown>)[plugin],
      failed,
      reloadRequired,
      new Set(restart),
    )
    composed = want
    const failedReports = [...browserReports()].filter(([, report]) => report.state === "failed")
    const failures = failedReports.map(([name]) => name)
    if (failures.length) boot?.failed(`Some plugins couldn't start: ${failures.join(", ")}.`
      + (reloadRequired.size ? " Reload the page to fix this." : " Try again."),
      reloadRequired.size ? async () => { globalThis.location.reload() } : retryBrowser,
      reloadRequired.size ? "reload" : "retry")
    else boot?.clear()
  } catch (refused) {
    boot?.failed(`olai couldn't load its plugins in this tab. Try again. (${String(refused)})`, retryBrowser)
    diary.say({ _tag: "RosterRefused", why: clip(String(refused), 200) })
    return
  }
}

/**
 * A BROWSER HALF FETCHED AT RUNTIME — the one `import()` in this app whose
 * specifier is not a literal, and it is deliberately not one.
 *
 * A bundler splits on a literal and resolves nothing else, which is exactly what
 * is wanted here: the URL is a fact the ROSTER carries, about a plugin whose
 * source did not exist when this bundle was built, so there is nothing for the
 * build to have split out. `bun build` leaves a computed `import()` as a runtime
 * import for the same reason it cannot split it.
 *
 * ITS THREE IMPORTS ARE ALREADY BOUND. The serve compiled the half with
 * `@olai/plugin-api`, `effect` and `solid-js` rewritten to reads of
 * `./plugins/shared.ts`'s table — so what arrives is a module with no imports at
 * all, holding THIS app's Solid and THIS app's service tags. That is the whole
 * reason a face an agent wrote can sit inside a provider a shipped plugin
 * registered.
 */
const importModule = (url: string): Promise<BrowserHalf> =>
  import(/* @vite-ignore */ url) as Promise<BrowserHalf>
const dynamicModules = new Map<string, () => Promise<BrowserHalf>>()
const chunkAt = (url: string): Promise<BrowserHalf> => {
  let load = dynamicModules.get(url)
  if (!load) {
    load = retryableModule(() => importModule(url), () => url, importModule)
    dynamicModules.set(url, load)
  }
  return load()
}

/** The halves' surfaces, keyed by name — the shape every composition door
 *  takes. Built here rather than through `@olai/plugin-api`'s `surfacesOf`
 *  because a browser half carries no `faces`: which face may see which member
 *  is a SERVE's question, and there is one face in a tab.
 *
 *  A HALF WITH NO SURFACE IS LEFT OUT rather than entered as `undefined`, and it
 *  is a whole kind of plugin: an ENGINE composes no sibling, because what it
 *  contributes to the tab already travels on the chat cell (`@olai/bundle`'s
 *  `BrowserHalf`). Such a half is mounted and never dialled, and an entry
 *  holding `undefined` would be a sibling key the framework was asked to
 *  compose nothing under. */
const surfaceMapOf = (
  halves: ReadonlyArray<BrowserHalf>,
): Record<string, Surface<SurfaceSpec>> =>
  Object.fromEntries(
    halves.flatMap((half) =>
      half.surface === undefined
        ? []
        : [[half.default.name, half.surface as Surface<SurfaceSpec>] as const]
    ),
  )

/** Wait for initial plugin providers to avoid drawing the shell before they
 * arrive. The deadline lets an unreachable server still draw its readout. */
const FIRST_ROSTER_MS = 1500

/** Resolved by whichever comes first: the roster settling, or the deadline. */
let settle: () => void = () => {}
export const firstRoster: Promise<void> = new Promise<void>((resolve) => {
  settle = resolve
  setTimeout(resolve, FIRST_ROSTER_MS)
})

/** Whether the wire carries a question, as one yes/no (`./connection/
 *  reaching.ts`'s `reachableOf`). Assigned by the root below, which owns it
 *  for the life of the page. */
let reachableAnswer: Accessor<boolean> = () => false

// The roster this page draws from, for the life of the page: the module's
// root, detached like the diary's above.
runWithOwner(null, () => createRoot(() => {
  reachableAnswer = reachableOf(live.readout)
  const roster = live.core.cells.plugins.use()
  // PENDING is not the empty roster. A cell that has not answered says
  // nothing about which plugins are running, and dialling none of them
  // because of it would be this page inventing a policy.
  const built = createMemo(() => roster.value()?.built, { name: "roster-rows" })
  /** How many times the sign-in provider has been offered — the one roster
   *  fact that can move the connection itself. */
  const upgrade = createMemo(() => roster.value()?.upgrade, { name: "roster-upgrade" })
  /**
   * WHAT TO LOAD, per running row — the word, the URL a vault-defined half
   * is served from, and WHICH MOUNT the serve is describing. A built row has
   * no `source`, so `chunk` is `null` and the compiled-in table below is what
   * answers for it; a definition has no entry in that table and could not,
   * because its source did not exist when this bundle was built.
   *
   * `generation` is the field that turns a REAPPLY into a redial: the row's
   * name, state and even its config can come back identical after the server
   * restarted its fiber, and only the mount count says the sibling on the
   * wire is not the one this tab subscribed to.
   *
   * ONE MEMO PER ROW, keyed by the row's word. Read in a single scope, these
   * four fields over some fifty rows are three hundred sources on ONE
   * computation: every value a row publishes — a config field a plugin owns
   * and handles itself — re-runs the whole derivation and hands the half
   * below a freshly built roster to compare. Per row, a published field only
   * re-runs its own row's memo, and the equality gate below it stops there
   * unless one of the four actually moved.
   */
  const perRow = createMemo(mapArray(
    built,
    (row) => createMemo(
      () => {
        const one = row()
        return one.running
          ? { id: one.name, chunk: one.source?.chunk ?? null, generation: one.generation ?? 0 }
          : undefined
      },
      {
        name: "roster-row",
        equals: (was, is) =>
          was?.id === is?.id && was?.chunk === is?.chunk && was?.generation === is?.generation,
      },
    ),
    { keyed: (row) => row.name, name: "roster-per-row" },
  ))
  /** The running rows, in the serve's order — held still while they say what
   *  they said, since each row above hands back the very same object. */
  const wanted = createMemo<ReadonlyArray<Named> | undefined>(
    () => {
      if (built() === undefined) return undefined
      return perRow().flatMap((read) => {
        const one = read()
        return one === undefined ? [] : [one]
      })
    },
    { name: "roster-wanted", equals: (was, is) => was !== undefined && is !== undefined && sameList(was, is) },
  )
  wantedSignature = createMemo(() => {
    const want = wanted()
    return want === undefined ? undefined : signatureOf(want, upgrade())
  }, { name: "roster-signature" })
  /** The page has followed the roster it was sent: the first-roster wait is
   *  over, and every roster change from here is a plugin change. */
  const followedRoster = (): void => {
    settle()
    setRosterFollowed(true)
  }
  createEffect(
    () => ({ rows: wanted(), upgrade: upgrade() }),
    ({ rows, upgrade: signs }) => {
      if (rows === undefined) return
      receivedRoster = true
      selected = { rows, upgrade: signs }
      if (composed !== undefined && signatureFor(selected) === signatureFor(composed)) {
        // A config value moved in a row that handles its own updates, or a
        // republish that says nothing new. Keeping the wire is the point: every
        // standing subscription on the page survives.
        followedRoster()
        return
      }
      void rerost(selected).then(followedRoster)
    },
    // NAMED, because this one has no component above it: a diagnostic about a
    // detached scope says "effect" and nothing else without it.
    { name: "roster" },
  )
  /**
   * THE READOUT'S EDGES, every one: `debug` as a rule, `warn` on the way into
   * `degraded` with the stopped streams (raw ids here, plugin rows in the
   * sentence `connection/status.ts` writes), `info` on the way out. A change
   * with no drop beside it is the readout's own news — health, not the wire.
   */
  let was: string | undefined
  createEffect(
    () => {
      const readout = live.readout()
      return { status: readout.status, stopped: readout.stopped ?? [] }
    },
    ({ status, stopped }) => {
      if (status === was) return
      diary.say({
        _tag: "Readout",
        from: was ?? "none",
        to: status,
        stopped: stopped.slice(0, STARVED_LIMIT).map((label) => clip(label, 200)),
      })
      was = status
    },
    { name: "readout-diary" },
  )
}))

/** Core and its standing subscriptions retain their identity across rosters. */
export const olai = live.core

/** Kolu owns reconnecting, degraded and terminal retirement state. */
export const connectionReadout = live.readout

/** CAN A QUESTION REACH THE SERVER — one answer every door shares, which
 *  moves when the answer does rather than with every reconnect attempt. */
export const connectionReachable = (): boolean => reachableAnswer()

/** Say that the card over a frozen page went up or came down. */
export const connectionCard = (card: Extract<LinkEvent, { readonly _tag: "Card" }>): void => diary.say(card)

/** Re-fetch per-connection answers after an establishment; never remount UI. */
export const connectionEpoch = live.connectionEpoch

await supplyManagement({
  roster: () => olai.cells.plugins.use().value,
  reports: browserReports,
  changing: rosterChanging,
  set: (name, enabled) => olai.procedures.plugins.set({ name, enabled }),
  configure: (name, key, value) => olai.procedures.plugins.configure({ name, key, value }),
  retry: retryBrowser,
  requiresReload: browserRequiresReload,
  reload: () => globalThis.location.reload(),
})
