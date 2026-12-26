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

import { INSTALL, OFF } from "./install.ts"
import { ENGINE, OMP_ENV } from "./server.ts"

const CWD = "/vault"

/** The copy the `agent-distro` plugin holds, as chat's lookup answers it. */
const HELD = "/nix/store/abc-omp/bin/omp"

describe("which omp this engine starts", () => {
  test("unset: agent-distro's copy, held for its harness, started autonomously", () => {
    expect(ENGINE.harness).toEqual({ name: "omp", variable: OMP_ENV })
    expect(
      ENGINE.at({
        env: {},
        cwd: CWD,
        found: (word) => word === "omp" ? HELD : null,
      }),
    ).toEqual({
      command: HELD,
      // `--approval-mode yolo` BEFORE the subcommand: it is a launch-global
      // flag omp forwards to `acp`. What it buys is the autonomy the Claude and
      // Codex rows get from a bypass mode — and it is the only way to get it
      // here, because omp's ACP modes are `default` and `plan` and
      // `bypassPermissions` is refused.
      args: ["--approval-mode", "yolo", "acp"],
    })
  })

  test("the served directory is the child's own cwd, not an argument", () => {
    // omp reads the directory it was started in and takes an absolute `cwd` on
    // every request that needs one, like every other engine olai spawns. So
    // nothing here may grow a `--cwd`, and the cwd handed to the probe is
    // deliberately not read — which is what makes this assertion the one that
    // would catch it.
    expect(ENGINE.at({ env: {}, cwd: "/elsewhere", found: () => HELD }))
      .toEqual({ command: HELD, args: ["--approval-mode", "yolo", "acp"] })
  })

  test("unset and nothing held is this engine's own sentence, which chat makes a row to fetch", () => {
    expect(ENGINE.at({ env: {}, cwd: CWD, found: () => null })).toBe(INSTALL)
  })

  test("a path: that copy, and nothing is asked of the fetcher", () => {
    let asked = false
    const at = ENGINE.at({
      env: { [OMP_ENV]: "/home/alice/bin/omp" },
      cwd: CWD,
      found: () => {
        asked = true
        return HELD
      },
    })
    expect(at).toEqual({ command: "/home/alice/bin/omp", args: ["--approval-mode", "yolo", "acp"] })
    expect(asked).toBe(false)
  })

  test("empty: switched off, with its own sentence", () => {
    expect(ENGINE.at({ env: { [OMP_ENV]: "" }, cwd: CWD, found: () => HELD })).toBe(OFF)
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
      expect(ENGINE.at({ env: { [OMP_ENV]: blank }, cwd: CWD, found })).toBe(OFF)
    }
    expect(asked).toBe(false)
  })

  test("a path a shell left whitespace around is still that path", () => {
    expect(ENGINE.at({ env: { [OMP_ENV]: " /home/alice/bin/omp\n" }, cwd: CWD, found: () => null }))
      .toEqual({ command: "/home/alice/bin/omp", args: ["--approval-mode", "yolo", "acp"] })
  })

  test("another engine's variable is not this one's", () => {
    expect(ENGINE.at({ env: { KOLU_ACP_AGENT: "/adapter" }, cwd: CWD, found: () => null })).toBe(INSTALL)
  })
})

test("what a message sent while omp works does is its handshake's to say, not this plugin's", () => {
  // omp advertises steering at `initialize` (`./leg.ts`), so the plugin
  // declares nothing about a mid-turn message of its own.
  expect("midTurn" in ENGINE).toBe(false)
})
