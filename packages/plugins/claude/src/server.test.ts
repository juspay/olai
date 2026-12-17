/**
 * WHAT THIS ENGINE MAKES OF A HOST, over values.
 *
 * The probe is a pure function of an environment and a lookup
 * (`@kolu/acp/engine`'s `Where`), which is the whole reason it is written that
 * way: whether this row is offered depends on two variables and a filesystem,
 * and none of them is a thing to arrange in order to check that a hand-rolled
 * start is still an absent row.
 *
 * IT LIVES HERE and not in `olai-plugin-chat` because the row does. The roster's own
 * bench asked all three engines' questions when the three were a table in one
 * core file; each of them is one plugin's fact now, asserted beside the plugin
 * that answers it, and what is left in core is ordering and the shape of
 * the reading (`olai-plugin-chat`'s `agents/roster.test.ts`).
 */

import { AGENT_ENV } from "@kolu/acp/engine"
import { describe, expect, test } from "bun:test"

import { CLAUDE, REMOTE_SIGNALS } from "@kolu/acp-claude"
import { CLAUDE_CLI_ENV } from "./cli.ts"
import { DISABLE_AUTO_MEMORY_ENV, CLAUDE_ENV, ENGINE } from "./server.ts"
import { ADAPTER_GONE, INSTALL, OFF } from "./install.ts"

const CWD = "/vault"

const ADAPTER = "/nix/store/x/bin/claude-agent-acp"
/** The copy the `agent-distro` plugin holds, as chat's lookup answers it. */
const HELD = "/nix/store/abc-claude/bin/claude"
const held = (word: string) => word === "claude" ? HELD : null

/** The lookup that was never reached — this engine asks it only once it has an
 *  adapter and no `OLAI_CLAUDE`, and the cases that say so are the point. */
const nowhere = () => null

describe("finding the Claude Code adapter on a host", () => {
  test("the configured ACP agent IS this row, driving the `claude` agent-distro holds", () => {
    expect(ENGINE.harness).toEqual({ name: "claude", variable: CLAUDE_ENV })
    expect(
      ENGINE.at({
        env: { [AGENT_ENV]: ADAPTER },
        cwd: CWD,
        found: held,
      }),
    ).toEqual({
      command: ADAPTER,
      args: [],
      // THE CLAUDE THE ADAPTER DRIVES, and the adapter's own memory OFF:
      // the second variable is set on every spawn and the five variables the
      // adapter guesses from are taken away from it ({@link
      // DISABLE_AUTO_MEMORY_ENV}, and `olai-plugin-chat`'s `agent.ts` for what
      // the removal does for a sign-in).
      env: { [CLAUDE_CLI_ENV]: HELD, [DISABLE_AUTO_MEMORY_ENV]: "1" },
      unset: REMOTE_SIGNALS,
    })
  })

  test("the adapter's own memory is switched OFF on every spawn", () => {
    // The node's subtree is the only memory; a second one the panel cannot
    // see would drift from it. The env var wins over `autoMemoryEnabled` in
    // the adapter's `settings.json`, and an operator's contrary export loses
    // on purpose — the return value here is unconditional.
    expect(
      ENGINE.at({
        env: { [AGENT_ENV]: ADAPTER, [DISABLE_AUTO_MEMORY_ENV]: "0" },
        cwd: CWD,
        found: held,
      }),
    ).toEqual({
      command: ADAPTER,
      args: [],
      env: { [CLAUDE_CLI_ENV]: HELD, [DISABLE_AUTO_MEMORY_ENV]: "1" },
      unset: REMOTE_SIGNALS,
    })
  })

  test("a command line, not a path: the adapter is often `node <file>`", () => {
    expect(ENGINE.at({ env: { [AGENT_ENV]: "node /a/index.js" }, cwd: CWD, found: held }))
      .toEqual({
        command: "node",
        args: ["/a/index.js"],
        env: { [CLAUDE_CLI_ENV]: HELD, [DISABLE_AUTO_MEMORY_ENV]: "1" },
        unset: REMOTE_SIGNALS,
      })
  })

  test("nothing baked in is this engine's own sentence, and NOTHING is looked for on a path", () => {
    // The adapter is a wrapper inside the nix store and is on nobody's PATH, so
    // a lookup here would be one that could only ever answer wrongly. The
    // answer is the ADAPTER_GONE sentence rather than a dropped row: the roster
    // publishes the absence, the picker draws it greyed.
    let probed = false
    const at = ENGINE.at({
      env: {},
      cwd: CWD,
      found: () => {
        probed = true
        return "/usr/bin/claude"
      },
    })
    expect(at).toBe(ADAPTER_GONE)
    expect(probed).toBe(false)
  })

  test("the variables the adapter reads as \"remote\" are its own ssh and browser signals", () => {
    // ASSERTED BY NAME, because the whole value of the list is that it is those
    // five: `auth-methods.js` (0.117.1) computes `isRemote` from exactly these, and
    // a sixth added or one dropped is a change in which login methods the
    // adapter offers (`olai-plugin-chat`'s `agent.ts` is where that is drawn).
    expect([...REMOTE_SIGNALS].sort()).toEqual([
      "CLAUDE_CODE_REMOTE",
      "NO_BROWSER",
      "SSH_CLIENT",
      "SSH_CONNECTION",
      "SSH_TTY",
    ])
  })

  test("an empty adapter path leaves this engine unavailable, saying so", () => {
    // This engine cannot start without its adapter; other engines decide independently.
    expect(ENGINE.at({ env: { [AGENT_ENV]: "" }, cwd: CWD, found: nowhere })).toBe(ADAPTER_GONE)
  })

  test("`OLAI_CLAUDE` names the `claude` driven, and the fetcher is never asked", () => {
    // A person's own copy, or one on a path olai must not care about: olai asks
    // nothing of agent-distro when the variable names a program.
    let asked = false
    const found = () => {
      asked = true
      return HELD
    }
    expect(ENGINE.at({
      env: { [AGENT_ENV]: ADAPTER, [CLAUDE_ENV]: "/home/alice/bin/claude" },
      cwd: CWD,
      found,
    })).toMatchObject({ env: { [CLAUDE_CLI_ENV]: "/home/alice/bin/claude" } })
    expect(asked).toBe(false)
  })

  test("a path a shell left whitespace around is still the `claude` driven", () => {
    expect(ENGINE.at({
      env: { [AGENT_ENV]: ADAPTER, [CLAUDE_ENV]: " /home/alice/bin/claude\n" },
      cwd: CWD,
      found: nowhere,
    })).toMatchObject({ env: { [CLAUDE_CLI_ENV]: "/home/alice/bin/claude" } })
  })

  test("unset, the copy agent-distro holds is the `claude` driven", () => {
    expect(ENGINE.at({ env: { [AGENT_ENV]: ADAPTER }, cwd: CWD, found: held }))
      .toMatchObject({ env: { [CLAUDE_CLI_ENV]: HELD } })
  })

  test("unset and nothing held is this engine's own sentence, which chat makes a row to fetch", () => {
    // Asked, and answered nothing: chat turns that into `to-fetch` and
    // downloads the copy when a person picks the row.
    const asked: string[] = []
    expect(ENGINE.at({
      env: { [AGENT_ENV]: ADAPTER },
      cwd: CWD,
      found: (word) => {
        asked.push(word)
        return null
      },
    })).toBe(INSTALL)
    expect(asked).toEqual(["claude"])
  })

  test("an empty `OLAI_CLAUDE`, or nothing but spaces, is the person switching Claude Code off", () => {
    // A variable a shell set from an unset value, or a person who typed a
    // space, is a person's OFF — never a path to drive, and never a reason to
    // go and fetch a copy.
    let asked = false
    const found = () => {
      asked = true
      return HELD
    }
    for (const blank of ["", " ", "   ", "\t", "\n", " \t\n "]) {
      expect(ENGINE.at({ env: { [AGENT_ENV]: ADAPTER, [CLAUDE_ENV]: blank }, cwd: CWD, found }))
        .toBe(OFF)
    }
    expect(asked).toBe(false)
  })
})

describe("telling Claude Code where to compact", () => {
  const compacting = ENGINE.compacting
  if (compacting === undefined) throw new Error("the Claude engine must say how it is told where to compact")

  test("the session open turns auto-compaction on at the number, beside the raw-message subscription", () => {
    const leg = compacting.at(200_000).leg
    // THE WINDOW IS THE NUMBER PLUS kolu's 33k RESERVE, as kolu measured it:
    // Claude Code fires that far below the window it is given. ONLY THE
    // COMPACTION SETTINGS ARE SENT: agent-distro's `claude` adds its own
    // defaults to the session's settings, so nothing of the launcher's is
    // said here.
    expect(leg.rawMessages?.openMeta).toEqual({
      claudeCode: {
        ...(CLAUDE.rawMessages?.openMeta["claudeCode"] as object),
        options: {
          settings: { autoCompactEnabled: true, autoCompactWindow: 233_000 },
          // IN THE FLAG, as kolu's `compactingAt` asks: the launcher olai
          // ships adds a `--settings` of its own, and Claude Code refuses
          // that flag together with settings sent over stdin.
          settingsDelivery: "argv",
        },
      },
    })
    // ... UP TO THE LARGEST SIZE A PERSON CAN TYPE.
    expect(compacting.at(1_000_000).leg.rawMessages?.openMeta).toMatchObject({
      claudeCode: { options: { settings: { autoCompactWindow: 1_033_000 } } },
    })
    // ... AND EVERYTHING ELSE IS THE REGISTERED LEG'S, so the panel reads this
    // agent's wire exactly as it did: the same forwarded-message channel and
    // the same readers off it.
    expect(leg.rawMessages?.method).toBe(CLAUDE.rawMessages?.method)
    expect(leg.rawMessages?.modelIn).toBe(CLAUDE.rawMessages?.modelIn)
    expect(leg.rawMessages?.serversIn).toBe(CLAUDE.rawMessages?.serversIn)
    expect(leg.models).toBe(CLAUDE.models)
  })

  test("model-limit asks for a window no model has, so Claude Code compacts at the model's own", () => {
    const options = (compacting.at("model-limit").leg.rawMessages?.openMeta["claudeCode"] as {
      options: { settings: unknown; settingsDelivery: unknown }
    }).options
    expect(options.settings).toEqual({ autoCompactEnabled: true, autoCompactWindow: 1_000_033_000 })
    expect(options.settingsDelivery).toBe("argv")
    // ... AND THE REGISTERED LEG STILL CARRIES NONE: it is what `auto-compact`
    // at `no` opens with, where the person's own Claude Code settings decide.
    expect(ENGINE.leg).toBe(CLAUDE)
    expect((CLAUDE.rawMessages?.openMeta["claudeCode"] as { options?: unknown } | undefined)?.options).toBeUndefined()
  })

  test("the limit is where Claude Code compacts, off the window it was told", () => {
    // Claude Code 2.1.347's own answers: told a window, it compacts 33k below
    // the smaller of that window and the model's. The adapter states the told
    // window before the first reply ends and the model's window after it; the
    // limit is the same for both.
    expect(compacting.at("model-limit").point(1_000_000)).toBe(967_000)
    expect(compacting.at("model-limit").point(200_000)).toBe(167_000)
    expect(compacting.at(200_000).point(1_000_000)).toBe(200_000)
    expect(compacting.at(200_000).point(233_000)).toBe(200_000)
    expect(compacting.at(200_000).point(200_000)).toBe(167_000)
    expect(compacting.at(1_000_000).point(1_000_000)).toBe(967_000)
  })

  test("compaction reports are not asked for, so a compaction stays the tool row the panel draws", () => {
    // Asked for, the adapter sends `compaction_update` frames instead of its
    // "Compact conversation" tool call, and the chat passes nothing that draws
    // them: a compaction would vanish from the transcript.
    expect(compacting.at(200_000).leg.compaction).toBeFalsy()
    expect(compacting.at("model-limit").leg.compaction).toBeFalsy()
    expect(ENGINE.leg.compaction).toBeFalsy()
  })

  test("the variables that would override what decides are taken from the spawn", () => {
    expect([...compacting.unset].sort()).toEqual([
      "CLAUDE_AUTOCOMPACT_PCT_OVERRIDE",
      "CLAUDE_CODE_AUTO_COMPACT_WINDOW",
      "DISABLE_AUTO_COMPACT",
      "DISABLE_COMPACT",
    ])
  })
})
