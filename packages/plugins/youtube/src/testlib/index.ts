/**
 * THE STAND-IN, MADE RUNNABLE.
 *
 * The plugin gives its child no `PATH`, so `#!/usr/bin/env bun` cannot start
 * it. {@link writeStandIn} writes a launcher whose first line names the
 * running bun by absolute path and whose body imports `./yt-dlp.ts`.
 */

import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { join } from "node:path"

export const writeStandIn = (dir: string): string => {
  const path = join(dir, "yt-dlp")
  const body = `#!${process.execPath}\nimport ${JSON.stringify(join(import.meta.dirname, "yt-dlp.ts"))}\n`
  if (existsSync(path) && readFileSync(path, "utf8") === body) return path
  mkdirSync(dir, { recursive: true })
  // Written aside and renamed, so two processes writing it at once never
  // leave a half-written launcher for a third to run.
  const aside = `${path}.${process.pid}`
  writeFileSync(aside, body)
  chmodSync(aside, 0o755)
  renameSync(aside, path)
  return path
}

/** The calls the stand-in recorded in a runtime directory. */
export interface Recorded {
  readonly pid: number
  readonly argv?: ReadonlyArray<string>
  readonly env?: Readonly<Record<string, string>>
  readonly cwd?: string
}

export const recorded = (runtime: string): ReadonlyArray<Recorded> => {
  const file = join(runtime, "yt-dlp-calls.ndjson")
  return existsSync(file)
    ? readFileSync(file, "utf8").split("\n").filter((line) => line !== "").map((line) => JSON.parse(line) as Recorded)
    : []
}
