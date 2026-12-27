/**
 * WHERE THE AUDIO GOES, decided from what the browser says it can do and what
 * this browser's person allowed.
 *
 * On this computer whenever the browser can: `available()` asked with
 * `processLocally: true` says whether its on-device recogniser is ready, needs a
 * speech pack downloaded once, is downloading one, or cannot do this language.
 * A browser with no `available()` at all (Safari) has no on-device way to ask
 * for. Where there is no on-device way, speech goes to the browser maker's
 * servers only once the person has allowed it, which is the one preference this
 * plugin keeps.
 */

/** The browser's answer to `available({ langs, processLocally: true })`, or
 *  `absent` for a recogniser with no `available()` to ask. */
export type Availability = "available" | "downloadable" | "downloading" | "unavailable" | "absent"

/** What a click on the button does next. */
export type Plan =
  | { readonly kind: "start"; readonly local: boolean }
  | { readonly kind: "ask"; readonly ask: Ask }

/** The sentence and door shown beside the button instead of listening:
 *  download the speech pack, wait for it, or allow the maker's servers. */
export type Ask = "download" | "downloading" | "allow"

/** The speech pack on this computer, as the browser's answer says it, or
 *  `undefined` where this computer cannot recognise the language at all —
 *  the one reading `plan` and `whereOf` both make of an answer. */
export type Pack = "ready" | "download" | "downloading"
const PACKS: Record<Availability, Pack | undefined> = {
  available: "ready",
  downloadable: "download",
  downloading: "downloading",
  unavailable: undefined,
  absent: undefined,
}

export const plan = (availability: Availability, servers: boolean): Plan => {
  const pack = PACKS[availability]
  if (pack === "ready") return { kind: "start", local: true }
  if (pack !== undefined) return { kind: "ask", ask: pack }
  return servers ? { kind: "start", local: false } : { kind: "ask", ask: "allow" }
}

/** Where speech is recognised in this browser, as the Preferences line says it. */
export type Where =
  | { readonly kind: "nowhere"; readonly why: "no-recogniser" | "finger" }
  | { readonly kind: "asking" }
  | { readonly kind: "device"; readonly pack: Pack }
  | { readonly kind: "servers"; readonly allowed: boolean }

export const whereOf = (facts: {
  readonly recogniser: boolean
  readonly finger: boolean
  readonly availability: Availability | undefined
  readonly servers: boolean
}): Where => {
  if (!facts.recogniser) return { kind: "nowhere", why: "no-recogniser" }
  if (facts.finger) return { kind: "nowhere", why: "finger" }
  if (facts.availability === undefined) return { kind: "asking" }
  const pack = PACKS[facts.availability]
  return pack === undefined ? { kind: "servers", allowed: facts.servers } : { kind: "device", pack }
}

/** The browser makers, as the sentences name them. */
export const MAKERS = "Google for Chrome, Apple for Safari, Microsoft for Edge"

export const whereSaid = (where: Where): string => {
  switch (where.kind) {
    case "nowhere":
      return where.why === "no-recogniser"
        ? "Nowhere: this browser has no speech recognition, so there is no microphone button."
        : "Nowhere: on a touch screen, use your keyboard's own microphone key instead."
    case "asking":
      return "Asking this browser where it recognises speech…"
    case "device":
      return PACK_SAID[where.pack]
    case "servers":
      return where.allowed
        ? `On the browser maker's servers (${MAKERS}).`
        : `Only on the browser maker's servers (${MAKERS}), which is off until you allow it below.`
  }
}

const PACK_SAID: Record<Pack, string> = {
  ready: "On this computer. Your voice does not leave it.",
  download: "On this computer, once the browser has downloaded its speech pack.",
  downloading: "On this computer, once the browser finishes downloading its speech pack.",
}

/** The sentence beside the button for each {@link Ask}. */
export const askSaid = (ask: Ask): string => {
  switch (ask) {
    case "download":
      return "This browser has to download a speech pack once to recognise speech on this computer."
    case "downloading":
      return "This browser is still downloading its speech pack. Click the microphone again once it has finished."
    case "allow":
      return `This browser recognises speech on its maker's servers (${MAKERS}), so your voice would leave this computer.`
  }
}
