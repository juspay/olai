/**
 * RUNNING THE DOWNLOADER — who owns each child, each scratch directory, and
 * the permits that bound them.
 *
 * ## Owners
 *
 * - The ACTIVATION owns the scratch root (`olai-youtube-*` under
 *   `XDG_RUNTIME_DIR`, the system temp directory when there is none) and the
 *   semaphore of {@link CHILDREN} permits. Both are acquired in the plugin's
 *   scope, so switching the row off removes the root after every call that
 *   used it has ended (`../tools.ts` puts the calls behind the row's gate).
 * - Each CALL owns one permit and one directory inside the root, acquired and
 *   released in one scope: the child's `HOME`, its working directory and
 *   where its caption file lands. The directory goes when the call ends,
 *   however it ends.
 * - Each CHILD belongs to the call that started it, acquired with its release
 *   in the same step. It leads a process group of its own, so the release
 *   reaches whatever it started too: `SIGTERM` to the group, then, once the
 *   child has exited or {@link GRACE} has passed, `SIGKILL` to the group, then
 *   a wait until every holder of its output pipes is gone. A call that is
 *   interrupted, times out or is cut by the gate leaves no process behind.
 *
 * ## What a child may see
 *
 * `HOME` (the call's directory) and the proxy and certificate variables in
 * {@link PASSED}, read through the declared `Env` service. Nothing else: no
 * `PATH`, no `OLAI_*` door, no provider key. The packaged yt-dlp names every
 * program it runs by absolute path, so it needs no `PATH`.
 */

import { spawn } from "node:child_process"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

import { Deferred, Duration, Effect, Semaphore } from "effect"

import { NO_DOWNLOADER, NOT_EXECUTABLE, TIMED_OUT, TIMEOUT_SECONDS, YoutubeRefusal } from "../refusals.ts"

/** The variables passed through to a child, when set. */
export const PASSED: ReadonlyArray<string> = [
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "ALL_PROXY",
  "NO_PROXY",
  "http_proxy",
  "https_proxy",
  "all_proxy",
  "no_proxy",
  "SSL_CERT_FILE",
  "SSL_CERT_DIR",
  "NIX_SSL_CERT_FILE",
  "REQUESTS_CA_BUNDLE",
  "CURL_CA_BUNDLE",
]

/** At most this many children at a time, across every call. */
export const CHILDREN = 2

/** How long a child has to leave after `SIGTERM` before `SIGKILL`. */
export const GRACE = Duration.seconds(5)

export interface Child {
  /** The exit status; `null` for a child that was signalled or never ran. */
  readonly code: number | null
  readonly stdout: string
  readonly stderr: string
}

export interface Call {
  /** This call's own directory: the child's `HOME` and working directory. */
  readonly dir: string
  /** One child, run to its end. */
  readonly run: (argv: ReadonlyArray<string>) => Effect.Effect<Child, YoutubeRefusal>
}

export interface Downloader {
  /** Run `work` holding one permit and one fresh directory, both released
   *  when it ends. Refuses at once when no downloader is configured. */
  readonly call: <A>(work: (call: Call) => Effect.Effect<A, YoutubeRefusal>) => Effect.Effect<A, YoutubeRefusal>
}

interface Running {
  readonly pid: number | undefined
  readonly ended: Deferred.Deferred<Child & { readonly started: boolean }>
}

const signal = (pid: number | undefined, which: NodeJS.Signals): void => {
  if (pid === undefined) return
  try {
    process.kill(-pid, which)
  } catch {
    // ESRCH: the whole group is already gone, which is what was asked for.
  }
}

/** Start one child; never fails. The child's end — its exit status and both
 *  streams, once every holder of its pipes has closed them — completes
 *  `ended`. A binary that cannot start completes it with `started: false`. */
const start = (binary: string, argv: ReadonlyArray<string>, dir: string, env: NodeJS.ProcessEnv): Running => {
  const ended = Deferred.makeUnsafe<Child & { readonly started: boolean }>()
  let stdout = ""
  let stderr = ""
  const child = spawn(binary, [...argv], { cwd: dir, env, stdio: ["ignore", "pipe", "pipe"], detached: true })
  child.stdout.setEncoding("utf8")
  child.stderr.setEncoding("utf8")
  child.stdout.on("data", (chunk: string) => { stdout += chunk })
  child.stderr.on("data", (chunk: string) => { stderr += chunk })
  child.on("error", (error) => {
    // A spawn that never happened has no pid and may never close.
    if (child.pid === undefined) Deferred.doneUnsafe(ended, Effect.succeed({ code: null, stdout, stderr: error.message, started: false }))
  })
  child.on("close", (code) => {
    Deferred.doneUnsafe(ended, Effect.succeed({ code, stdout, stderr, started: true }))
  })
  return { pid: child.pid, ended }
}

/** The release: nothing for a child that has ended; otherwise the group is
 *  asked, then made, to stop, and the release returns once it has. */
const stop = (running: Running): Effect.Effect<void> =>
  Effect.gen(function*() {
    if (yield* Deferred.isDone(running.ended)) return
    signal(running.pid, "SIGTERM")
    yield* Effect.raceFirst(Effect.asVoid(Deferred.await(running.ended)), Effect.sleep(GRACE))
    signal(running.pid, "SIGKILL")
    yield* Deferred.await(running.ended)
  })

export const openDownloader = (input: {
  readonly binary: string | undefined
  readonly vars: Record<string, string | undefined>
}) =>
  Effect.gen(function*() {
    const binary = input.binary?.trim() || undefined
    const env: NodeJS.ProcessEnv = {}
    for (const key of PASSED) {
      const value = input.vars[key]
      if (value !== undefined && value !== "") env[key] = value
    }
    const root = yield* Effect.acquireRelease(
      Effect.promise(() => mkdtemp(join(resolve(input.vars["XDG_RUNTIME_DIR"]?.trim() || tmpdir()), "olai-youtube-"))),
      (path) => Effect.promise(() => rm(path, { recursive: true, force: true })),
    )
    const permits = yield* Semaphore.make(CHILDREN)

    const runIn = (exe: string, dir: string) => (argv: ReadonlyArray<string>): Effect.Effect<Child, YoutubeRefusal> =>
      Effect.scoped(
        Effect.acquireRelease(Effect.sync(() => start(exe, argv, dir, { ...env, HOME: dir })), stop).pipe(
          Effect.flatMap((running) => Deferred.await(running.ended)),
        ),
      ).pipe(
        Effect.timeoutOrElse({
          duration: Duration.seconds(TIMEOUT_SECONDS),
          orElse: () => Effect.fail(new YoutubeRefusal({ reason: TIMED_OUT })),
        }),
        Effect.flatMap(({ started, ...child }) =>
          started ? Effect.succeed(child) : Effect.fail(new YoutubeRefusal({ reason: NOT_EXECUTABLE }))
        ),
      )

    const downloader: Downloader = {
      call: (work) =>
        binary === undefined
          ? Effect.fail(new YoutubeRefusal({ reason: NO_DOWNLOADER }))
          : permits.withPermits(1)(
            Effect.acquireUseRelease(
              Effect.promise(() => mkdtemp(join(root, "call-"))),
              (dir) => work({ dir, run: runIn(binary, dir) }),
              (dir) => Effect.promise(() => rm(dir, { recursive: true, force: true })),
            ),
          ),
    }
    return downloader
  })
