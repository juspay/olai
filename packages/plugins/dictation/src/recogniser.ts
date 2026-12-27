/**
 * THE ONE SEAM over the browser's speech recognition: the constructor read off
 * `window` when the service activates, as the narrow shape this plugin uses.
 *
 * Chrome and Edge 139+ and Firefox 160+ name it `SpeechRecognition`; Safari and
 * older Chrome name it `webkitSpeechRecognition`. `available()` and `install()`
 * are static members only browsers with an on-device recogniser have, and
 * `processLocally` is the instance's switch for it. Nothing here asks for the
 * microphone: the recogniser does that itself when it starts.
 *
 * A browser test replaces the global before the page loads, so the app under
 * test reads its stand-in through this same line.
 */

/** One `SpeechRecognitionResult`, as far as this plugin reads it. */
export interface Result {
  readonly isFinal: boolean
  readonly length: number
  readonly [index: number]: { readonly transcript: string }
}

/** A `result` event's two fields this plugin reads. */
export interface Heard {
  readonly resultIndex: number
  readonly results: { readonly length: number; readonly [index: number]: Result }
}

/** An instance, as far as this plugin drives it. */
export interface Recogniser {
  lang: string
  continuous: boolean
  interimResults: boolean
  processLocally?: boolean
  onresult: ((event: Heard) => void) | null
  onerror: ((event: { readonly error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}

/** What `available()` and `install()` take. */
export interface Asked {
  readonly langs: ReadonlyArray<string>
  readonly processLocally: boolean
}

export interface Seam {
  readonly create: () => Recogniser
  /** Absent where the browser has no on-device recogniser to ask about. */
  readonly available?: (asked: Asked) => Promise<string>
  readonly install?: (asked: Asked) => Promise<boolean>
}

interface Constructor {
  new (): Recogniser
  available?: (asked: Asked) => Promise<string>
  install?: (asked: Asked) => Promise<boolean>
}

export const readSeam = (): Seam | undefined => {
  const scope = window as unknown as { SpeechRecognition?: Constructor; webkitSpeechRecognition?: Constructor }
  const Made = scope.SpeechRecognition ?? scope.webkitSpeechRecognition
  if (Made === undefined) return undefined
  const available = Made.available
  const install = Made.install
  return {
    create: () => new Made(),
    available: typeof available === "function" ? (asked) => available.call(Made, asked) : undefined,
    install: typeof install === "function" ? (asked) => install.call(Made, asked) : undefined,
  }
}

/** A result event as the session reads it: the phrases it settled, in order,
 *  and the words still being heard after them. */
export const heardOf = (event: Heard): { readonly settled: ReadonlyArray<string>; readonly unsettled: string } => {
  const settled: string[] = []
  let unsettled = ""
  for (let index = event.resultIndex; index < event.results.length; index++) {
    const result = event.results[index]!
    const transcript = result.length > 0 ? result[0]!.transcript : ""
    if (result.isFinal) settled.push(transcript)
    else unsettled += transcript
  }
  return { settled, unsettled: unsettled.trim() }
}
