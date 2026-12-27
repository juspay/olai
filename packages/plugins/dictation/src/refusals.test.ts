import { expect, test } from "bun:test"
import { refusal } from "./refusals.ts"

test("a blocked microphone says so, and where to allow it", () => {
  for (const code of ["not-allowed", "service-not-allowed"]) {
    const said = refusal(code, "en-GB")!
    expect(said).toContain("The microphone is blocked for this site.")
    expect(said).toContain("address bar")
    expect(said).toContain("plain http")
  }
})

test("each refusal is one plain sentence of its own", () => {
  expect(refusal("audio-capture", "en-GB")).toBe("No microphone was found.")
  expect(refusal("network", "en-GB")).toBe("The browser couldn't reach its speech service.")
  expect(refusal("language-not-supported", "fr-FR")).toBe("This browser can't recognise speech in fr-FR.")
})

test("silence and an abort go quietly back to idle", () => {
  expect(refusal("no-speech", "en-GB")).toBeNull()
  expect(refusal("aborted", "en-GB")).toBeNull()
})

test("a code nobody has seen is still said, by name", () => {
  expect(refusal("bad-grammar", "en-GB")).toBe('Dictation stopped: the browser said "bad-grammar".')
})
