/**
 * EVERY YT-DLP OPTION THIS PLUGIN PASSES, spelled once.
 *
 * Three readers spend this table and none of them spells an option itself:
 * `./run.ts` composes each child's argv from it, `./surface.check.ts` asks the
 * pinned binary to parse every one of them, and the unit tests read the
 * recorded argv against it. A spelling the pin stopped knowing therefore fails
 * the Nix check rather than a conversation.
 *
 * ## What every run carries
 *
 * `--ignore-config`, so no config file on this machine (which can name a
 * cookie source) decides anything; `--no-cache-dir`, so nothing is cached
 * outside the call's own scratch; `--no-playlist` and `--skip-download`, so a
 * call reads one video's metadata and captions and never its media;
 * `--no-progress`, so stderr carries messages rather than progress bars; and
 * the JavaScript runtime the pinned build was given (`../../default.nix`).
 *
 * ## What no run ever carries
 *
 * Any cookie, browser-cookie, netrc, username or password option:
 * {@link CREDENTIAL} is the pattern the tests hold every recorded argv against.
 * olai never signs in to YouTube for this.
 */

export const FLAG = {
  ignoreConfig: "--ignore-config",
  noCacheDir: "--no-cache-dir",
  noPlaylist: "--no-playlist",
  skipDownload: "--skip-download",
  noProgress: "--no-progress",
  jsRuntimes: "--js-runtimes",
  dumpJson: "--dump-single-json",
  loadInfo: "--load-info-json",
  writeSubs: "--write-subs",
  writeAutoSubs: "--write-auto-subs",
  subLangs: "--sub-langs",
  subFormat: "--sub-format",
  output: "--output",
} as const

/** Every option this plugin passes, which is what the surface check walks. */
export const OPTIONS: ReadonlyArray<string> = Object.values(FLAG)

/** The runtime yt-dlp solves YouTube's JavaScript challenges with. The pinned
 *  build hard-wires olai's own bun as that runtime; yt-dlp enables only deno
 *  unless told otherwise, so every run names it. */
export const JS_RUNTIME = "bun"

/** The caption format asked for. YouTube offers WebVTT for written and
 *  automatic captions alike, and `../vtt.ts` reads exactly that. */
export const SUB_FORMAT = "vtt"

/** The options that lead every run. */
export const ALWAYS: ReadonlyArray<string> = [
  FLAG.ignoreConfig,
  FLAG.noCacheDir,
  FLAG.noPlaylist,
  FLAG.skipDownload,
  FLAG.noProgress,
  FLAG.jsRuntimes,
  JS_RUNTIME,
]

/** Option families that must never reach the child. */
export const CREDENTIAL = /^--(?:no-)?(?:cookies|cookies-from-browser|netrc|netrc-location|netrc-cmd|username|password|twofactor|video-password|ap-mso|ap-username|ap-password|client-certificate|client-certificate-key|client-certificate-password)$/

/** One video's metadata as one JSON document on stdout. The URL is the
 *  canonical one `../target.ts` rebuilt from the id, behind `--`. */
export const readArgv = (url: string): ReadonlyArray<string> => [...ALWAYS, FLAG.dumpJson, "--", url]

/**
 * One caption track written as WebVTT, from the metadata a read already
 * fetched, so the second child asks YouTube for the track and nothing else.
 *
 * `lang` is matched by yt-dlp as a regular expression anchored at both ends;
 * `../captions.ts` admits only language codes, which hold no metacharacter.
 * `output` is a path inside the call's scratch, with `%` doubled because it is
 * an output template.
 */
export const captionsArgv = (input: {
  readonly info: string
  readonly lang: string
  readonly machine: boolean
  readonly output: string
}): ReadonlyArray<string> => [
  ...ALWAYS,
  FLAG.loadInfo,
  input.info,
  input.machine ? FLAG.writeAutoSubs : FLAG.writeSubs,
  FLAG.subLangs,
  input.lang,
  FLAG.subFormat,
  SUB_FORMAT,
  FLAG.output,
  input.output,
]
