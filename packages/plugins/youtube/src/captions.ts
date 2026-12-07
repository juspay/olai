/**
 * WHICH CAPTION TRACK A CALL READS, and how much of it.
 *
 * yt-dlp's metadata keeps written captions under `subtitles` and machine ones
 * under `automatic_captions`, each keyed by language code. Automatic captions
 * include YouTube's machine translations into every language it offers; the
 * one in the video's own spoken language is keyed `<lang>-orig`.
 *
 * The order, with no language asked for: the video's own language, written
 * before automatic; then any written track; then the original automatic track.
 * A language asked for wins outright, written before automatic.
 */

/** A language code as YouTube keys them (`en`, `pt-BR`, `zh-Hans`,
 *  `en-orig`). It holds no regular-expression metacharacter, which matters:
 *  yt-dlp matches `--sub-langs` as a pattern. */
export const LANG = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{1,8})*$/

/** The most caption text one answer carries, in UTF-8 bytes: mail's body limit. */
export const CAPTION_LIMIT_BYTES = 256 * 1024

export interface Metadata {
  readonly id?: unknown
  readonly title?: unknown
  readonly channel?: unknown
  readonly uploader?: unknown
  readonly upload_date?: unknown
  readonly duration?: unknown
  readonly description?: unknown
  readonly language?: unknown
  readonly subtitles?: unknown
  readonly automatic_captions?: unknown
}

export interface Track {
  readonly lang: string
  readonly machine: boolean
}

const codes = (tracks: unknown): ReadonlyArray<string> =>
  typeof tracks === "object" && tracks !== null ? Object.keys(tracks).filter((code) => LANG.test(code)) : []

export interface Languages {
  /** Written captions, by code. */
  readonly written: ReadonlyArray<string>
  /** Whether YouTube offers machine captions for this video at all. */
  readonly automatic: boolean
}

export const languagesOf = (info: Metadata): Languages => ({
  written: codes(info.subtitles),
  automatic: codes(info.automatic_captions).length > 0,
})

/** What a refusal names when the asked-for language is missing: the written
 *  codes, and the original machine track with a count of its translations. */
const offered = (written: ReadonlyArray<string>, automatic: ReadonlyArray<string>): string => {
  const originals = automatic.filter((code) => code.endsWith("-orig"))
  const parts = [
    ...written.length > 0 ? [`written captions in ${written.join(", ")}`] : [],
    ...automatic.length > 0
      ? [`automatic captions${originals.length > 0 ? ` in ${originals.join(", ")}` : ""}${automatic.length > originals.length ? ` and ${automatic.length - originals.length} machine translations` : ""}`]
      : [],
  ]
  return parts.join(" and ")
}

/** The track to read, or the sentence saying why there is none. */
export const choose = (info: Metadata, lang: string | undefined): Track | string => {
  const written = codes(info.subtitles)
  const automatic = codes(info.automatic_captions)
  if (written.length === 0 && automatic.length === 0) return "This video has no captions."
  if (lang !== undefined) {
    if (written.includes(lang)) return { lang, machine: false }
    if (automatic.includes(lang)) return { lang, machine: true }
    return `This video has no captions in ${lang}; it has ${offered(written, automatic)}.`
  }
  const own = typeof info.language === "string" && LANG.test(info.language) ? info.language : undefined
  if (own !== undefined) {
    const mine = written.find((code) => code === own) ?? written.find((code) => code.startsWith(`${own}-`))
    if (mine !== undefined) return { lang: mine, machine: false }
    const machine = automatic.find((code) => code === `${own}-orig`) ?? automatic.find((code) => code === own)
    if (machine !== undefined) return { lang: machine, machine: true }
  }
  if (written.length > 0) return { lang: written[0]!, machine: false }
  return { lang: automatic.find((code) => code.endsWith("-orig")) ?? automatic[0]!, machine: true }
}

export interface Cut {
  readonly text: string
  readonly truncated: boolean
}

/** At most {@link CAPTION_LIMIT_BYTES}, ending on a whole line where one fits
 *  and on a whole character always. */
export const cut = (text: string): Cut => {
  const bytes = new TextEncoder().encode(text)
  if (bytes.length <= CAPTION_LIMIT_BYTES) return { text, truncated: false }
  // `fatal: false` turns a character split at the limit into one U+FFFD,
  // which is then dropped: the text ends on the last whole character.
  const head = new TextDecoder("utf-8", { fatal: false }).decode(bytes.subarray(0, CAPTION_LIMIT_BYTES)).replace(/\uFFFD$/, "")
  const line = head.lastIndexOf("\n")
  return { text: line > 0 ? head.slice(0, line) : head, truncated: true }
}
