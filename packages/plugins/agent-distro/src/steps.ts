/**
 * THE REAL STEPS — the network, Nix and the disk, behind `./harnesses.ts`'s
 * {@link Steps}.
 *
 * Which copy: one HTTPS read of agent-distro's index per look, the `latest/`
 * entry under the harness's own name, through `@kolu/surface-remote`'s
 * `readPublishedClosure`. Which form: `closureRoute`, from this machine's Nix
 * (content-addressed for a Linux Nix that verifies the publisher's form, which
 * needs no trust; signed otherwise). Getting it here: `pullClosure`, which has
 * this machine's Nix copy the path from agent-distro's cache and root it. These
 * are the three kolu's own agent delivery is built on.
 *
 * WHERE THINGS ARE KEPT. Everything is per machine rather than per served
 * directory, because every olai on a machine runs the same agents:
 *
 *     <state>/records/<name>.json             what is held, one file per harness
 *     <state>/roots/held/<name>                the held copy's GC root
 *     <state>/roots/candidates/<pid>/<name>    a copy downloaded, not yet held
 *     <state>/roots/leases/<pid>/<basename>    a copy a session still runs
 *
 * `<state>` is `$XDG_STATE_HOME/olai/agent-distro`, or `~/.local/state/…`.
 * Candidates and leases are per process, so one olai finishing with a copy
 * never takes it from another; {@link sweep} removes those of processes that
 * are gone.
 */

import { constants } from "node:fs"
import { access, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises"
import { basename, dirname, join } from "node:path"

import { Schema } from "effect"

import {
  closureRoute,
  DEFAULT_SSH_KEEPALIVE,
  fetchClosureIndex,
  makeStepBudget,
  PROVISION_STEP_MAX_EXPIRIES,
  PROVISION_STEP_SILENCE_BASE_MS,
  pullClosure,
  readPublishedClosure,
  resolveHostNix,
  signedBecause,
} from "@kolu/surface-remote"

import type { Answer, HarnessRecord, Steps } from "./harnesses.ts"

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

/** Run a command to completion: its exit code, stdout and stderr. */
const run = async (argv: ReadonlyArray<string>, signal: AbortSignal, timeoutMs: number) => {
  const child = Bun.spawn([...argv], {
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]),
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  return { code, stdout, stderr }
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

/** Remove the per-process roots of processes that are gone, and this
 *  process's own (a directory under this pid now is a dead process's). */
export const sweep = async (state: string): Promise<void> => {
  for (const kind of ["candidates", "leases"]) {
    const dir = join(state, "roots", kind)
    const pids = await readdir(dir).catch(() => [] as string[])
    for (const pid of pids) {
      const n = Number(pid)
      if (Number.isInteger(n) && n !== process.pid && alive(n)) continue
      await rm(join(dir, pid), { recursive: true, force: true })
    }
  }
}

/** A record as written by {@link realSteps}'s `save`. */
const RecordSchema = Schema.Struct({
  name: Schema.String,
  path: Schema.String,
  version: Schema.String,
  fetchedAt: Schema.Number,
  checkedBy: Schema.String,
  lookedAt: Schema.NullOr(Schema.Number),
})

/** A record as read back from disk, or `null` for anything else. */
const recordOf = (text: string): HarnessRecord | null => {
  try {
    return Schema.decodeUnknownSync(RecordSchema)(JSON.parse(text))
  } catch {
    return null
  }
}

export const realSteps = (state: string, baked: Baked): Steps => {
  const records = join(state, "records")
  const roots = join(state, "roots")
  return {
    latest: async (name, signal) => {
      if (baked.index === null) {
        return failed(
          "olai was started without agent-distro's index (OLAI_AGENT_DISTRO_INDEX), so it can fetch no agent",
        )
      }
      try {
        const host = await resolveHostNix("localhost", { signal, onProgress: () => {} })
        const read = await readPublishedClosure(fetchClosureIndex, { rawBase: baked.index }, "latest", host.system, name)
        if (read.kind === "not-published") {
          return failed(`agent-distro has not published ${name} for ${host.system} (${read.url} answered 404)`)
        }
        const route = closureRoute(host, read.entry)
        if (route.kind === "content-addressed") return { ok: true, value: { storePath: route.storePath } }
        if (baked.key === null) {
          return failed(
            `this machine takes the signed copy of ${name}, and olai was started without the key it is signed with (OLAI_AGENT_DISTRO_KEY)`,
          )
        }
        return {
          ok: true,
          value: {
            storePath: route.storePath,
            signed: { key: baked.key, because: signedBecause(route.because, host) },
          },
        }
      } catch (cause) {
        return failed(said(cause))
      }
    },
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
        const { code, stdout, stderr } = await run([program, "--version"], signal, VERSION_TIMEOUT_MS)
        const line = stdout.split("\n").map((one) => one.trim()).find((one) => one !== "")
        if (code !== 0) return failed(`\`${program} --version\` exited ${code}: ${stderr.trim().split("\n").at(-1) ?? ""}`)
        if (line === undefined) return failed(`\`${program} --version\` printed nothing`)
        return { ok: true, value: line }
      } catch (cause) {
        return failed(`\`${program} --version\` did not run: ${said(cause)}`)
      }
    },
    root: async (root, path) => {
      try {
        await mkdir(dirname(root), { recursive: true })
        const { code, stderr } = await run(
          ["nix-store", "--realise", path, "--add-root", root, "--indirect"],
          AbortSignal.timeout(PROVISION_STEP_SILENCE_BASE_MS),
          PROVISION_STEP_SILENCE_BASE_MS,
        )
        return code === 0
          ? { ok: true, value: undefined } satisfies Answer<void>
          : failed(`\`nix-store --add-root ${root}\` exited ${code}: ${stderr.trim()}`)
      } catch (cause) {
        return failed(`\`nix-store --add-root ${root}\` did not run: ${said(cause)}`)
      }
    },
    unroot: (root) => rm(root, { force: true }),
    records: {
      load: async () => {
        const names = await readdir(records).catch(() => [] as string[])
        const loaded: HarnessRecord[] = []
        for (const file of names.filter((one) => one.endsWith(".json"))) {
          const text = await readFile(join(records, file), "utf8").catch(() => null)
          const record = text === null ? null : recordOf(text)
          if (record !== null && `${record.name}.json` === file) loaded.push(record)
        }
        return loaded
      },
      save: async (record) => {
        await mkdir(records, { recursive: true })
        const file = join(records, `${record.name}.json`)
        const next = `${file}.${process.pid}.tmp`
        await writeFile(next, `${JSON.stringify(record, null, 2)}\n`)
        await rename(next, file)
      },
    },
    roots: {
      held: (name) => join(roots, "held", name),
      candidate: (name) => join(roots, "candidates", String(process.pid), name),
      lease: (path) => join(roots, "leases", String(process.pid), basename(path)),
    },
    now: () => Math.floor(Date.now() / 1000),
  }
}
