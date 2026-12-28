/**
 * WHAT THIS ENGINE MAKES OF A HOST, over values — and this is the row where
 * that matters most, because it is the PAIR.
 *
 * A pi row is startable only where BOTH halves answer: the pinned adapter,
 * named by OLAI_ACP_PI, and a pi executable for it to wrap. A pi-acp with no
 * pi behind it would fail at every session/new. Either absence therefore
 * stays visible with its distinct reason, but cannot be offered as startable.
 *
 * IT LIVES HERE and not in `olai-plugin-chat` because the row does: each engine's
 * probe is one plugin’s fact, and what is left in core is ordering and
 * the shape of the reading (`olai-plugin-chat`'s `agents/roster.test.ts`).
 */

import { describe, expect, test } from "bun:test"

import { ENGINE, PI_AGENT_ENV, PI_ENV } from "./server.ts"
import { ADAPTER_GONE, INSTALL, OFF } from "./install.ts"
import { PI } from "./leg.ts"

const CWD = "/vault"

const nowhere = () => null
/** The copy the `agent-distro` plugin holds, as chat's lookup answers it. */
const HELD = "/nix/store/abc-pi/bin/pi"
const foundPi = (word: string) => word === "pi" ? HELD : null

describe("which pi this engine wraps", () => {
  test("the adapter named and agent-distro's `pi` held is a row, wrapping that `pi`", () => {
    expect(ENGINE.harness).toEqual({ name: "pi", variable: PI_ENV })
    expect(
      ENGINE.at({ env: { [PI_AGENT_ENV]: "/store/bin/pi-acp --flag" }, cwd: CWD, found: foundPi }),
    ).toEqual({
      command: "/store/bin/pi-acp",
      args: ["--flag"],
      // The EXACT program held — otherwise pi-acp resolves the word `pi`
      // against its child's PATH, which is olai's and no other. And pi's own
      // update check off: olai keeps pi up to date itself.
      env: { PI_ACP_PI_COMMAND: HELD, PI_SKIP_VERSION_CHECK: "1" },
    })
  })

  test("the sign-in line to run by hand is the same `pi` the adapter is started wrapping", () => {
    const row = ENGINE.at({ env: { [PI_AGENT_ENV]: "/store/bin/pi-acp" }, cwd: CWD, found: foundPi })
    if (!("command" in row)) throw new Error(`expected a row, got ${row.why}`)
    expect(PI.terminalAuth?.program?.(row.env ?? {})).toBe(HELD)
  })

  test("adapter without agent is the agent's own sentence, not the adapter's", () => {
    // A row that failed at every `session/new` would be offered, which is the
    // one promise the picker may not make. Chat makes this a row to fetch.
    expect(ENGINE.at({ env: { [PI_AGENT_ENV]: "/store/bin/pi-acp" }, cwd: CWD, found: nowhere }))
      .toBe(INSTALL)
  })

  test("`OLAI_PI` set to a path wraps that copy; set empty switches pi off", () => {
    expect(
      ENGINE.at({ env: { [PI_AGENT_ENV]: "/store/bin/pi-acp", [PI_ENV]: "/home/alice/bin/pi" }, cwd: CWD, found: foundPi }),
    ).toEqual({ command: "/store/bin/pi-acp", args: [], env: { PI_ACP_PI_COMMAND: "/home/alice/bin/pi", PI_SKIP_VERSION_CHECK: "1" } })
    expect(ENGINE.at({ env: { [PI_AGENT_ENV]: "/store/bin/pi-acp", [PI_ENV]: "" }, cwd: CWD, found: foundPi }))
      .toBe(OFF)
  })

  test("nothing but whitespace in `OLAI_PI` is the same as empty: pi off, and nothing is asked of the fetcher", () => {
    // A variable a shell set from an unset value, or a person who typed a
    // space, is a person's OFF — never a path to wrap, and never a reason to
    // go and fetch a copy.
    let asked = false
    const found = () => {
      asked = true
      return HELD
    }
    for (const blank of [" ", "   ", "\t", "\n", " \t\n "]) {
      expect(ENGINE.at({ env: { [PI_AGENT_ENV]: "/store/bin/pi-acp", [PI_ENV]: blank }, cwd: CWD, found }))
        .toBe(OFF)
    }
    expect(asked).toBe(false)
  })

  test("a path a shell left whitespace around is still the `pi` wrapped", () => {
    expect(
      ENGINE.at({
        env: { [PI_AGENT_ENV]: "/store/bin/pi-acp", [PI_ENV]: " /home/alice/bin/pi\n" },
        cwd: CWD,
        found: nowhere,
      }),
    ).toEqual({ command: "/store/bin/pi-acp", args: [], env: { PI_ACP_PI_COMMAND: "/home/alice/bin/pi", PI_SKIP_VERSION_CHECK: "1" } })
  })

  test("agent without adapter is the ADAPTER's sentence — a different reason", () => {
    // The variable is the adapter's whole door, the way `KOLU_ACP_AGENT` is the
    // claude row's: a floating `npx -y pi-acp` is never run, because the wire
    // facts this leg is written against are one revision's. TWO ABSENCES, TWO
    // SENTENCES: telling somebody whose pin is unset to go and put `pi` on a
    // PATH would be a remedy that changes nothing, so the arms are told apart.
    const at = ENGINE.at({ env: {}, cwd: CWD, found: foundPi })
    expect(at).toBe(ADAPTER_GONE)
    expect(at).not.toBe(INSTALL)
    expect(ADAPTER_GONE.why).not.toBe(INSTALL.why)
  })

  test("the empty adapter variable has the same absence reason as an unset one", () => {
    expect(ENGINE.at({ env: { [PI_AGENT_ENV]: "" }, cwd: CWD, found: foundPi })).toBe(ADAPTER_GONE)
  })


  test("the adapter is asked for FIRST, so a machine without it probes nothing", () => {
    let probed = false
    ENGINE.at({
      env: {},
      cwd: CWD,
      found: () => {
        probed = true
        return "/usr/bin/pi"
      },
    })
    expect(probed).toBe(false)
  })

})
