/**
 * ANTIGRAVITY CLI'S FAKE DESCRIPTOR — the one fact this plugin contributes to
 * the harness fold. `agy` is found PROBE-style: the harness puts the directory
 * beside this file on `OLAI_AGENT_PATH`, the probe finds the `agy` executable in
 * it, and `@antigravity` is the word a scenario's tags vote for.
 */
import type { Fake } from "@olai/tests/harness/fake.ts";

export const fake: Fake = {
  word: "antigravity",
  searchPath: import.meta.dirname,
  env: ({ on, stored }): Readonly<Record<string, string>> =>
    on && stored ? { OLAI_FAKE_ANTIGRAVITY_STORED: "yes" } : {},
};
