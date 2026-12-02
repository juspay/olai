/**
 * WHAT THE PANEL IS TOLD — `./lines.ts` over every shape the policy's status
 * can take, which is the one place the four look outcomes become four
 * sentences.
 */

import { describe, expect, test } from "bun:test"

import type { HarnessStatus } from "./harnesses.ts"
import { lineOf, linesOf, lookSaid, reasonRefused } from "./lines.ts"
import { distroNeedsYou } from "./wire.ts"

const held = {
  name: "opencode",
  path: "/nix/store/aaa-opencode",
  version: "opencode 0.0.0-fake",
  fetchedAt: 1_700_000_000,
  checkedBy: "/nix/store/bbb-olai/lib",
  lookedAt: 1_700_000_500,
}

const status = (over: Partial<HarnessStatus> = {}): HarnessStatus => ({
  name: "opencode",
  held,
  look: null,
  busy: false,
  ...over,
})

describe("one agent's line", () => {
  test("a held copy carries its version and when it arrived", () => {
    expect(lineOf(status())).toEqual({
      name: "opencode",
      version: "opencode 0.0.0-fake",
      fetchedAt: 1_700_000_000,
      look: null,
      busy: false,
    })
  })

  test("an agent this machine holds no copy of says so with nulls, not with absent keys", () => {
    expect(lineOf(status({ held: null, busy: true }))).toEqual({
      name: "opencode",
      version: null,
      fetchedAt: null,
      look: null,
      busy: true,
    })
  })

  test("the list keeps the order the policy sorted it into", () => {
    const lines = linesOf([status({ name: "codex" }), status({ name: "opencode" })])
    expect(lines.map((one) => one.name)).toEqual(["codex", "opencode"])
  })
})

describe("how the last look ended", () => {
  test("a look that found the same copy", () => {
    expect(lookSaid("opencode", { kind: "same" })).toBe("up to date")
  })

  test("a look that downloaded a newer one says when it will be used", () => {
    expect(lookSaid("opencode", { kind: "newer", path: "/nix/store/ccc", version: "opencode 0.0.1" }))
      .toBe("newer copy downloaded, checked at the next start")
  })

  test("a look that could not happen quotes the reason", () => {
    expect(lookSaid("opencode", { kind: "failed", why: "the index answered 503" }))
      .toBe("could not look: the index answered 503")
  })

  test("a copy that would not answer quotes the reason once, not twice", () => {
    // The policy composes this refusal naming the copy, and the line already
    // opens with the same clause (`./lines.ts`).
    expect(lookSaid("opencode", { kind: "refused", why: "opencode 0.0.1 did not answer: the agent never said hello" }))
      .toBe("newer copy did not answer: the agent never said hello")
  })

  test("a refusal composed any other way is passed through whole", () => {
    expect(reasonRefused("opencode", "the program is not executable")).toBe("the program is not executable")
    // Another agent's sentence is not this one's to trim.
    expect(reasonRefused("opencode", "codex 1.0 did not answer: nothing on stdout"))
      .toBe("codex 1.0 did not answer: nothing on stdout")
  })

  test("the outcome travels as a kind beside its sentence", () => {
    const line = lineOf(status({ look: { at: 1_700_000_900, outcome: { kind: "failed", why: "offline" } } }))
    expect(line.look).toEqual({ at: 1_700_000_900, kind: "failed", says: "could not look: offline" })
  })

  test("a held copy this olai replaced says why, and with what", () => {
    const why = "The opencode olai holds (opencode 1.0) did not answer this olai: it refused `initialize`."
    expect(lookSaid("opencode", { kind: "replaced", why, version: "opencode 2.0" }))
      .toBe(`${why} Replaced by opencode 2.0, which answers.`)
  })
})

describe("whether the row is waiting on a person", () => {
  test("nothing held asks nothing", () => {
    expect(distroNeedsYou([])).toBe(false)
  })

  test("an agent that is up to date, or being looked at, asks nothing", () => {
    expect(distroNeedsYou(linesOf([status({ look: { at: 1, outcome: { kind: "same" } }, busy: true })]))).toBe(false)
    expect(distroNeedsYou(linesOf([status({ look: { at: 1, outcome: { kind: "newer", path: "/nix/store/ccc", version: "x" } } })]))).toBe(false)
  })

  test("a look that failed or was refused asks", () => {
    expect(distroNeedsYou(linesOf([status({ look: { at: 1, outcome: { kind: "failed", why: "offline" } } })]))).toBe(true)
    expect(distroNeedsYou(linesOf([status({ look: { at: 1, outcome: { kind: "refused", why: "no" } } })]))).toBe(true)
  })

  test("a held copy nothing replaced asks; one that was replaced does not", () => {
    expect(distroNeedsYou(linesOf([status({ look: { at: 1, outcome: { kind: "broken", why: "both" } } })]))).toBe(true)
    expect(distroNeedsYou(linesOf([status({ look: { at: 1, outcome: { kind: "replaced", why: "old", version: "2" } } })])))
      .toBe(false)
  })

  test("one agent in trouble among several is enough", () => {
    expect(distroNeedsYou(linesOf([
      status({ name: "codex" }),
      status({ name: "opencode", look: { at: 1, outcome: { kind: "failed", why: "offline" } } }),
    ]))).toBe(true)
  })
})
