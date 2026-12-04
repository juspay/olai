/**
 * WHAT THIS ENGINE MAKES OF A HOST, over values.
 *
 * The probe is a pure function of an environment and a lookup
 * (`@kolu/acp/engine`'s `Where`), so whether this row is offered — and what it
 * would spawn — is a claim a test can make without a filesystem.
 *
 * IT LIVES HERE and not in `olai-plugin-chat` because the row does: each engine's
 * probe is one plugin’s fact, and what is left in core is ordering and
 * the shape of the reading (`olai-plugin-chat`'s `agents/roster.test.ts`).
 */

import { describe, expect, test } from "bun:test"

import { ENGINE, OPENCODE_ENV } from "./server.ts"
import { INSTALL, OFF } from "./install.ts"

const CWD = "/vault"

/** The copy the `agent-distro` plugin holds, as chat's lookup answers it. */
const HELD = "/nix/store/abc-opencode/bin/opencode"

describe("which opencode this engine starts", () => {
  test("unset: agent-distro's copy, held for its harness, started for THIS directory", () => {
    expect(ENGINE.harness).toEqual({ name: "opencode", variable: OPENCODE_ENV })
    expect(
      ENGINE.at({
        env: {},
        cwd: CWD,
        found: (word) => word === "opencode" ? HELD : null,
      }),
    ).toEqual({
      command: HELD,
      // No `--cwd`: opencode 2 answers it with usage text, not ACP. The
      // spawn runs the child in this directory instead — see the probe.
      args: ["acp"],
    })
  })

  test("unset and nothing held is this engine's own sentence, which chat makes a row to fetch", () => {
    expect(ENGINE.at({ env: {}, cwd: CWD, found: () => null })).toBe(INSTALL)
  })

  test("a path: that copy, and nothing is asked of the fetcher", () => {
    let asked = false
    const at = ENGINE.at({
      env: { [OPENCODE_ENV]: "/home/alice/bin/opencode" },
      cwd: CWD,
      found: () => {
        asked = true
        return HELD
      },
    })
    expect(at).toEqual({ command: "/home/alice/bin/opencode", args: ["acp"] })
    expect(asked).toBe(false)
  })

  test("empty: switched off, with its own sentence, and nothing is asked of the fetcher", () => {
    let asked = false
    const at = ENGINE.at({
      env: { [OPENCODE_ENV]: "" },
      cwd: CWD,
      found: () => {
        asked = true
        return HELD
      },
    })
    expect(at).toBe(OFF)
    expect(asked).toBe(false)
  })

  test("nothing but whitespace is the same as empty: switched off, and nothing is asked of the fetcher", () => {
    // A variable a shell set from an unset value, or a person who typed a
    // space, is a person's OFF — never a path to start, and never a reason to
    // go and fetch a copy.
    let asked = false
    const found = () => {
      asked = true
      return HELD
    }
    for (const blank of [" ", "   ", "\t", "\n", " \t\n "]) {
      expect(ENGINE.at({ env: { [OPENCODE_ENV]: blank }, cwd: CWD, found })).toBe(OFF)
    }
    expect(asked).toBe(false)
  })

  test("a path a shell left whitespace around is still that path", () => {
    expect(ENGINE.at({ env: { [OPENCODE_ENV]: " /home/alice/bin/opencode\n" }, cwd: CWD, found: () => null }))
      .toEqual({ command: "/home/alice/bin/opencode", args: ["acp"] })
  })

  test("another engine's variable is not this one's", () => {
    expect(ENGINE.at({ env: { KOLU_ACP_AGENT: "/adapter" }, cwd: CWD, found: () => null })).toBe(INSTALL)
  })
})

test("a message sent while opencode works is declared taken into the running turn", () => {
  expect(ENGINE.midTurn).toBe("taken")
})
