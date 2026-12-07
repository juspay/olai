import { expect, test } from "bun:test"

import { CAPTION_LIMIT_BYTES, choose, cut, languagesOf } from "./captions.ts"
import { ROLLING_TEXT, ROLLING_VTT, ZOO_TEXT, ZOO_VTT } from "./testlib/fixtures.ts"
import { vttToText } from "./vtt.ts"

const tracks = (...codes: ReadonlyArray<string>) => Object.fromEntries(codes.map((code) => [code, [{ ext: "vtt" }]]))

test("a WebVTT file with headers, notes, styles, ids, timings, tags and entities becomes its lines", () => {
  expect(vttToText(ZOO_VTT)).toBe(ZOO_TEXT)
  expect(vttToText(ZOO_VTT.replaceAll("\n", "\r\n"))).toBe(ZOO_TEXT)
})

test("rolling automatic captions lose their repeats", () => {
  expect(vttToText(ROLLING_VTT)).toBe(ROLLING_TEXT)
})

test("written captions come before automatic ones in the video's own language", () => {
  const info = { language: "en", subtitles: tracks("de", "en-GB"), automatic_captions: tracks("en-orig", "en", "de") }
  expect(choose(info, undefined)).toEqual({ lang: "en-GB", machine: false })
  expect(choose({ ...info, subtitles: tracks("de") }, undefined)).toEqual({ lang: "en-orig", machine: true })
  expect(choose({ ...info, language: null }, undefined)).toEqual({ lang: "de", machine: false })
  expect(choose({ language: null, automatic_captions: tracks("fr", "es-orig") }, undefined)).toEqual({ lang: "es-orig", machine: true })
})

test("a language asked for wins, written before automatic, and a missing one names what there is", () => {
  const info = { language: "en", subtitles: tracks("en", "de", "live_chat"), automatic_captions: tracks("en-orig", "fr", "de") }
  expect(choose(info, "de")).toEqual({ lang: "de", machine: false })
  expect(choose(info, "fr")).toEqual({ lang: "fr", machine: true })
  expect(choose(info, "ja")).toBe("This video has no captions in ja; it has written captions in en, de and automatic captions in en-orig and 2 machine translations.")
  expect(choose({ subtitles: tracks("en") }, "ja")).toBe("This video has no captions in ja; it has written captions in en.")
  expect(choose({}, "en")).toBe("This video has no captions.")
  expect(choose({ subtitles: tracks("live_chat") }, undefined)).toBe("This video has no captions.")
})

test("the languages a read lists are the written codes and whether machine ones exist", () => {
  expect(languagesOf({ subtitles: tracks("en", "live_chat"), automatic_captions: {} })).toEqual({ written: ["en"], automatic: false })
  expect(languagesOf({ automatic_captions: tracks("en-orig") })).toEqual({ written: [], automatic: true })
})

test("text past the limit is cut on a whole line, and says so", () => {
  const line = "é".repeat(99)
  const text = Array.from({ length: 2000 }, () => line).join("\n")
  const answer = cut(text)
  expect(answer.truncated).toBe(true)
  expect(new TextEncoder().encode(answer.text).length).toBeLessThanOrEqual(CAPTION_LIMIT_BYTES)
  expect(answer.text.split("\n").every((one) => one === line)).toBe(true)
  expect(cut("short")).toEqual({ text: "short", truncated: false })
  const oneLine = cut("€".repeat(CAPTION_LIMIT_BYTES))
  expect(oneLine.truncated).toBe(true)
  expect(oneLine.text).toBe("€".repeat(Math.floor(CAPTION_LIMIT_BYTES / 3)))
})

test("a character reference that names no Unicode character stays as written, and the rest of the cue reads", () => {
  const vtt = "WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nsnow &#9731; &#x2603; past &#x110000; &#1114112; lone &#xD800; huge &#99999999999999999999;\n"
  expect(vttToText(vtt)).toBe("snow ☃ ☃ past &#x110000; &#1114112; lone &#xD800; huge &#99999999999999999999;")
})

test("tags are dropped up to their closing bracket, and a bracket with no close is kept as written", () => {
  const cue = (line: string) => vttToText(`WEBVTT\n\n00:00:00.000 --> 00:00:01.000\n${line}\n`)
  expect(cue("x<<a>y")).toBe("xy")
  expect(cue("a < b > c")).toBe("a c")
  expect(cue("a > b <c")).toBe("a > b <c")
  expect(cue("<script>alert(1)</script> done")).toBe("alert(1) done")
  expect(cue("1 &lt; 2")).toBe("1 < 2")
})
