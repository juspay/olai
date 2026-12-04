import { describe, expect, test } from "bun:test"

import { ADAPTER_GONE, INSTALL, OFF } from "./install.ts"
import { CODEX_AGENT_ENV, CODEX_CONFIG_ENV, CODEX_ENV, CODEX_PATH_ENV, ENGINE, memoryOff } from "./server.ts"

const CWD = "/vault"
/** The copy the `agent-distro` plugin holds, as chat's lookup answers it. */
const HELD = "/nix/store/abc-codex/bin/codex"
const held = (word: string) => word === "codex" ? HELD : null

describe("which Codex this engine starts", () => {
  test("the adapter named and agent-distro's `codex` held: the adapter, driving that `codex`", () => {
    expect(ENGINE.harness).toEqual({ name: "codex", variable: CODEX_ENV })
    expect(ENGINE.at({
      env: { [CODEX_AGENT_ENV]: "/nix/store/x/bin/codex-acp" },
      cwd: CWD,
      found: held,
    })).toEqual({
      command: "/nix/store/x/bin/codex-acp",
      args: [],
      env: { [CODEX_CONFIG_ENV]: memoryOff(), [CODEX_PATH_ENV]: HELD },
    })
    expect(ENGINE.at({
      env: { [CODEX_AGENT_ENV]: "node /a/index.js" },
      cwd: CWD,
      found: held,
    })).toEqual({
      command: "node",
      args: ["/a/index.js"],
      env: { [CODEX_CONFIG_ENV]: memoryOff(), [CODEX_PATH_ENV]: HELD },
    })
  })

  test("`features.memories` is forced OFF, over whatever the operator set", () => {
    // The MERGE assert, spelled once: an operator may have enabled Codex's
    // own memory in `~/.codex/config.toml`, and the spawn's `CODEX_CONFIG`
    // overlay is the one place olai can win. Every other key survives.
    expect(memoryOff()).toBe('{"features":{"memories":false}}')
    expect(memoryOff('{"model":"gpt-6","features":{"memories":true,"other":1}}'))
      .toBe('{"model":"gpt-6","features":{"memories":false,"other":1}}')
    // Not a JSON object — garbage, or a bare string — is treated as absent
    // and the forced value stands alone.
    expect(memoryOff("not json")).toBe('{"features":{"memories":false}}')
    expect(memoryOff('["an","array"]')).toBe('{"features":{"memories":false}}')
    // `features` that is not a record is replaced rather than crashed on.
    expect(memoryOff('{"features":"on"}')).toBe('{"features":{"memories":false}}')
    // The adapter hand gets the same answer, from wherever the operator's
    // value came — compare the whole row, as the claude sibling does.
    expect(ENGINE.at({
      env: { [CODEX_AGENT_ENV]: "/nix/store/x/bin/codex-acp", [CODEX_CONFIG_ENV]: '{"model":"gpt-6","features":{"memories":true}}' },
      cwd: CWD,
      found: held,
    })).toEqual({
      command: "/nix/store/x/bin/codex-acp",
      args: [],
      env: { [CODEX_CONFIG_ENV]: '{"model":"gpt-6","features":{"memories":false}}', [CODEX_PATH_ENV]: HELD },
    })
  })

  test("an absent or empty adapter pin is the adapter's sentence, asked before the program", () => {
    let probed = false
    const found = () => {
      probed = true
      return HELD
    }
    expect(ENGINE.at({ env: {}, cwd: CWD, found })).toBe(ADAPTER_GONE)
    expect(ENGINE.at({ env: { [CODEX_AGENT_ENV]: "" }, cwd: CWD, found })).toBe(ADAPTER_GONE)
    expect(probed).toBe(false)
  })

  test("no `codex` held is this engine's own sentence, which chat makes a row to fetch", () => {
    expect(ENGINE.at({ env: { [CODEX_AGENT_ENV]: "/x/codex-acp" }, cwd: CWD, found: () => null })).toBe(INSTALL)
  })

  test("`OLAI_CODEX` set to a path drives that copy; set empty switches Codex off", () => {
    expect(ENGINE.at({
      env: { [CODEX_AGENT_ENV]: "/x/codex-acp", [CODEX_ENV]: "/home/alice/bin/codex" },
      cwd: CWD,
      found: held,
    })).toMatchObject({ env: { [CODEX_PATH_ENV]: "/home/alice/bin/codex" } })
    expect(ENGINE.at({ env: { [CODEX_AGENT_ENV]: "/x/codex-acp", [CODEX_ENV]: "" }, cwd: CWD, found: held }))
      .toBe(OFF)
  })

  test("nothing but whitespace in `OLAI_CODEX` is the same as empty: Codex off, and nothing is asked of the fetcher", () => {
    // A variable a shell set from an unset value, or a person who typed a
    // space, is a person's OFF — never a path to drive, and never a reason to
    // go and fetch a copy.
    let asked = false
    const found = () => {
      asked = true
      return HELD
    }
    for (const blank of [" ", "   ", "\t", "\n", " \t\n "]) {
      expect(ENGINE.at({ env: { [CODEX_AGENT_ENV]: "/x/codex-acp", [CODEX_ENV]: blank }, cwd: CWD, found }))
        .toBe(OFF)
    }
    expect(asked).toBe(false)
  })

  test("a path a shell left whitespace around is still the `codex` driven", () => {
    expect(ENGINE.at({
      env: { [CODEX_AGENT_ENV]: "/x/codex-acp", [CODEX_ENV]: " /home/alice/bin/codex\n" },
      cwd: CWD,
      found: () => null,
    })).toMatchObject({ env: { [CODEX_PATH_ENV]: "/home/alice/bin/codex" } })
  })
})

test("a message sent while Codex works is declared taken into the running turn", () => {
  expect(ENGINE.midTurn).toBe("taken")
})
