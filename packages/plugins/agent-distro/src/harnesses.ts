/**
 * THE POLICY BEHIND `Harnesses` — which copy of each agent this machine holds,
 * when to fetch one, when to look for a newer one, what a copy must pass before
 * it answers, and which copies must stay on disk.
 *
 * Every step that touches the network, Nix or the disk is a {@link Steps}
 * member, handed in; `./steps.ts` holds the real ones. So everything here is a
 * decision a unit test can drive with a made-up index, a made-up store and a
 * made-up clock.
 *
 * ## What is held, and where it is written down
 *
 * One {@link HarnessRecord} per harness name, saved whole (the real disk
 * writes it beside the others and renames it into place), and one GC root on
 * the copy it names. A record is replaced only after the copy it names has
 * passed every check, so a session start always reads a copy that answered.
 *
 * ## The three ways a copy arrives
 *
 * 1. **First use.** Nothing is held. {@link Harnesses.ensure} starts one
 *    download, owned by this activation's scope rather than by the caller, so
 *    every caller asking for the same name waits on the same one and a caller
 *    leaving does not cancel it. The download lands as a CANDIDATE; the caller
 *    checks it and, if it answers, holds it.
 * 2. **A newer copy.** A held copy is served at once, and if upstream's
 *    schedule says a look is due (`updateDue`, over the last successful look),
 *    one is started in the background. A different store path in the index is a
 *    newer copy: downloaded, its program checked, and kept as a candidate for
 *    the next caller, whose own check decides whether it is held. The
 *    revision in the index is not compared: it moves with every upstream commit,
 *    including the ones that left this harness alone.
 * 3. **A new olai.** A record says which build checked its copy. A copy checked
 *    by another build is checked again, without a download, before it serves.
 *
 * ## What a copy passes
 *
 * Nix verifies the bytes on the way in (a signed path against the cache's key,
 * a content-addressed one against its own hash). Then the program must be
 * there and run, `<program> --version` must exit 0 (upstream's own smoke, and
 * its output is the version a person is shown), and the engine must answer when
 * started on it ({@link HarnessAsk.answers}, the asker's own). A copy that fails
 * never serves: an older one keeps serving, and the failure is kept on the
 * plugin's status rather than remembered as an answer, so the next caller tries
 * again.
 *
 * ## What stays on disk
 *
 * The held copy, behind its name's root. A copy a session is still running,
 * behind a lease root this process holds until the last session using it
 * closes. A candidate, behind its own root until it is held or dropped.
 */

import { updateDue } from "@juspay/agent-distro/update/due"
import type { HarnessAsk, HarnessMissing, Harnesses, HarnessStep, HeldHarness } from "@olai/plugin-api/services"
import { Effect, Exit, Fiber, Scope, Semaphore } from "effect"

/** One harness as this machine holds it, saved as a whole. */
export interface HarnessRecord {
  readonly name: string
  /** The held copy's store path. */
  readonly path: string
  readonly version: string
  /** When this copy was fetched, in epoch seconds. */
  readonly fetchedAt: number
  /** Which olai build last checked this copy ({@link Config.build}). */
  readonly checkedBy: string
  /** When a look last read the index, in epoch seconds; `null` before any. */
  readonly lookedAt: number | null
}

/** The newest copy the index names for a harness on this machine. */
export interface Latest {
  readonly storePath: string
  /** For a signed path: the key Nix checks it against, and why this machine
   *  is sent the signed copy rather than the content-addressed one, which
   *  needs no trust. Absent for a content-addressed path. */
  readonly signed?: { readonly key: string; readonly because: string }
}

/** What a step answers: its value, or why not, in a sentence. */
export type Answer<A> = { readonly ok: true; readonly value: A } | { readonly ok: false; readonly why: string }

/** The roots this policy keeps, by what they keep. */
export interface Roots {
  /** The copy held for a name. */
  readonly held: (name: string) => string
  /** A copy downloaded for a name and not yet held. */
  readonly candidate: (name: string) => string
  /** A copy a session in this process is still running. */
  readonly lease: (path: string) => string
}

/** Every step that leaves this process. */
export interface Steps {
  /** Read the index for the newest copy of `name` this machine can take. */
  readonly latest: (name: string, signal: AbortSignal) => Promise<Answer<Latest>>
  /** Put `latest` in this machine's store, behind `root`. */
  readonly pull: (pull: {
    readonly latest: Latest
    readonly root: string
    readonly onProgress: (line: string) => void
    readonly signal: AbortSignal
  }) => Promise<Answer<void>>
  /** Run `<program> --version`: the first line it printed, or why it could not. */
  readonly version: (program: string, signal: AbortSignal) => Promise<Answer<string>>
  /** Point `root` at `path`, registered with Nix's collector. */
  readonly root: (root: string, path: string) => Promise<Answer<void>>
  /** Remove `root`; a root that is not there is already removed. */
  readonly unroot: (root: string) => Promise<void>
  readonly records: {
    readonly load: () => Promise<ReadonlyArray<HarnessRecord>>
    /** Replace the record for `record.name`, whole. */
    readonly save: (record: HarnessRecord) => Promise<void>
  }
  readonly roots: Roots
  /** Epoch seconds. */
  readonly now: () => number
}

/** What this activation was configured with. */
export interface Config {
  /** Upstream's schedule (`lib/schedule.nix`), or `null` when none was
   *  given: then no look is ever due. */
  readonly schedule: { readonly period: number; readonly offset: number } | null
  /** Which olai build this is. A copy checked by another is checked again. */
  readonly build: string
}

/** How the last look for one harness ended, for the plugin's status. */
export type LookOutcome =
  | { readonly kind: "same" }
  | { readonly kind: "newer"; readonly path: string; readonly version: string }
  | { readonly kind: "failed"; readonly why: string }
  | { readonly kind: "refused"; readonly why: string }

/** One harness's line on the plugin's status. */
export interface HarnessStatus {
  readonly name: string
  readonly held: HarnessRecord | null
  /** The last look this process made, and when (epoch seconds). */
  readonly look: { readonly at: number; readonly outcome: LookOutcome } | null
  /** Whether a download or a look is running now. */
  readonly busy: boolean
}

/** A copy downloaded and checked as far as this policy can check it alone. */
interface Candidate {
  readonly path: string
  readonly version: string
}

const missing = (why: string): HarnessMissing => ({ _tag: "HarnessMissing", why })

const programOf = (name: string, path: string): string => `${path}/bin/${name}`

const heldOf = (record: HarnessRecord): HeldHarness => ({
  name: record.name,
  path: record.path,
  program: programOf(record.name, record.path),
  version: record.version,
})

/** A promise-returning step as an Effect that is interrupted by aborting it. */
const step = <A>(run: (signal: AbortSignal) => Promise<A>): Effect.Effect<A> =>
  Effect.tryPromise({ try: run, catch: (cause) => cause }).pipe(
    Effect.catch((cause) => Effect.die(cause)),
  )

/** The policy over `steps`, its background work forked into `scope`. */
export interface Policy extends Harnesses {
  /** Every harness this process knows of, for the plugin's status. */
  readonly status: () => ReadonlyArray<HarnessStatus>
  /** Look for a newer copy of `name` now, whatever the schedule says. */
  readonly lookNow: (name: string) => Effect.Effect<void>
}

/** `changed` is told after anything {@link Policy.status} reads has moved: a
 *  record saved, a look started or ended, a download started or ended. */
export const makePolicy = (
  steps: Steps,
  config: Config,
  scope: Scope.Scope,
  changed: () => void = () => {},
): Effect.Effect<Policy> =>
  Effect.gen(function*() {
    const records = new Map<string, HarnessRecord>()
    for (const record of yield* step(() => steps.records.load())) records.set(record.name, record)

    const candidates = new Map<string, Candidate>()
    /** The first download of a name, shared by everyone asking for it. */
    const downloads = new Map<string, {
      readonly fiber: Fiber.Fiber<void, HarnessMissing>
      readonly listeners: Set<(step: HarnessStep) => void>
    }>()
    const looking = new Set<string>()
    const looks = new Map<string, { readonly at: number; readonly outcome: LookOutcome }>()
    const permits = new Map<string, Semaphore.Semaphore>()
    const leases = new Map<string, number>()

    const permit = (name: string): Semaphore.Semaphore => {
      let one = permits.get(name)
      if (one === undefined) {
        one = Semaphore.makeUnsafe(1)
        permits.set(name, one)
      }
      return one
    }

    /** Steps 2 and 3: the program is there and `--version` answers. */
    const runs = (name: string, path: string): Effect.Effect<Answer<string>> =>
      step((signal) => steps.version(programOf(name, path), signal))

    /** Download `latest` behind `name`'s candidate root and check its
     *  program: a candidate, or why not. */
    const fetch = (name: string, latest: Latest, onProgress: (line: string) => void): Effect.Effect<Answer<Candidate>> =>
      Effect.gen(function*() {
        const pulled = yield* step((signal) =>
          steps.pull({ latest, root: steps.roots.candidate(name), onProgress, signal })
        )
        if (!pulled.ok) return pulled
        const version = yield* runs(name, latest.storePath)
        if (!version.ok) {
          yield* step(() => steps.unroot(steps.roots.candidate(name)))
          return version
        }
        return { ok: true as const, value: { path: latest.storePath, version: version.value } }
      })

    const save = (record: HarnessRecord): Effect.Effect<void> =>
      Effect.gen(function*() {
        yield* step(() => steps.records.save(record))
        records.set(record.name, record)
        changed()
      })

    /** Hold `candidate` for `name`: its root, then its record, then the
     *  candidate root goes. The order keeps a copy rooted at every instant. */
    const land = (name: string, candidate: Candidate): Effect.Effect<Answer<HarnessRecord>> =>
      Effect.gen(function*() {
        const rooted = yield* step(() => steps.root(steps.roots.held(name), candidate.path))
        if (!rooted.ok) return rooted
        const record: HarnessRecord = {
          name,
          path: candidate.path,
          version: candidate.version,
          fetchedAt: steps.now(),
          checkedBy: config.build,
          lookedAt: records.get(name)?.lookedAt ?? steps.now(),
        }
        yield* save(record)
        yield* step(() => steps.unroot(steps.roots.candidate(name)))
        return { ok: true as const, value: record }
      })

    /** Step 4, the asker's: does the engine answer on this program. */
    const answers = (ask: HarnessAsk, program: string): Effect.Effect<Answer<void>> =>
      ask.answers(program).pipe(
        Effect.match({
          onSuccess: () => ({ ok: true as const, value: undefined }),
          onFailure: (why) => ({ ok: false as const, why }),
        }),
      )

    /** THE BACKGROUND LOOK, forked into this activation's scope: read the
     *  index, and download a different copy as a candidate. */
    const look = (name: string): Effect.Effect<void> =>
      Effect.gen(function*() {
        if (looking.has(name)) return
        looking.add(name)
        changed()
        yield* Effect.forkIn(
          Effect.gen(function*() {
            const outcome = yield* lookFor(name)
            looks.set(name, { at: steps.now(), outcome })
          }).pipe(Effect.ensuring(Effect.sync(() => {
            looking.delete(name)
            changed()
          }))),
          scope,
        )
      })

    const lookFor = (name: string): Effect.Effect<LookOutcome> =>
      Effect.gen(function*() {
        const latest = yield* step((signal) => steps.latest(name, signal))
        if (!latest.ok) return { kind: "failed", why: latest.why }
        const held = records.get(name)
        const stamp = (): Effect.Effect<void> =>
          held === undefined ? Effect.void : save({ ...records.get(name) ?? held, lookedAt: steps.now() })
        if (held !== undefined && held.path === latest.value.storePath) {
          yield* stamp()
          return { kind: "same" }
        }
        const fetched = yield* fetch(name, latest.value, () => {})
        if (!fetched.ok) return { kind: "failed", why: fetched.why }
        candidates.set(name, fetched.value)
        yield* stamp()
        return { kind: "newer", path: fetched.value.path, version: fetched.value.version }
      })

    /** THE FIRST DOWNLOAD of `name`, or the one already running: forked into
     *  this activation's scope, so the caller waits on it without owning it.
     *  The caller awaits the FIBER rather than a value the fiber would set,
     *  because a fiber interrupted before its first step runs none of its own
     *  code, and a caller waiting on that code would wait forever. */
    const download = (name: string, progress: (step: HarnessStep) => void): Effect.Effect<void, HarnessMissing> =>
      Effect.gen(function*() {
        let running = downloads.get(name)
        // One that ended with nobody waiting is an answer nobody heard, and a
        // failure is not remembered: start again.
        if (running === undefined || running.fiber.pollUnsafe() !== undefined) {
          const listeners = new Set<(step: HarnessStep) => void>()
          const tell = (said: HarnessStep) => {
            for (const listener of listeners) listener(said)
          }
          const fiber = yield* Effect.forkIn(
            Effect.gen(function*() {
              const latest = yield* step((signal) => steps.latest(name, signal))
              if (!latest.ok) return yield* Effect.fail(missing(latest.why))
              const fetched = yield* fetch(name, latest.value, (line) => tell({ kind: "downloading", detail: line }))
              if (!fetched.ok) return yield* Effect.fail(missing(fetched.why))
              candidates.set(name, fetched.value)
            }),
            scope,
          )
          running = { fiber, listeners }
          downloads.set(name, running)
          changed()
        }
        const mine = running
        mine.listeners.add(progress)
        progress({ kind: "downloading", detail: null })
        const exit = yield* Fiber.await(mine.fiber).pipe(
          Effect.ensuring(Effect.sync(() => {
            mine.listeners.delete(progress)
            // A caller that left early leaves a running download to the rest.
            if (downloads.get(name) === mine && mine.fiber.pollUnsafe() !== undefined) {
              downloads.delete(name)
              changed()
            }
          })),
        )
        if (Exit.isSuccess(exit) || Exit.hasFails(exit)) return yield* exit
        return yield* Effect.fail(missing(`the download of ${name} stopped before it finished`))
      })

    /** What a caller gets once the copy is on disk, under `name`'s permit:
     *  the candidate checked and held, the held copy re-checked by this build,
     *  or `null` when there is nothing to check yet. */
    const settle = (ask: HarnessAsk): Effect.Effect<HeldHarness | null, HarnessMissing> =>
      permit(ask.name).withPermit(Effect.gen(function*() {
        const name = ask.name
        const candidate = candidates.get(name)
        if (candidate !== undefined) {
          candidates.delete(name)
          ask.progress({ kind: "checking" })
          const answered = yield* answers(ask, programOf(name, candidate.path))
          if (answered.ok) {
            const landed = yield* land(name, candidate)
            if (!landed.ok) return yield* Effect.fail(missing(landed.why))
            return heldOf(landed.value)
          }
          yield* step(() => steps.unroot(steps.roots.candidate(name)))
          const why = `${name} ${candidate.version} did not answer: ${answered.why}`
          looks.set(name, { at: steps.now(), outcome: { kind: "refused", why } })
          changed()
          if (!records.has(name)) return yield* Effect.fail(missing(why))
        }
        const record = records.get(name)
        if (record === undefined) return null
        if (record.checkedBy !== config.build) {
          ask.progress({ kind: "checking" })
          const version = yield* runs(name, record.path)
          if (!version.ok) return yield* Effect.fail(missing(version.why))
          const answered = yield* answers(ask, programOf(name, record.path))
          if (!answered.ok) return yield* Effect.fail(missing(`${name} ${version.value} did not answer: ${answered.why}`))
          yield* save({ ...record, version: version.value, checkedBy: config.build })
        }
        const current = records.get(name) ?? record
        if (config.schedule !== null && updateDue(steps.now(), current.lookedAt, config.schedule.period, config.schedule.offset)) {
          yield* look(name)
        }
        return heldOf(current)
      }))

    const ensure = (ask: HarnessAsk): Effect.Effect<HeldHarness, HarnessMissing> =>
      Effect.gen(function*() {
        const now = yield* settle(ask)
        if (now !== null) return now
        yield* download(ask.name, ask.progress)
        const fetched = yield* settle(ask)
        if (fetched !== null) return fetched
        return yield* Effect.fail(missing(`${ask.name} was downloaded and then lost before it could be checked`))
      })

    const lease = (held: HeldHarness): Effect.Effect<void, never, Scope.Scope> =>
      Effect.acquireRelease(
        Effect.gen(function*() {
          const count = leases.get(held.path) ?? 0
          leases.set(held.path, count + 1)
          if (count === 0) {
            const rooted = yield* step(() => steps.root(steps.roots.lease(held.path), held.path))
            if (!rooted.ok) yield* Effect.logWarning(`agent-distro: no lease root for ${held.path}: ${rooted.why}`)
          }
        }),
        () =>
          Effect.gen(function*() {
            const count = (leases.get(held.path) ?? 1) - 1
            if (count > 0) {
              leases.set(held.path, count)
              return
            }
            leases.delete(held.path)
            yield* step(() => steps.unroot(steps.roots.lease(held.path)))
          }),
      )

    const status = (): ReadonlyArray<HarnessStatus> => {
      const names = new Set([...records.keys(), ...looks.keys(), ...downloads.keys()])
      return [...names].sort().map((name) => ({
        name,
        held: records.get(name) ?? null,
        look: looks.get(name) ?? null,
        busy: downloads.has(name) || looking.has(name),
      }))
    }

    return {
      held: (name) => {
        const record = records.get(name)
        return record === undefined ? null : heldOf(record)
      },
      ensure,
      lease,
      status,
      lookNow: look,
    }
  })
