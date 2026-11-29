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

import { ENGINE } from "./server.ts"
import { INSTALL } from "./install.ts"

const CWD = "/srv/vault"
const FOUND = "/opt/tools/bin/agy"

describe("finding Antigravity CLI on a host", () => {
  test("an agy on the search path is a row, started as an ACP server with one worker per session", () => {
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

  test("the ABSOLUTE file the probe found, never the bare word", () => {
    const at = ENGINE.at({ env: {}, cwd: CWD, found: () => FOUND })
    expect(at).toMatchObject({ command: FOUND })
    expect(at).not.toMatchObject({ command: antigravityVocab.cli.basename })
  })

  test("nothing of that name on the search path is this engine's own sentence", () => {
    expect(ENGINE.at({ env: {}, cwd: CWD, found: () => null })).toBe(INSTALL)
  })

  test("no variable is read: this engine is FOUND rather than shipped", () => {
    expect(
      ENGINE.at({
        env: { KOLU_ACP_AGENT: "/opt/adapter", OLAI_AGENT_PATH: "/opt/tools/bin" },
        cwd: CWD,
        found: () => null,
      }),
    ).toBe(INSTALL)
  })

  test("no permission bypass flag is passed; the session asks for agy's auto mode instead", () => {
    const at = ENGINE.at({ env: {}, cwd: CWD, found: () => FOUND })
    expect(at).toMatchObject({ args: expect.not.arrayContaining(["--dangerously-skip-permissions"]) })
    expect(ENGINE.leg.bypassMode).toBe("auto")
  })
})
