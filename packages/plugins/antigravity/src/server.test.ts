/**
 * WHAT THIS ENGINE MAKES OF A HOST, over values.
 *
 * The probe is a pure function of an environment and a lookup
 * (`@kolu/acp/engine`'s `Where`), so whether this row is offered — and what it
 * would spawn — is a claim a test can make without a filesystem. Every path
 * here is invented.
 */

import { describe, expect, test } from "bun:test"
import { antigravityVocab } from "kolu-antigravity/schemas"

import { AGY_ENV, ENGINE } from "./server.ts"
import { INSTALL, OFF } from "./install.ts"

const CWD = "/srv/vault"
const FOUND = "/nix/store/abc-agy/bin/agy"

describe("which Antigravity CLI this engine starts", () => {
  test("unset: agent-distro's copy, held for its harness, started as an ACP server with one worker per session", () => {
    expect(ENGINE.harness).toEqual({ name: antigravityVocab.cli.basename, variable: AGY_ENV })
    expect(
      ENGINE.at({
        env: {},
        cwd: CWD,
        found: (word) => word === antigravityVocab.cli.basename ? FOUND : null,
      }),
    ).toEqual({ command: FOUND, args: ["acp", "--process-per-session"] })
  })

  test("the served directory is not an argument: the spawn runs the child there", () => {
    const at = ENGINE.at({ env: {}, cwd: CWD, found: () => FOUND })
    expect(at).toMatchObject({ args: expect.not.arrayContaining([CWD]) })
  })

  test("unset and nothing held is this engine's own sentence, which chat makes a row to fetch", () => {
    expect(ENGINE.at({ env: {}, cwd: CWD, found: () => null })).toBe(INSTALL)
  })

  test("a path: that copy; empty: switched off", () => {
    expect(ENGINE.at({ env: { [AGY_ENV]: "/opt/tools/bin/agy" }, cwd: CWD, found: () => FOUND }))
      .toEqual({ command: "/opt/tools/bin/agy", args: ["acp", "--process-per-session"] })
    expect(ENGINE.at({ env: { [AGY_ENV]: "" }, cwd: CWD, found: () => FOUND })).toBe(OFF)
  })

  test("nothing but whitespace is the same as empty: switched off, and nothing is asked of the fetcher", () => {
    // A variable a shell set from an unset value, or a person who typed a
    // space, is a person's OFF — never a path to start, and never a reason to
    // go and fetch a copy.
    let asked = false
    const found = () => {
      asked = true
      return FOUND
    }
    for (const blank of [" ", "   ", "\t", "\n", " \t\n "]) {
      expect(ENGINE.at({ env: { [AGY_ENV]: blank }, cwd: CWD, found })).toBe(OFF)
    }
    expect(asked).toBe(false)
  })

  test("a path a shell left whitespace around is still that path", () => {
    expect(ENGINE.at({ env: { [AGY_ENV]: " /opt/tools/bin/agy\n" }, cwd: CWD, found: () => null }))
      .toEqual({ command: "/opt/tools/bin/agy", args: ["acp", "--process-per-session"] })
  })

  test("another engine's variable is not this one's", () => {
    expect(ENGINE.at({ env: { KOLU_ACP_AGENT: "/opt/adapter" }, cwd: CWD, found: () => null })).toBe(INSTALL)
  })

  test("no permission bypass flag is passed; the session asks for agy's auto mode instead", () => {
    const at = ENGINE.at({ env: {}, cwd: CWD, found: () => FOUND })
    expect(at).toMatchObject({ args: expect.not.arrayContaining(["--dangerously-skip-permissions"]) })
    expect(ENGINE.leg.bypassMode).toBe("auto")
  })
})

test("Antigravity CLI declares nothing about a message sent mid-turn, which reads as not said", () => {
  expect(ENGINE.midTurn).toBeUndefined()
})
