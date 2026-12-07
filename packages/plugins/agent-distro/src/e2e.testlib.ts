/**
 * THE STAND-IN FOR WHAT THIS ROW DOWNLOADS FROM — one HTTP server and a
 * handful of store paths per test worker, so a scenario can watch olai
 * download an agent without a network, a cache or anybody's signing key.
 *
 * THIS DOOR IS THIS PLUGIN'S for the reason kolu's padi, odu's run service and
 * google's fake Google are theirs: the thing being stood in for is this row's own
 * boundary. The index FORMAT (`latest/<system>/<harness>.json` carrying
 * `{ rev, ia, ca }`), the four variables a serve reads it through, and what a
 * published copy IS are all this package's statements — a harness that spelled
 * them would be a second place deciding them, and the first place is here. The
 * harness keeps what is a RESOURCE WITH A LIFETIME around it (the
 * `BeforeAll`/`AfterAll`, the per-scenario reset, the world's methods a step
 * speaks through) and nothing about what this row publishes.
 *
 * ## What olai actually does, and what is left to stand in for
 *
 * This plugin reads `<index>/latest/<system>/<harness>.json` for
 * `{ rev, ia, ca? }`, decides which of the two store paths this machine's Nix
 * can verify, and asks Nix to put it in the local store. Nix's own warm check
 * comes first: a path that is ALREADY VALID here is not copied from anywhere
 * (`@kolu/surface-remote`'s `pullClosure`). So a stand-in copy that was added
 * to this machine's store with `nix-store --add` needs no cache and no key
 * material — the cache {@link downloadsEnv} hands over is an un-routable
 * loopback port, and a scenario that reached for it would fail loudly rather
 * than quietly talk to the real one.
 *
 * Everything after that is the product's: the GC root, `<program> --version`,
 * the engine's own `initialize` check, and the record this machine keeps.
 *
 * ## What a copy IS
 *
 * `<tmp>/<harness>-<n>[-<manners>]/bin/<harness>`, a short `sh` script that
 * exports `OLAI_FAKE_COPY=<n>` and execs that engine's scripted fake. That
 * number is the whole of what makes two copies tell apart: the fake answers a
 * prompt carrying `which copy` with it, so a scenario can see which copy a
 * conversation is running rather than inferring it from a store path nobody
 * draws.
 *
 * A copy published with {@link Manners} other than `answers` exports
 * `OLAI_FAKE_ANSWERS` beside it, which the engines' fakes read when they are
 * asked `initialize`: `refused` is a copy that downloads, answers `--version`
 * and then will not answer the check, and `slow` is one that takes long enough
 * over the answer for the *checking* line to be read. Both are states only a
 * downloaded copy can be in, and neither is something an index can say — which
 * is why they ride on the copy rather than on the entry.
 *
 * ## Why one per WORKER
 *
 * `nix-store --add` is a process spawn and a store write; a server per
 * SCENARIO would pay it per scenario, and the paths it mints are identical
 * anyway (the same bytes hash the same). Which harness a word stands for, and
 * which executable a copy of it wraps, arrive as the resolver
 * {@link standInIndex} is built with — this door names no engine either.
 */
import { execFileSync } from "node:child_process"
import * as fs from "node:fs"
import * as http from "node:http"
import * as os from "node:os"
import * as path from "node:path"

/** One harness's entry, in the shape `@kolu/surface-remote`'s reader decodes:
 *  a 40-hex revision and a store path, as built and content-addressed. Both
 *  fields name the same stand-in path, so the entry answers whichever route
 *  the Nix on this machine takes. */
interface Entry {
  readonly rev: string
  readonly ia: string
  readonly ca: string
}

/**
 * HOW A PUBLISHED COPY BEHAVES WHEN IT IS CHECKED — `answers` is every real
 * one, and the rest are the ways a copy that downloaded can still fail a
 * person (`refused`: it will not answer `initialize`; `slow`: it takes long
 * enough that the wait is on screen).
 *
 * The last two are not failures of the copy at all, and that is why they are
 * here rather than in a scenario's directory: both are properties of the
 * MACHINE or of the DIRECTORY a copy is started in, and a fake has no other
 * way to carry one into the two directories olai starts a copy in (its own,
 * for `--version` and the answer check; the served one, for the conversation).
 *
 *   `signed-out`     nobody has signed in to this agent on this machine. The
 *                    copy says so when it is asked (codex's `login status`),
 *                    which is where a real CLI keeps it — so it shakes hands
 *                    everywhere and refuses what needs an account, as the real
 *                    Codex and Antigravity CLI do.
 *   `needs-profile`  the copy reads the profile of the directory it is started
 *                    in, as agent-distro's real launchers do, and refuses —
 *                    exit 1 before the harness is started — in one that asks
 *                    for a secret nothing has exported. EVERY invocation,
 *                    `--version` included, which is the whole of what makes
 *                    this a reading of the directory.
 */
export type Manners = "answers" | "refuses" | "slow" | "signed-out" | "needs-profile"

/** What a scenario may do to the index its server reads. */
export interface StandInIndex {
  /** `OLAI_AGENT_DISTRO_INDEX` for a spawned server — see
   *  {@link downloadsEnv}, which is the whole environment that goes with it. */
  readonly origin: string
  /** Serve copy `n` of `harness` from now on, building and storing that copy
   *  the first time it is asked for. */
  readonly publish: (harness: string, copy: number, manners?: Manners) => Promise<void>
  /** The state every fetching scenario starts from: copy 1 of each harness it
   *  named, nothing else published, and nothing refused. */
  readonly reset: (harnesses: ReadonlyArray<string>) => Promise<void>
  /** This index publishes NOTHING for `harness` from now on — HTTP 404, which
   *  is what a machine nothing is published for reads (an architecture
   *  agent-distro does not build, or an agent it does not carry). */
  readonly withdraw: (harness: string) => void
  /** This index stops answering for `harness` — HTTP 503, the shape an index
   *  that is up and cannot serve has. */
  readonly refuse: (harness: string) => void
  /** ... and answers again. */
  readonly reach: (harness: string) => void
  /** ...and answers `harness` only after `millis` — a download a person has
   *  time to watch, which is every real one and none of the stand-in's. */
  readonly slow: (harness: string, millis: number) => void
  /** How many times this index has been ASKED for `harness` since the last
   *  reset — the one way a scenario can tell one download shared by two
   *  conversations from two downloads that both happened to work. */
  readonly asked: (harness: string) => number
  readonly stop: () => Promise<void>
}

/**
 * WHAT A COPY OF `harness` IS, as a short `sh` script: the copy number every
 * fake answers `which copy` with, whatever its {@link Manners} adds, and then
 * the engine's own scripted fake.
 *
 * THE PROFILE GUARD IS FIRST and it `exec`s nothing, which is the whole of
 * `needs-profile`: a real agent-distro launcher resolves the profile of the
 * directory it was started in BEFORE it starts the harness, so a directory
 * that asks for a secret nothing exported refuses every invocation —
 * `--version` included — rather than producing an agent that then fails. The
 * walk stops at the git root, which is where the real launcher's does.
 */
const script = (exe: string, copy: number, manners: Manners): string =>
  `#!/bin/sh\n`
  + (manners !== "needs-profile" ? "" : `dir=$PWD
while :; do
  if [ -f "$dir/plugin.json" ]; then
    want=$(sed -n 's/^ *"\\([A-Z][A-Z0-9_]*\\)" *: *{.*/\\1/p' "$dir/plugin.json" | head -n 1)
    if [ -n "$want" ]; then
      eval "given=\\\${$want:-}"
      if [ -z "$given" ]; then
        echo "agent-distro: error: cannot prompt for $want (stdin is not a terminal)." >&2
        exit 1
      fi
    fi
  fi
  [ -d "$dir/.git" ] && break
  [ "$dir" = "/" ] && break
  dir=$(dirname "$dir")
done
`)
  + `export OLAI_FAKE_COPY=${copy}\n`
  + (manners === "refuses" || manners === "slow"
    ? `export OLAI_FAKE_ANSWERS=${manners === "refuses" ? "refused" : "slow"}\n`
    : "")
  + (manners === "signed-out" ? `export OLAI_FAKE_SIGNED_OUT=yes\n` : "")
  + `exec ${JSON.stringify(exe)} "$@"\n`

const standIn = async (exeOf: (harness: string) => string): Promise<StandInIndex> => {
  // One per PROCESS, which is one per test worker: the singleton below is the
  // worker's, and a directory minted here cannot collide with another's.
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "olai-distro-"))
  /** The store path of each copy built so far, by `<harness>:<n>:<manners>`. */
  const built = new Map<string, string>()
  /** What the index answers for each harness right now. */
  const serving = new Map<string, Entry>()
  const refused = new Set<string>()
  /** How long this index sits on an answer, by harness. */
  const slowly = new Map<string, number>()
  /** How many times each harness has been asked for. */
  const asks = new Map<string, number>()

  const copyOf = (harness: string, copy: number, manners: Manners): string => {
    const key = `${harness}:${copy}:${manners}`
    const already = built.get(key)
    if (already !== undefined) return already
    const dir = path.join(root, manners === "answers" ? `${harness}-${copy}` : `${harness}-${copy}-${manners}`)
    fs.mkdirSync(path.join(dir, "bin"), { recursive: true })
    const program = path.join(dir, "bin", harness)
    fs.writeFileSync(program, script(exeOf(harness), copy, manners))
    fs.chmodSync(program, 0o755)
    // INTO THIS MACHINE'S STORE, which is what makes the download need no
    // cache: `pullClosure` checks validity before it copies anything.
    const stored = execFileSync("nix-store", ["--add", dir], { encoding: "utf8" }).trim()
    built.set(key, stored)
    return stored
  }

  const server = http.createServer(async (request, response) => {
    // `/latest/<system>/<harness>.json`, and the system is the asking
    // machine's own — this index publishes every harness it holds for
    // whichever system asks, because what a scenario is about is never which
    // box the run landed on.
    const parts = (request.url ?? "").split("?")[0]?.split("/") ?? []
    const file = parts.length === 4 && parts[1] === "latest" ? parts[3] : undefined
    const harness = file?.endsWith(".json") === true ? file.slice(0, -".json".length) : undefined
    if (harness !== undefined) asks.set(harness, (asks.get(harness) ?? 0) + 1)
    if (harness !== undefined && refused.has(harness)) {
      response.writeHead(503, { "content-type": "text/plain" })
      response.end(`the stand-in index is not serving ${harness}`)
      return
    }
    const waiting = harness === undefined ? undefined : slowly.get(harness)
    if (waiting !== undefined) {
      // THE WAIT ENDS WHEN THE ASKER DOES, and that is not politeness: a
      // scenario about a download that is never allowed to finish sits on an
      // answer for longer than the scenario lasts, and a timer still pending
      // would keep this worker's event loop alive after the run. olai aborts
      // its read when the plugin stops or the caller leaves, which closes the
      // request — so the wait is whichever comes first.
      const answering = Promise.withResolvers<void>()
      const timer = setTimeout(() => answering.resolve(), waiting)
      const left = (): void => {
        clearTimeout(timer)
        answering.resolve()
      }
      request.once("close", left)
      await answering.promise
      request.off("close", left)
      if (request.destroyed) return
    }
    const entry = harness === undefined ? undefined : serving.get(harness)
    if (entry === undefined) {
      response.writeHead(404, { "content-type": "text/plain" })
      response.end("not published")
      return
    }
    response.writeHead(200, { "content-type": "application/json" })
    response.end(JSON.stringify(entry))
  })
  const up = Promise.withResolvers<void>()
  server.listen(0, "127.0.0.1", () => up.resolve())
  await up.promise
  const address = server.address()
  if (address === null || typeof address === "string") {
    throw new Error("the stand-in agent-distro index did not come up on a port")
  }

  const publish = async (harness: string, copy: number, manners: Manners = "answers"): Promise<void> => {
    const stored = copyOf(harness, copy, manners)
    // The revision is 40 hex, which is all the decoder asks of it, and what
    // it says here is the copy number.
    serving.set(harness, { rev: String(copy).padStart(40, "0"), ia: stored, ca: stored })
  }

  return {
    origin: `http://127.0.0.1:${address.port}`,
    publish,
    reset: async (harnesses) => {
      refused.clear()
      slowly.clear()
      serving.clear()
      asks.clear()
      for (const harness of harnesses) await publish(harness, 1)
    },
    withdraw: (harness) => {
      serving.delete(harness)
    },
    refuse: (harness) => {
      refused.add(harness)
    },
    reach: (harness) => {
      refused.delete(harness)
    },
    slow: (harness, millis) => {
      slowly.set(harness, millis)
    },
    asked: (harness) => asks.get(harness) ?? 0,
    stop: async () => {
      const down = Promise.withResolvers<void>()
      server.close(() => down.resolve())
      await down.promise
      fs.rmSync(root, { recursive: true, force: true })
    },
  }
}

/** The one this worker has, started the first time a scenario asks for a
 *  download and kept for the rest of the run. */
let only: Promise<StandInIndex> | null = null

export const standInIndex = (exeOf: (harness: string) => string): Promise<StandInIndex> => {
  only ??= standIn(exeOf)
  return only
}

/** Stop it, if this worker ever started one — the run's teardown. */
export const stopStandInIndex = async (): Promise<void> => {
  const started = only
  only = null
  if (started !== null) await (await started).stop()
}

/**
 * WHAT A SPAWNED SERVE IS TOLD ABOUT DOWNLOADS — this row's four variables,
 * for a scenario pointed at `origin` and for every other scenario, which is
 * pointed at no index at all.
 *
 * The empty index is this plugin's own "it can fetch nothing", never a
 * developer's: a laptop pointed at a real agent-distro must not be able to
 * make a scenario quietly download the real opencode. The cache is an
 * un-routable loopback port (the copies are already in this machine's store,
 * so nothing is ever copied), and the key is a name no copy was signed with.
 *
 * THE SCHEDULE IS ONE SECOND, which is what makes a look for a newer copy due
 * at a conversation start a second after the last — so "a newer copy landed
 * while I was talking" is a scenario rather than a wait. `schedule: false`
 * gives the serve NO schedule, which is this row's own "nothing is ever due":
 * a look then happens only when somebody presses for one, and a scenario that
 * reads the outcome of ONE look, or counts what went to the index, is reading
 * the product rather than the suite's clock.
 */
export const downloadsEnv = (
  origin: string | undefined,
  options: { readonly schedule?: boolean } = {},
): Readonly<Record<string, string>> =>
  origin === undefined ? { OLAI_AGENT_DISTRO_INDEX: "" } : {
    OLAI_AGENT_DISTRO_INDEX: origin,
    OLAI_AGENT_DISTRO_CACHE: "http://127.0.0.1:1",
    OLAI_AGENT_DISTRO_KEY: "e2e-stand-in:0",
    ...(options.schedule === false ? {} : { OLAI_AGENT_DISTRO_SCHEDULE: "1 0" }),
  }
