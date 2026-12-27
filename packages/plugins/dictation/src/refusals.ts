/**
 * WHAT THE BROWSER'S REFUSAL MEANS, in one plain sentence beside the button.
 *
 * The recogniser ends every refusal with an `error` event carrying a code.
 * `no-speech` (the browser heard nothing for a while) and `aborted` (olai or
 * the browser stopped it) are not refusals a person has to act on, so they go
 * quietly back to idle: `null`.
 */

export const refusal = (code: string, language: string): string | null => {
  switch (code) {
    case "no-speech":
    case "aborted":
      return null
    case "not-allowed":
    case "service-not-allowed":
      return "The microphone is blocked for this site. Allow it from the icon at the left of the address bar. A page opened over plain http never gets it."
    case "audio-capture":
      return "No microphone was found."
    case "network":
      return "The browser couldn't reach its speech service."
    case "language-not-supported":
      return `This browser can't recognise speech in ${language}.`
    case "install-failed":
      return "The browser couldn't download its speech pack."
    default:
      return `Dictation stopped: the browser said "${code}".`
  }
}
