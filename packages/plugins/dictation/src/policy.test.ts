import { expect, test } from "bun:test"
import { askSaid, plan, whereOf, whereSaid } from "./policy.ts"

test("an on-device recogniser that is ready starts on the device, whatever the switch says", () => {
  expect(plan("available", false)).toEqual({ kind: "start", local: true })
  expect(plan("available", true)).toEqual({ kind: "start", local: true })
})

test("a speech pack to download, or one downloading, is asked about first", () => {
  expect(plan("downloadable", true)).toEqual({ kind: "ask", ask: "download" })
  expect(plan("downloading", false)).toEqual({ kind: "ask", ask: "downloading" })
})

test("with no on-device way, the maker's servers are used only once allowed", () => {
  for (const availability of ["unavailable", "absent"] as const) {
    expect(plan(availability, false)).toEqual({ kind: "ask", ask: "allow" })
    expect(plan(availability, true)).toEqual({ kind: "start", local: false })
  }
})

test("where speech is recognised, as Preferences reads it", () => {
  const facts = { recogniser: true, finger: false, availability: undefined, servers: false }
  expect(whereOf({ ...facts, recogniser: false })).toEqual({ kind: "nowhere", why: "no-recogniser" })
  expect(whereOf({ ...facts, finger: true })).toEqual({ kind: "nowhere", why: "finger" })
  expect(whereOf(facts)).toEqual({ kind: "asking" })
  expect(whereOf({ ...facts, availability: "available" })).toEqual({ kind: "device", pack: "ready" })
  expect(whereOf({ ...facts, availability: "downloadable" })).toEqual({ kind: "device", pack: "download" })
  expect(whereOf({ ...facts, availability: "downloading" })).toEqual({ kind: "device", pack: "downloading" })
  expect(whereOf({ ...facts, availability: "absent", servers: true })).toEqual({ kind: "servers", allowed: true })
  expect(whereOf({ ...facts, availability: "unavailable" })).toEqual({ kind: "servers", allowed: false })
})

test("every reading and every ask has one sentence", () => {
  expect(whereSaid({ kind: "nowhere", why: "no-recogniser" })).toContain("no speech recognition")
  expect(whereSaid({ kind: "nowhere", why: "finger" })).toContain("microphone key")
  expect(whereSaid({ kind: "device", pack: "ready" })).toBe("On this computer. Your voice does not leave it.")
  expect(whereSaid({ kind: "servers", allowed: false })).toContain("off until you allow it")
  expect(whereSaid({ kind: "servers", allowed: true })).toContain("Google for Chrome, Apple for Safari, Microsoft for Edge")
  expect(askSaid("allow")).toContain("Google for Chrome, Apple for Safari, Microsoft for Edge")
  expect(askSaid("download")).toContain("download a speech pack once")
  expect(askSaid("downloading")).toContain("still downloading")
})
