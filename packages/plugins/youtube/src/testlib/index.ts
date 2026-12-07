/**
 * WHAT THE STAND-IN DOWNLOADER RECORDED. The stand-in itself is the
 * executable `../../e2e/fake/yt-dlp`, which runs `./yt-dlp.ts`; the unit tests
 * and the e2e scenarios both hand the plugin that one file.
 */

import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

/** The stand-in, by absolute path, as `OLAI_YT_DLP` names it. */
export const STAND_IN = join(import.meta.dirname, "..", "..", "e2e", "fake", "yt-dlp")

/** One call the stand-in recorded in a runtime directory. */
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
