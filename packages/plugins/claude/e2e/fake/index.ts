/**
 * CLAUDE'S FAKE DESCRIPTOR — the one fact this plugin contributes to the
 * harness fold (section 13.3). The type lives at `@olai/tests/harness/fake.ts`;
 * nothing here names another engine, and nothing in the harness names this
 * engine's knob or executable except through these fields.
 *
 * TWO HALVES, like Codex's. `adapter.exe` is the scripted executable beside
 * this file, resolved here (rather than spelled by the harness) because this
 * plugin owns its own path. `program` is the stand-in `claude` it drives:
 * `@claude` points `OLAI_CLAUDE` at it, and `@fetch:claude` leaves the variable
 * unset so the harness's stand-in index publishes it as the `claude` harness.
 * `env` turns the harness's `@agent-stored` flag into the stored-sessions env
 * this engine's core reads, and carries the operator's contrary values below.
 *
 * IT ALSO ARMS ONE OF THE FIVE VARIABLES THE ADAPTER READS AS "REMOTE" —
 * `SSH_CONNECTION`, which is set on the SERVER this row starts, and would
 * therefore be inherited by the adapter unless this engine's own registration
 * takes it away (`Adapter.unset`, `../src/server.ts`). The fake adapter mimics
 * that test (`acp-agent.js`: on a remote session it offers only a full-screen
 * login), so a regression in the strip shows up as a sign-in method that is no
 * longer offered rather than as a fact about whatever machine CI happens to
 * run on.
 *
 * `@claude-off` is the one state the harness's three knob positions cannot
 * reach on their own: Claude is the DEFAULT agent, so its adapter is handed to
 * every server unless a scenario says `@no-agent`, and an empty variable with
 * no adapter beside it would be `ADAPTER_GONE` rather than a person switching
 * Claude off. The variant sets `OLAI_CLAUDE` empty in the descriptor's own
 * `env`, over the knob the harness otherwise points at the stub.
 */
import { resolve } from "node:path";
import type { Fake } from "@olai/tests/harness/fake.ts";

/** The tag that means "`OLAI_CLAUDE` is set, and set to nothing". */
export const OFF_VARIANT = "claude-off";

export const fake: Fake = {
  word: "claude",
  program: {
    knob: "OLAI_CLAUDE",
    exe: resolve(import.meta.dirname, "claude"),
    harness: "claude",
  },
  adapter: {
    knob: "KOLU_ACP_AGENT",
    exe: resolve(import.meta.dirname, "claude-agent-acp"),
  },
  variants: [OFF_VARIANT],
  env: ({ stored, variants }): Readonly<Record<string, string>> => ({
    ...(stored ? { OLAI_FAKE_ACP_STORED: "yes" } : {}),
    ...(variants.includes(OFF_VARIANT) ? { OLAI_CLAUDE: "" } : {}),
    SSH_CONNECTION: "10.0.0.1 40222 10.0.0.2 22",
    // THE OPERATOR'S CONTRARY EXPORT, on olai's own environment — the value
    // an operator who WANTED Claude's automatic memory on would have: this
    // engine's `at` sets the switch unconditionally over it, and the fake's
    // `memory` answer proves that merge won — the same rule `agent.ts`'s
    // env-wins test pins. A regression shows up as the fake reporting its
    // memory ON rather than as a fact about CI.
    CLAUDE_CODE_DISABLE_AUTO_MEMORY: "0",
    // ... AND ONE OF THE VARIABLES THAT WOULD OVERRIDE WHERE CLAUDE CODE
    // COMPACTS, set the way a host might: with chat's `auto-compact` on —
    // at a size or at `model-limit` alike — this engine's `compacting` strips
    // it from the spawn, so the fake's `compaction` answer names no override;
    // with it off, nothing is stripped and the fake names this one.
    DISABLE_AUTO_COMPACT: "1",
  }),
};
