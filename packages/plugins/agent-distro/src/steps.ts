/**
 * THE REAL STEPS — the network, Nix and the disk, behind `./harnesses.ts`'s
 * {@link Steps}.
 *
 * Which copy: one HTTPS read of agent-distro's index per look, the `latest/`
 * entry under the harness's own name, through `@kolu/surface-remote`'s
 * `readPublishedClosure`. Which form: `closureRoute`, from the version of the
 * Nix that VERIFIES what this machine's store takes ({@link storeNix}: its
 * daemon's, on a daemon store), which is not always the `nix` program olai
 * runs: a packaged olai carries one for a machine with none on its `PATH`,
 * and a newer daemon refuses the content-addressed form that older program
 * would ask for. Getting it here: `pullClosure`, which has this machine's Nix
 * copy the path from agent-distro's cache and root it. These are the three
 * kolu's own agent delivery is built on.
 *
 * Every program this starts — `nix`, `nix-store`, an agent's `--version` —
 * starts through `@kolu/child`, the one door olai's subprocesses go through.
 *
 * WHERE THINGS ARE KEPT. Everything is per machine rather than per served
 * directory, because every olai on a machine runs the same agents:
 *
 *     <state>/roots/held/<name>                     the held copy's GC root
 *     <state>/notes/<name>/<basename>.json          what was learnt of one copy
 *     <state>/notes/<name>/looked.json              when a look last read the index
 *     <state>/roots/candidates/<pid>/<name>         a copy downloaded, not yet held
 *     <state>/roots/leases/<pid>/<basename>-<n>     one lease on a copy still running
 *
 * The held ROOT is what says which copy is held, so no record can name a copy
 * the root does not keep: holding a copy writes its notes, then moves the
 * root. Each is one atomic write (a file renamed into place; `nix-store
 * --add-root` replaces its symlink the same way).
 *
 * `<state>` is `$XDG_STATE_HOME/olai/agent-distro`, or `~/.local/state/…`.
 * Candidates and leases are per process, so one olai finishing with a copy
 * never takes it from another; {@link sweep} removes those of processes that
 * are gone.
 */

import { readdir, readFile, readlink, mkdir, rename, rm, stat, writeFile, access } from "node:fs/promises"
import { constants } from "node:fs"
import { basename, dirname, join } from "node:path"

import { start } from "@kolu/child"
import {
  closureRoute,
  DEFAULT_SSH_KEEPALIVE,
  fetchClosureIndex,
  makeStepBudget,
  PROVISION_STEP_MAX_EXPIRIES,
  PROVISION_STEP_SILENCE_BASE_MS,
  type FetchText,
  type HostNix,
  pullClosure,
  readPublishedClosure,
  resolveHostNix,
  signedBecause,
} from "@kolu/surface-remote"
import { Schema } from "effect"

import type { Answer, HarnessRecord, LatestAnswer, Steps } from "./harnesses.ts"

/** What the wrapper baked, read once from the environment. */
export interface Baked {
  /** The index's base URL; `null` when olai was started without one. */
  readonly index: string | null
  readonly cache: string | null
  readonly key: string | null
}

/** How long `<program> --version` may take. A launcher resolves the profiles
 *  in effect before it runs the program, so it is not instant. */
const VERSION_TIMEOUT_MS = 60_000

const failed = (why: string) => ({ ok: false as const, why })

const said = (cause: unknown): string => cause instanceof Error ? cause.message : String(cause)

/** Run a command to completion through `@kolu/child`: its exit code and what
 *  it printed. Aborting `signal`, or `timeoutMs` passing, stops it. */
const run = async (file: string, args: ReadonlyArray<string>, signal: AbortSignal, timeoutMs: number, cwd?: string) => {
  const child = start(file, args, { cwd, stdio: ["ignore", "pipe", "pipe"], drain: { stdout: true, stderr: true } })
  const stop = () => void child.stop()
  const timer = setTimeout(stop, timeoutMs)
  signal.addEventListener("abort", stop, { once: true })
  try {
    const ended = await Promise.race([
      child.closed.then((close) => ({ kind: "closed" as const, close })),
      child.unstartable.then((why) => ({ kind: "unstartable" as const, why })),
    ])
    if (ended.kind === "unstartable") return { code: null, stdout: "", stderr: ended.why }
    return { code: ended.close.code, stdout: child.out(), stderr: child.err() }
  } finally {
    clearTimeout(timer)
    signal.removeEventListener("abort", stop)
  }
}

/** The machine's state directory for this plugin, or `null` with neither
 *  `XDG_STATE_HOME` nor `HOME` set. */
export const stateDirectory = (vars: Record<string, string | undefined>): string | null => {
  const xdg = vars["XDG_STATE_HOME"]
  if (xdg !== undefined && xdg !== "") return join(xdg, "olai", "agent-distro")
  const home = vars["HOME"]
  if (home !== undefined && home !== "") return join(home, ".local", "state", "olai", "agent-distro")
  return null
}

/** Whether a process with this id is running. */
const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0)
    return true
  } catch (cause) {
    // EPERM: it runs, as somebody else.
    return typeof cause === "object" && cause !== null && "code" in cause && cause.code === "EPERM"
  }
}

/** Whether this process has swept already: see {@link sweep}. */
let swept = false

/** Leases handed out by this PROCESS, across activations: a lease root from
 *  an earlier activation may still be held by a conversation running now, so
 *  a later activation counting from zero again would reuse its name. */
let leases = 0

/**
 * Remove the per-process roots of processes that are gone. This process's
 * own directory goes too, but only on the FIRST activation in this process:
 * there it can only be a dead process's whose id was reused. On a later one
 * (the plugin switched off and on) it holds the leases of conversations
 * still running, which outlive the activation that took them.
 */
export const sweep = async (state: string): Promise<void> => {
  // THE DIRECTORY BOTH CHECKS RUN IN, made before anything is checked.
  await mkdir(checkDirectory(state), { recursive: true })
  const first = !swept
  swept = true
  for (const kind of ["candidates", "leases"]) {
    const dir = join(state, "roots", kind)
    const pids = await readdir(dir).catch(() => [] as string[])
    for (const pid of pids) {
      const n = Number(pid)
      if (Number.isInteger(n) && alive(n) && (n !== process.pid || !first)) continue
      await rm(join(dir, pid), { recursive: true, force: true })
    }
  }
}

/** What is learnt of one copy, written beside its basename. */
const NotesSchema = Schema.Struct({
  path: Schema.String,
  version: Schema.String,
  fetchedAt: Schema.Number,
  checkedBy: Schema.String,
})

const LookedSchema = Schema.Struct({ at: Schema.Number })

const decoded = <A>(schema: Schema.Codec<A>, text: string | null): A | null => {
  if (text === null) return null
  try {
    return Schema.decodeUnknownSync(schema)(JSON.parse(text))
  } catch {
    return null
  }
}

/** Write `text` to `file` whole: beside it, then renamed into place. */
const replaceFile = async (file: string, text: string): Promise<void> => {
  await mkdir(dirname(file), { recursive: true })
  const next = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`
  await writeFile(next, text)
  await rename(next, file)
}

/** How long a copy's notes are kept once the held root has moved off it: long
 *  enough that another olai holding it a moment ago has written its root. */
const NOTES_KEPT_MS = 60 * 60 * 1000

/**
 * THE VERSION OF THE NIX THAT VERIFIES WHAT THIS MACHINE'S STORE TAKES —
 * `nix store info --json`'s `version`: a daemon store's DAEMON, whichever
 * `nix` asks. `null` when the store names none. This, and not `nix
 * --version`, decides which form of a copy the store will accept.
 */
const storeNix = async (signal: AbortSignal): Promise<Answer<string | null>> => {
  const { code, stdout, stderr } = await run(
    "nix",
    ["--extra-experimental-features", "nix-command", "store", "info", "--json"],
    signal,
    PROVISION_STEP_SILENCE_BASE_MS,
  )
  if (code !== 0) return failed(`\`nix store info\` exited ${code ?? "without starting"}: ${stderr.trim()}`)
  let parsed: unknown
  try {
    parsed = JSON.parse(stdout)
  } catch {
    return failed(`\`nix store info\` answered ${JSON.stringify(stdout.trim())}, not JSON`)
  }
  const version = typeof parsed === "object" && parsed !== null && "version" in parsed ? parsed.version : null
  if (version === null || version === undefined) return { ok: true, value: null }
  if (typeof version !== "string") return failed(`\`nix store info\` named version ${JSON.stringify(version)}`)
  return { ok: true, value: version }
}

/** What reading the index needs of this machine and of the network: kept
 *  apart so a test can give the `nix` program and the store two different
 *  versions. */
export interface Probes {
  /** The machine's system, and the version of the `nix` program on `PATH`. */
  readonly host: (signal: AbortSignal) => Promise<HostNix>
  /** The version of the Nix that verifies what the store takes. */
  readonly store: (signal: AbortSignal) => Promise<Answer<string | null>>
  readonly fetchText: FetchText
}

const realProbes: Probes = {
  host: (signal) => resolveHostNix("localhost", { signal, onProgress: () => {} }),
  store: storeNix,
  fetchText: fetchClosureIndex,
}

/**
 * READ THE INDEX FOR `name`, and choose the copy this machine's STORE takes:
 * the system is the `nix` program's to say, the form is the store's
 * ({@link storeNix}). A store that names no version is sent the signed copy,
 * since whether it could verify the other form is not known.
 */
export const latestOf = (baked: Baked, probes: Probes) => async (name: string, signal: AbortSignal): Promise<LatestAnswer> => {
  if (baked.index === null) {
    return failed(
      "olai was started without agent-distro's index (OLAI_AGENT_DISTRO_INDEX), so it can fetch no agent",
    )
  }
  try {
    const host = await probes.host(signal)
    const store = await probes.store(signal)
    if (!store.ok) return store
    const read = await readPublishedClosure(probes.fetchText, { rawBase: baked.index }, "latest", host.system, name)
    if (read.kind === "not-published") {
      return {
        ok: false,
        why: `agent-distro publishes no ${name} for ${host.system} (${read.url} answered 404)`,
        unpublished: true,
      }
    }
    const storeNix = store.value
    const route = storeNix === null
      ? { kind: "signed" as const, storePath: read.entry.ia, because: null }
      : closureRoute({ system: host.system, nixVersion: storeNix }, read.entry)
    if (route.kind === "content-addressed") return { ok: true, value: { storePath: route.storePath } }
    if (baked.key === null) {
      return failed(
        `this machine takes the signed copy of ${name}, and olai was started without the key it is signed with (OLAI_AGENT_DISTRO_KEY)`,
      )
    }
    const because = route.because === null || storeNix === null
      ? "its Nix store names no version, so olai cannot tell whether it verifies the content-addressed copy"
      : signedBecause(route.because, { system: host.system, nixVersion: storeNix })
    return { ok: true, value: { storePath: route.storePath, signed: { key: baked.key, because } } }
  } catch (cause) {
    return failed(said(cause))
  }
}

/** The directory both checks of a copy run in ({@link Steps.checkIn}): under
 *  this plugin's state, where no profile is, and never the served directory. */
export const checkDirectory = (state: string): string => join(state, "check")

export const realSteps = (state: string, baked: Baked): Steps => {
  const checkIn = checkDirectory(state)
  const notes = join(state, "notes")
  const roots = join(state, "roots")
  const heldRoot = (name: string) => join(roots, "held", name)
  const notesOf = (name: string, path: string) => join(notes, name, `${basename(path)}.json`)
  const lookedOf = (name: string) => join(notes, name, "looked.json")

  const rootAt = async (root: string, path: string): Promise<Answer<void>> => {
    try {
      await mkdir(dirname(root), { recursive: true })
      const { code, stderr } = await run(
        "nix-store",
        ["--realise", path, "--add-root", root, "--indirect"],
        AbortSignal.timeout(PROVISION_STEP_SILENCE_BASE_MS),
        PROVISION_STEP_SILENCE_BASE_MS,
      )
      return code === 0
        ? { ok: true, value: undefined }
        : failed(`\`nix-store --add-root ${root}\` exited ${code ?? "without starting"}: ${stderr.trim()}`)
    } catch (cause) {
      return failed(`\`nix-store --add-root ${root}\` did not run: ${said(cause)}`)
    }
  }

  const read = async (name: string): Promise<HarnessRecord | null> => {
    const path = await readlink(heldRoot(name)).catch(() => null)
    if (path === null) return null
    const noted = decoded(NotesSchema, await readFile(notesOf(name, path), "utf8").catch(() => null))
    const looked = decoded(LookedSchema, await readFile(lookedOf(name), "utf8").catch(() => null))
    const mine = noted !== null && noted.path === path ? noted : null
    return {
      name,
      path,
      version: mine?.version ?? "",
      fetchedAt: mine?.fetchedAt ?? 0,
      checkedBy: mine?.checkedBy ?? "",
      lookedAt: looked?.at ?? null,
    }
  }

  const note = (record: HarnessRecord): Promise<void> =>
    replaceFile(
      notesOf(record.name, record.path),
      `${JSON.stringify({ path: record.path, version: record.version, fetchedAt: record.fetchedAt, checkedBy: record.checkedBy }, null, 2)}\n`,
    )

  return {
    latest: latestOf(baked, realProbes),
    pull: async ({ latest, root, onProgress, signal }) => {
      if (baked.cache === null) {
        return failed("olai was started without agent-distro's cache (OLAI_AGENT_DISTRO_CACHE), so it can fetch no agent")
      }
      await mkdir(dirname(root), { recursive: true })
      const res = await pullClosure({
        host: "localhost",
        cacheUrl: baked.cache,
        storePath: latest.storePath,
        ...(latest.signed === undefined ? {} : { signedBy: latest.signed.key }),
        rootPath: root,
        onProgress,
        keepalive: DEFAULT_SSH_KEEPALIVE,
        signal,
        budget: makeStepBudget(PROVISION_STEP_SILENCE_BASE_MS, PROVISION_STEP_MAX_EXPIRIES),
      })
      if (res.ok) return { ok: true, value: undefined }
      if (res.kind === "failed") return failed(res.reason)
      const why = `this machine's Nix could not fetch ${latest.storePath} from agent-distro's cache (${baked.cache}): ${res.reason}`
      if (latest.signed === undefined) return failed(why)
      return failed(
        `${why}. This machine is sent the signed copy (${latest.signed.because}) and takes it only if its Nix trusts it: add the user olai runs as to \`nix.settings.trusted-users\`, or agent-distro's cache key (${latest.signed.key}) to \`nix.settings.trusted-public-keys\`.`,
      )
    },
    version: async (program, signal) => {
      try {
        await access(program, constants.X_OK)
      } catch {
        return failed(`${program} is not there, or cannot be run`)
      }
      try {
        // IN THE DIRECTORY BOTH CHECKS RUN IN ({@link checkDirectory}), not
        // wherever olai was started: a launcher reads the profile of the
        // directory it runs in, and one that asks for a secret refuses with no
        // terminal. That would be a fact about the directory, never about the
        // copy this step checks.
        await mkdir(checkIn, { recursive: true })
        const { code, stdout, stderr } = await run(program, ["--version"], signal, VERSION_TIMEOUT_MS, checkIn)
        const line = stdout.split("\n").map((one) => one.trim()).find((one) => one !== "")
        if (code !== 0) {
          return failed(`\`${program} --version\` exited ${code ?? "without starting"}: ${stderr.trim().split("\n").at(-1) ?? ""}`)
        }
        if (line === undefined) return failed(`\`${program} --version\` printed nothing`)
        return { ok: true, value: line }
      } catch (cause) {
        return failed(`\`${program} --version\` did not run: ${said(cause)}`)
      }
    },
    root: rootAt,
    unroot: (root) => rm(root, { force: true }),
    held: {
      load: async () => {
        const names = await readdir(join(roots, "held")).catch(() => [] as string[])
        const loaded: HarnessRecord[] = []
        for (const name of names) {
          const record = await read(name)
          if (record !== null) loaded.push(record)
        }
        return loaded
      },
      read,
      hold: async (record) => {
        await note(record)
        const rooted = await rootAt(heldRoot(record.name), record.path)
        if (!rooted.ok) return rooted
        // THE NOTES OF COPIES NO LONGER HELD, once they are old enough that
        // no other olai can be between writing them and moving the root.
        const dir = join(notes, record.name)
        for (const file of await readdir(dir).catch(() => [] as string[])) {
          if (file === "looked.json" || file === `${basename(record.path)}.json` || !file.endsWith(".json")) continue
          const at = await stat(join(dir, file)).then((one) => one.mtimeMs).catch(() => null)
          if (at !== null && Date.now() - at > NOTES_KEPT_MS) await rm(join(dir, file), { force: true })
        }
        return rooted
      },
      note,
      looked: (name, at) => replaceFile(lookedOf(name), `${JSON.stringify({ at })}\n`),
    },
    roots: {
      candidate: (name) => join(roots, "candidates", String(process.pid), name),
      lease: (path) => join(roots, "leases", String(process.pid), `${basename(path)}-${++leases}`),
    },
    now: () => Math.floor(Date.now() / 1000),
    checkIn,
  }
}
