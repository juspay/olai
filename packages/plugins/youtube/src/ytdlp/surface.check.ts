/**
 * DOES THE PINNED `yt-dlp` STILL TAKE EVERY OPTION THIS PLUGIN PASSES — asked
 * of the binary the build bakes as `OLAI_YT_DLP`, offline, in the Nix sandbox.
 *
 * The unit tests and the e2e scenarios run a stand-in that answers this
 * repository's belief about yt-dlp. This script is the one place that belief
 * meets the pin, so a nixpkgs bump that renames or drops an option fails the
 * `plugin-youtube-surface` check rather than a conversation. It asks:
 *
 *   - that the binary answers `--version` with a release date;
 *   - that `--help` lists every option in `./argv.ts`'s `OPTIONS`, and that
 *     none of them is a credential option;
 *   - that the read argv parses and leaves no JavaScript runtime enabled:
 *     with `-v` and no URL, yt-dlp prints its debug header (which lists the
 *     runtimes it found) and then refuses for want of a URL, which only
 *     happens after every option parsed;
 *   - that the build carries no runtime of its own: with only `HOME` set and
 *     yt-dlp's default runtime list, the header still lists none, so no
 *     JavaScript YouTube sends can run even without `--no-js-runtimes`;
 *   - that both caption argvs run end to end against a local metadata file
 *     with no captions in it, which needs no network: yt-dlp says there are
 *     no subtitles for that language and exits 0.
 *
 * Every child runs with the environment the plugin gives it: `HOME` pointed at
 * a scratch directory and `PATH` (the sandbox has no proxy or certificate
 * variables to pass through). Silence is success; a failure prints what was
 * asked and what came back.
 */

import { spawnSync, type SpawnSyncReturns } from "node:child_process"
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { captionsArgv, CREDENTIAL, OPTIONS, readArgv } from "./argv.ts"

const binary = process.argv[2]
if (binary === undefined || binary === "") {
  console.error("usage: surface.check.ts <the pinned yt-dlp executable>")
  process.exit(2)
}

const home = mkdtempSync(join(tmpdir(), "olai-youtube-surface-"))
const ask = (args: ReadonlyArray<string>, path: string | undefined = process.env["PATH"]): SpawnSyncReturns<string> =>
  spawnSync(binary, [...args], { encoding: "utf8", cwd: home, env: path === undefined ? { HOME: home } : { HOME: home, PATH: path } })

const fail = (lines: ReadonlyArray<string>): never => {
  for (const line of lines) console.error(line)
  rmSync(home, { recursive: true, force: true })
  process.exit(1)
}

const said = (answer: SpawnSyncReturns<string>): string =>
  `exit ${answer.status ?? "none"}${answer.error ? ` (${answer.error.message})` : ""}\n--- stdout\n${answer.stdout}\n--- stderr\n${answer.stderr}`

const version = ask(["--version"])
if (version.status !== 0 || !/^\d{4}\.\d{2}\.\d{2}/.test(version.stdout.trim())) {
  fail(["check-youtube-surface: the pinned yt-dlp did not answer `--version` with a release", said(version)])
}

for (const option of OPTIONS) {
  if (CREDENTIAL.test(option)) fail([`check-youtube-surface: ${option} is a credential option, which this plugin never passes`])
}

const help = ask(["--help"])
if (help.status !== 0) fail(["check-youtube-surface: the pinned yt-dlp did not answer `--help`", said(help)])
const listed = new Set(help.stdout.match(/--[a-z0-9-]+/g) ?? [])
const missing = OPTIONS.filter((option) => !listed.has(option))
if (missing.length > 0) {
  fail([
    `check-youtube-surface: the pinned yt-dlp does not list ${missing.join(", ")}`,
    "Either the pin moved past the options in packages/plugins/youtube/src/ytdlp/argv.ts,",
    "which is the one table the runner, the stand-in and this check read, or the build is not yt-dlp.",
  ])
}

// The read argv without its `-- <url>` tail, plus `-v`.
const read = readArgv("https://www.youtube.com/watch?v=jNQXAC9IVRw")
const parsed = ask([...read.slice(0, read.indexOf("--")), "-v"])
if (/no such option/.test(parsed.stderr) || !/You must provide at least one URL/.test(parsed.stderr)) {
  fail(["check-youtube-surface: the read argv did not parse", said(parsed)])
}
const runtimesIn = (stderr: string): string => /\[debug\] JS runtimes: (.*)/.exec(stderr)?.[1]?.trim() ?? "(no header)"
// `--no-js-runtimes` shows as `none (disabled)`: yt-dlp was told to run none.
if (runtimesIn(parsed.stderr) !== "none (disabled)") {
  fail([`check-youtube-surface: the read argv leaves a JavaScript runtime enabled: ${runtimesIn(parsed.stderr)}`, said(parsed)])
}
// With its default list and no `PATH` to search, a build that hard-wires a
// runtime still finds it; this one must find none.
const bare = ask(["--ignore-config", "-v"], undefined)
if (runtimesIn(bare.stderr) !== "none") {
  fail([
    `check-youtube-surface: the pinned yt-dlp carries a JavaScript runtime of its own: ${runtimesIn(bare.stderr)}`,
    "default.nix builds it with javascriptSupport = false; YouTube's script must never run here.",
  ])
}

const info = join(home, "info.json")
writeFileSync(info, JSON.stringify({
  id: "jNQXAC9IVRw",
  title: "surface check",
  extractor: "youtube",
  extractor_key: "Youtube",
  webpage_url: "https://www.youtube.com/watch?v=jNQXAC9IVRw",
  formats: [{ format_id: "18", url: "https://www.youtube.com/surface-check", ext: "mp4", protocol: "https" }],
  subtitles: {},
  automatic_captions: {},
}))
for (const machine of [false, true]) {
  const wrote = ask(captionsArgv({ info, lang: "en", machine, output: join(home, "captions.%(ext)s") }))
  if (wrote.status !== 0 || !/no subtitles for the requested languages/.test(wrote.stdout + wrote.stderr)) {
    fail([`check-youtube-surface: the ${machine ? "automatic" : "written"} caption argv did not run against a local metadata file`, said(wrote)])
  }
}
const left = readdirSync(home).filter((entry) => entry !== "info.json")
if (left.length > 0) fail([`check-youtube-surface: a caption run with no captions wrote ${left.join(", ")}`])

rmSync(home, { recursive: true, force: true })
