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
 * One GC root per harness name, `held/<name>`, and notes on each copy it has
 * pointed at (`Steps.held`). The ROOT is what says which copy is held: a
 * record is read back as "the copy the root points at, with that copy's
 * notes", so the copy a record names always has the held root, whichever olai
 * on this machine wrote last. Holding a copy writes its notes first and moves
 * the root second; both are single atomic writes, so two olai holding two
 * copies at once leave one of them, whole. Nothing is cached across a
 * decision: every one re-reads the disk, because another olai may have moved
 * the root since.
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
 * 3. **A new olai.** A copy's notes say which build checked it. A copy checked
 *    by another build is checked again, without a download, before it serves.
 *    One that fails sends the same start on to the newest copy: downloaded,
 *    checked and held, or, when that fails too, both reasons in one sentence.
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
 * The held copy, behind its name's root. A copy handed to a caller, behind a
 * lease root of its own taken BEFORE the hand-out, under the same permit that
 * read which copy is held, and released when the caller's scope closes: one
 * root per lease, so two leases on one copy never share a root and one ending
 * cannot take the other's away. A candidate, behind its own root until it is
 * held or dropped.
 */

import { updateDue } from "@juspay/agent-distro/update/due"
import type { Gate } from "@olai/effect-cordis"
import type { HarnessAsk, HarnessMissing, Harnesses, HarnessStep, HeldHarness } from "@olai/plugin-api/services"
import { Effect, Exit, Fiber, Scope, Semaphore } from "effect"

/** One harness as this machine holds it: the copy its root points at, and
 *  that copy's notes. */
export interface HarnessRecord {
  readonly name: string
  /** The held copy's store path. */
  readonly path: string
  readonly version: string
  /** When this copy was fetched, in epoch seconds. */
  readonly fetchedAt: number
  /** Which olai build last checked this copy ({@link Config.build}). */
  readonly checkedBy: string
  /** When a look last read the index for this name, in epoch seconds;
   *  `null` before any. */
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

/** What reading the index answers. `unpublished` marks the index's own "not
 *  for this machine", which a person can only answer with a copy of their own. */
export type LatestAnswer = Answer<Latest> | { readonly ok: false; readonly why: string; readonly unpublished: true }

/** Every step that leaves this process. */
export interface Steps {
  /** Read the index for the newest copy of `name` this machine can take. */
  readonly latest: (name: string, signal: AbortSignal) => Promise<LatestAnswer>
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
  /** What this machine holds, as the disk says NOW, shared by every olai on it. */
  readonly held: {
    /** Every name held. */
    readonly load: () => Promise<ReadonlyArray<HarnessRecord>>
    /** `name`'s record: the copy its held root points at, with its notes; a
     *  copy with no notes reads as checked by no build, so it is checked
     *  again before it serves. */
    readonly read: (name: string) => Promise<HarnessRecord | null>
    /** Hold `record.path` for `record.name`: its notes written, then the held
     *  root moved onto it. */
    readonly hold: (record: HarnessRecord) => Promise<Answer<void>>
    /** Rewrite the notes on `record.path` (its version, which build checked
     *  it). Moves no root. */
    readonly note: (record: HarnessRecord) => Promise<void>
    /** When a look last read the index for `name`. */
    readonly looked: (name: string, at: number) => Promise<void>
  }
  readonly roots: {
    /** A copy downloaded for a name and not yet held, by this process. */
    readonly candidate: (name: string) => string
    /** A FRESH root for one lease on `path`, never handed out twice. */
    readonly lease: (path: string) => string
  }
  /** Epoch seconds. */
  readonly now: () => number
  /** The directory BOTH checks of a copy run in — its `--version` and the
   *  asker's answer check: one of olai's own that carries no profile, never
   *  the served directory. A launcher reads the profile of the directory it
   *  starts in, and what a check decides is whether the copy answers. */
  readonly checkIn: string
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
  | { readonly kind: "newer" }
  | { readonly kind: "failed"; readonly why: string }
  /** A newer copy was downloaded and did not answer: the engine's own reason,
   *  which the row reads after *newer copy did not answer*. */
  | { readonly kind: "refused"; readonly why: string }
  /** The held copy did not answer this olai, and the newest copy now serves. */
  | { readonly kind: "replaced"; readonly why: string; readonly version: string }
  /** The held copy did not answer this olai, and nothing newer did either. */
  | { readonly kind: "broken"; readonly why: string }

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

/** Why a download found no copy, with the index's "not for this machine"
 *  kept apart: only the asker knows which variable to name then. */
interface Missed {
  readonly why: string
  readonly unpublished: boolean
}

const missing = (why: string): HarnessMissing => ({ _tag: "HarnessMissing", why })

/** The sentence a person reads for a copy that could not be had. */
const missedFor = (ask: HarnessAsk, missed: Missed): HarnessMissing =>
  missing(
    missed.unpublished
      ? `${missed.why}. To run ${ask.name} on this machine, set ${ask.variable} to a copy of your own.`
      : missed.why,
  )

const programOf = (name: string, path: string): string => `${path}/bin/${name}`

const heldOf = (record: HarnessRecord): HeldHarness => ({
  name: record.name,
  path: record.path,
  program: programOf(record.name, record.path),
  version: record.version,
})

const sameRecord = (a: HarnessRecord | undefined, b: HarnessRecord | null): boolean =>
  a === undefined
    ? b === null
    : b !== null && a.path === b.path && a.version === b.version && a.fetchedAt === b.fetchedAt &&
      a.checkedBy === b.checkedBy && a.lookedAt === b.lookedAt

/** A promise-returning step as an Effect that is interrupted by aborting it. */
const step = <A>(run: (signal: AbortSignal) => Promise<A>): Effect.Effect<A> =>
  Effect.tryPromise({ try: run, catch: (cause) => cause }).pipe(
    Effect.catch((cause) => Effect.die(cause)),
  )

/** A write to the disk shared with every olai on this machine, run to its
 *  end once begun: interrupting a promise does not stop it, so a write left
 *  running past a cut would land after the plugin stopped. Uninterruptible,
 *  the cut waits for it instead. */
const write = <A>(run: () => Promise<A>): Effect.Effect<A> => Effect.uninterruptible(step(run))

/** The policy over `steps`, its background work forked into `scope`. */
export interface Policy extends Harnesses {
  /** Every harness this process knows of, for the plugin's status. */
  readonly status: () => ReadonlyArray<HarnessStatus>
  /** Look for a newer copy of `name` now, whatever the schedule says. Refused,
   *  in a sentence, for a name this machine holds no copy of. */
  readonly lookNow: (name: string) => Effect.Effect<void, string>
}

/** `changed` is told after anything {@link Policy.status} reads has moved: a
 *  record read or saved, a look started or ended, a download started or ended. */
export const makePolicy = (
  steps: Steps,
  config: Config,
  scope: Scope.Scope,
  changed: () => void = () => {},
): Effect.Effect<Policy> =>
  Effect.gen(function*() {
    /** What the disk said at the last read, for {@link Harnesses.held}'s
     *  synchronous answer and the status. Never decided from. */
    const records = new Map<string, HarnessRecord>()
    for (const record of yield* step(() => steps.held.load())) records.set(record.name, record)

    const candidates = new Map<string, Candidate>()
    /** Why a downloaded copy did not answer, by its store path: a second
     *  caller who waited on the same download reads the first one's reason. */
    const refusals = new Map<string, string>()
    /** The download of a name, shared by everyone asking for it. */
    const downloads = new Map<string, {
      readonly fiber: Fiber.Fiber<Candidate, Missed>
      readonly listeners: Set<(step: HarnessStep) => void>
    }>()
    const looking = new Set<string>()
    const looks = new Map<string, { readonly at: number; readonly outcome: LookOutcome }>()
    const permits = new Map<string, Semaphore.Semaphore>()

    const permit = (name: string): Semaphore.Semaphore => {
      let one = permits.get(name)
      if (one === undefined) {
        one = Semaphore.makeUnsafe(1)
        permits.set(name, one)
      }
      return one
    }

    const told = (name: string, outcome: LookOutcome): void => {
      looks.set(name, { at: steps.now(), outcome })
      changed()
    }

    /** `name`'s record as the disk says now, kept for the status. */
    const refresh = (name: string): Effect.Effect<HarnessRecord | null> =>
      Effect.gen(function*() {
        const now = yield* step(() => steps.held.read(name))
        if (!sameRecord(records.get(name), now)) {
          if (now === null) records.delete(name)
          else records.set(name, now)
          changed()
        }
        return now
      })

    /** Steps 2 and 3: the program is there and `--version` answers. */
    const runs = (name: string, path: string): Effect.Effect<Answer<string>> =>
      step((signal) => steps.version(programOf(name, path), signal))

    /** Step 4, the asker's: does the engine answer on this program. */
    const answers = (ask: HarnessAsk, path: string): Effect.Effect<Answer<void>> =>
      ask.answers(programOf(ask.name, path), steps.checkIn).pipe(
        Effect.match({
          onSuccess: () => ({ ok: true as const, value: undefined }),
          onFailure: (why) => ({ ok: false as const, why }),
        }),
      )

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

    /** Hold `candidate` for `name`, then drop its candidate root: a copy
     *  rooted at every instant. */
    const hold = (name: string, candidate: Candidate): Effect.Effect<Answer<HarnessRecord>> =>
      Effect.gen(function*() {
        const before = yield* refresh(name)
        const lookedAt = before?.lookedAt ?? steps.now()
        const record: HarnessRecord = {
          name,
          path: candidate.path,
          version: candidate.version,
          fetchedAt: steps.now(),
          checkedBy: config.build,
          lookedAt,
        }
        const held = yield* write(() => steps.held.hold(record))
        if (!held.ok) return held
        // A COPY JUST READ OFF THE INDEX IS A LOOK: the first download stamps
        // it, so the next start does not look again at once.
        if (before?.lookedAt == null) yield* write(() => steps.held.looked(name, lookedAt))
        yield* step(() => steps.unroot(steps.roots.candidate(name)))
        yield* refresh(name)
        return { ok: true as const, value: record }
      })

    /** THE LEASE, taken and its release arranged in one step, in the
     *  caller's scope: a root of its own on `path`, removed when that scope
     *  closes. A copy is never handed over without one. */
    const lease = (path: string, caller: Scope.Scope): Effect.Effect<void, HarnessMissing> =>
      Effect.acquireRelease(
        Effect.gen(function*() {
          const root = steps.roots.lease(path)
          const rooted = yield* step(() => steps.root(root, path))
          if (!rooted.ok) return yield* Effect.fail(missing(`olai could not keep ${path} while it runs: ${rooted.why}`))
          return root
        }),
        (root) => step(() => steps.unroot(root)),
      ).pipe(Effect.asVoid, Scope.provide(caller))

    /** THE BACKGROUND LOOK, forked into this activation's scope: read the
     *  index, and download a different copy as a candidate. */
    const look = (name: string): Effect.Effect<void> =>
      Effect.gen(function*() {
        if (looking.has(name)) return
        looking.add(name)
        changed()
        yield* Effect.forkIn(
          Effect.gen(function*() {
            told(name, yield* lookFor(name))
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
        const held = yield* refresh(name)
        const stamp = (): Effect.Effect<void> =>
          Effect.gen(function*() {
            yield* write(() => steps.held.looked(name, steps.now()))
            yield* refresh(name)
          })
        if (held !== null && held.path === latest.value.storePath) {
          yield* stamp()
          return { kind: "same" }
        }
        const fetched = yield* fetch(name, latest.value, () => {})
        if (!fetched.ok) return { kind: "failed", why: fetched.why }
        candidates.set(name, fetched.value)
        yield* stamp()
        return { kind: "newer" }
      })

    /** THE DOWNLOAD of `name`, or the one already running: forked into this
     *  activation's scope, so the caller waits on it without owning it. The
     *  caller awaits the FIBER rather than a value the fiber would set,
     *  because a fiber interrupted before its first step runs none of its own
     *  code, and a caller waiting on that code would wait forever. */
    const download = (name: string, progress: (step: HarnessStep) => void): Effect.Effect<Candidate, Missed> =>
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
              if (!latest.ok) {
                return yield* Effect.fail<Missed>({ why: latest.why, unpublished: "unpublished" in latest })
              }
              const fetched = yield* fetch(name, latest.value, (line) => tell({ kind: "downloading", detail: line }))
              if (!fetched.ok) return yield* Effect.fail<Missed>({ why: fetched.why, unpublished: false })
              candidates.set(name, fetched.value)
              return fetched.value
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
        return yield* Effect.fail<Missed>({
          why: `the download of ${name} stopped before it finished`,
          unpublished: false,
        })
      })

    /**
     * THE HELD COPY FAILED THIS BUILD'S CHECK: the same start goes on to the
     * newest copy, under `name`'s permit. Downloaded, checked and held, or
     * the reason it could not be, said after `heldWhy` so a person reads both.
     */
    const replace = (ask: HarnessAsk, held: HarnessRecord, heldWhy: string): Effect.Effect<HarnessRecord, HarnessMissing> =>
      Effect.gen(function*() {
        const name = ask.name
        const broken = (why: string) => {
          const sentence = `${heldWhy} ${why}`
          told(name, { kind: "broken", why: sentence })
          return Effect.fail(missing(sentence))
        }
        const latest = yield* step((signal) => steps.latest(name, signal))
        if (!latest.ok) {
          const said = missedFor(ask, { why: latest.why, unpublished: "unpublished" in latest }).why
          return yield* broken(`olai could not look for a newer copy: ${said}`)
        }
        if (latest.value.storePath === held.path) return yield* broken("agent-distro's newest copy is that same one.")
        ask.progress({ kind: "downloading", detail: null })
        const fetched = yield* fetch(name, latest.value, (line) => ask.progress({ kind: "downloading", detail: line }))
        if (!fetched.ok) return yield* broken(`Its newest copy could not be downloaded: ${fetched.why}`)
        ask.progress({ kind: "checking" })
        const answered = yield* answers(ask, fetched.value.path)
        if (!answered.ok) {
          yield* step(() => steps.unroot(steps.roots.candidate(name)))
          return yield* broken(`Its newest copy, ${fetched.value.version}, did not answer either: ${answered.why}`)
        }
        const landed = yield* hold(name, fetched.value)
        if (!landed.ok) return yield* broken(`Its newest copy could not be held: ${landed.why}`)
        told(name, { kind: "replaced", why: heldWhy, version: landed.value.version })
        return landed.value
      })

    /**
     * What a caller gets once the copy is on disk, under `name`'s permit: the
     * candidate checked and held, the held copy re-checked by this build (or
     * replaced by the newest when it fails), or `null` when there is nothing
     * to check yet. A copy handed back is LEASED to `caller` before the
     * permit is let go, so no copy landing after the read can leave it with
     * nothing keeping it.
     */
    const settle = (ask: HarnessAsk, caller: Scope.Scope): Effect.Effect<HeldHarness | null, HarnessMissing> =>
      permit(ask.name).withPermit(Effect.gen(function*() {
        const name = ask.name
        const candidate = candidates.get(name)
        if (candidate !== undefined) {
          candidates.delete(name)
          ask.progress({ kind: "checking" })
          const answered = yield* answers(ask, candidate.path)
          if (answered.ok) {
            const landed = yield* hold(name, candidate)
            if (!landed.ok) return yield* Effect.fail(missing(landed.why))
            yield* lease(landed.value.path, caller)
            return heldOf(landed.value)
          }
          yield* step(() => steps.unroot(steps.roots.candidate(name)))
          // THE CALLER READS WHICH COPY did not answer; the row already says
          // it was the newer one, and reads the engine's reason alone.
          refusals.set(candidate.path, `${name} ${candidate.version} did not answer: ${answered.why}`)
          told(name, { kind: "refused", why: answered.why })
        }
        let record = yield* refresh(name)
        if (record === null) return null
        if (record.checkedBy !== config.build) {
          ask.progress({ kind: "checking" })
          const version = yield* runs(name, record.path)
          const answered = version.ok ? yield* answers(ask, record.path) : version
          if (!answered.ok) {
            const heldWhy = `The ${name} olai holds (${record.version || record.path}) did not answer this olai: ${answered.why}.`
            record = yield* replace(ask, record, heldWhy)
          } else if (version.ok) {
            record = { ...record, version: version.value, checkedBy: config.build }
            yield* write(() => steps.held.note(record!))
            yield* refresh(name)
          }
        }
        yield* lease(record.path, caller)
        if (config.schedule !== null && updateDue(steps.now(), record.lookedAt, config.schedule.period, config.schedule.offset)) {
          yield* look(name)
        }
        return heldOf(record)
      }))

    const ensure = (ask: HarnessAsk): Effect.Effect<HeldHarness, HarnessMissing, Scope.Scope> =>
      Effect.gen(function*() {
        const caller = yield* Effect.scope
        const now = yield* settle(ask, caller)
        if (now !== null) return now
        const downloaded = yield* download(ask.name, ask.progress).pipe(
          Effect.mapError((missed) => missedFor(ask, missed)),
        )
        const fetched = yield* settle(ask, caller)
        if (fetched !== null) return fetched
        // ANOTHER CALLER CHECKED IT FIRST, under the permit, and it did not
        // answer: that caller's reason is this one's too.
        return yield* Effect.fail(missing(
          refusals.get(downloaded.path) ?? `${ask.name} was downloaded and then lost before it could be checked`,
        ))
      })

    const status = (): ReadonlyArray<HarnessStatus> => {
      const names = new Set([...records.keys(), ...looks.keys(), ...downloads.keys()])
      return [...names].sort().map((name) => ({
        name,
        held: records.get(name) ?? null,
        look: looks.get(name) ?? null,
        busy: downloads.has(name) || looking.has(name),
      }))
    }

    const lookNow = (name: string): Effect.Effect<void, string> =>
      Effect.gen(function*() {
        const held = yield* refresh(name)
        if (held === null) {
          return yield* Effect.fail(
            `olai has not downloaded ${name} on this machine, so there is no newer copy of it to look for`,
          )
        }
        yield* look(name)
      })

    return {
      held: (name) => {
        const record = records.get(name)
        return record === undefined ? null : heldOf(record)
      },
      ensure,
      status,
      lookNow,
    }
  })

/** The sentence a caller reads when Agent downloads stops during its call. */
export const SWITCHED_OFF = "Agent downloads was switched off before olai had the agent ready"

/**
 * THE POLICY AS CHAT IS HANDED IT, every call through this activation's
 * gate: a call that arrives after the plugin stopped is refused, and one
 * still running when it stops is cut and joined before the plugin's
 * resources close (`@olai/effect-cordis`'s `gate`). Either way the caller is
 * told, in {@link SWITCHED_OFF}'s words, and nothing is rooted or written
 * for it afterwards. A lease already taken is released by the caller's scope
 * as ever: removing a root needs nothing of the plugin's.
 */
export const offered = (policy: Policy, owned: Gate): Harnesses => ({
  held: policy.held,
  ensure: (ask) =>
    Effect.gen(function*() {
      const caller = yield* Effect.scope
      const exit = yield* owned.through(
        Effect.exit(policy.ensure(ask).pipe(Scope.provide(caller))),
        (started) =>
          started === undefined
            ? Effect.succeed(Exit.fail(missing(SWITCHED_OFF)))
            : Effect.map(Fiber.await(started), (ended) =>
              Exit.isSuccess(ended) ? ended.value : Exit.fail(missing(SWITCHED_OFF))),
      )
      if (Exit.isSuccess(exit)) return exit.value
      if (Exit.hasInterrupts(exit) && !Exit.hasFails(exit) && !Exit.hasDies(exit)) {
        return yield* Effect.fail(missing(SWITCHED_OFF))
      }
      return yield* exit
    }),
})
