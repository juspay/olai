/**
 * THE STAND-IN DOWNLOADER: answers the argv shapes `../ytdlp/argv.ts`
 * composes, from `./fixtures.ts`, and records every call.
 *
 * It refuses an option `argv.ts` does not list the way yt-dlp refuses an
 * unknown one, so a test cannot pass with an option the surface check never
 * asked the pin about. Each call is one line of JSON — argv, environment,
 * working directory, pid — appended to `yt-dlp-calls.ndjson` two levels above
 * `HOME`: the call's directory sits in the plugin's scratch root, which sits
 * in the serve's runtime directory, and the child is told nothing else.
 */

import { spawn } from "node:child_process"
import { appendFileSync, existsSync, readFileSync, renameSync, watch, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"

import { FLAG, OPTIONS } from "../ytdlp/argv.ts"
import { FIXTURES } from "./fixtures.ts"

const argv = process.argv.slice(2)
const home = process.env["HOME"] ?? ""
const runtime = dirname(dirname(home))
const log = (entry: Record<string, unknown>): void =>
  appendFileSync(join(runtime, "yt-dlp-calls.ndjson"), `${JSON.stringify(entry)}\n`)

log({ pid: process.pid, argv, env: process.env, cwd: process.cwd() })

const fail = (stderr: string, code: number): never => {
  process.stderr.write(stderr)
  process.exit(code)
}

const TAKES_VALUE: ReadonlyArray<string> = [FLAG.loadInfo, FLAG.subLangs, FLAG.subFormat, FLAG.output]
const given: Record<string, string | true> = {}
const urls: Array<string> = []
for (let i = 0; i < argv.length; i++) {
  const word = argv[i]!
  if (word === "--") {
    urls.push(...argv.slice(i + 1))
    break
  }
  if (!word.startsWith("-")) fail(`yt-dlp: error: a URL must follow --: ${word}\n`, 2)
  if (!OPTIONS.includes(word)) fail(`Usage: yt-dlp [OPTIONS] URL [URL...]\n\nyt-dlp: error: no such option: ${word}\n`, 2)
  given[word] = TAKES_VALUE.includes(word) ? argv[++i]! : true
}

const loaded = given[FLAG.loadInfo]
const info: unknown = typeof loaded === "string" ? JSON.parse(readFileSync(loaded, "utf8")) : undefined
const id = typeof info === "object" && info !== null && "id" in info
  ? String(info.id)
  : new URL(urls[0] ?? "https://www.youtube.com/").searchParams.get("v") ?? ""
const fixture = FIXTURES[id]
if (fixture === undefined) fail(`ERROR: [youtube] ${id}: Video unavailable\n`, 1)

/** Written aside and renamed, so a reader never sees half of it. */
const record = (file: string, value: unknown): void => {
  writeFileSync(join(runtime, `${file}.${process.pid}`), JSON.stringify(value))
  renameSync(join(runtime, `${file}.${process.pid}`), join(runtime, file))
}
const forever = "setInterval(() => {}, 1 << 30)"

if (fixture!.hangs) {
  // The grandchild holds this child's output pipes, as a program yt-dlp
  // started would, so the call cannot end while it lives.
  const grandchild = spawn(process.execPath, ["-e", forever], { stdio: ["ignore", "inherit", "inherit"] })
  record("hanging.json", { child: process.pid, grandchild: grandchild.pid })
  setInterval(() => {}, 1 << 30)
} else if (fixture!.stubborn) {
  process.on("SIGTERM", () => writeFileSync(join(runtime, `term-${process.pid}`), ""))
  record("stubborn.json", { child: process.pid })
  setInterval(() => {}, 1 << 30)
} else if (fixture!.escapes) {
  // A new session: outside the child's process group, so no signal to the
  // group reaches it, and it keeps the child's output pipes open.
  const grandchild = spawn(process.execPath, ["-e", forever], { stdio: ["ignore", "inherit", "inherit"], detached: true })
  grandchild.unref()
  record("escaped.json", { child: process.pid, grandchild: grandchild.pid })
  setInterval(() => {}, 1 << 30)
} else if (fixture!.waits) {
  const release = join(runtime, `release-${process.pid}`)
  const go = (): void => {
    answer()
    process.exit(0)
  }
  const watcher = watch(runtime, () => { if (existsSync(release)) go() })
  // A watcher alone does not keep bun running.
  setInterval(() => {}, 1 << 30)
  // A new file rather than a line in the log: a directory watcher sees a
  // file appear, and not every watcher reports an append.
  writeFileSync(join(runtime, `waiting-${process.pid}`), "")
  if (existsSync(release)) {
    watcher.close()
    go()
  }
} else {
  answer()
}

function answer(): void {
  const found = fixture!
  if (found.fails) fail(found.fails.stderr, found.fails.code)
  if (found.prints !== undefined) {
    process.stdout.write(found.prints)
    return
  }
  if (typeof loaded !== "string") {
    process.stdout.write(JSON.stringify(found.info))
    return
  }
  const lang = String(given[FLAG.subLangs])
  const kind = given[FLAG.writeAutoSubs] === true ? "automatic_captions" : "subtitles"
  const offered = (found.info?.[kind] ?? {}) as Record<string, unknown>
  const vtt = found.vtt?.[lang]
  if (!Object.hasOwn(offered, lang) || vtt === undefined) {
    process.stdout.write("[info] There are no subtitles for the requested languages\n")
    return
  }
  const output = String(given[FLAG.output]).replace(/\.%\(ext\)s$/, "").replaceAll("%%", "%")
  writeFileSync(`${output}.${lang}.vtt`, vtt)
}
