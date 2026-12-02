/**
 * ANTIGRAVITY CLI'S FAKE DESCRIPTOR — the one fact this plugin contributes to
 * the harness fold. olai runs the `agy` agent-distro downloads, or the one
 * `OLAI_AGY` names, and looks on no `PATH` at all: `program` is the knob, the
 * scripted executable beside this file, and `agy`, the name agent-distro
 * publishes that program under. `@antigravity` points the knob at the fake.
 */
import { resolve } from "node:path";
import type { Fake } from "@olai/tests/harness/fake.ts";

export const fake: Fake = {
  word: "antigravity",
  program: {
    knob: "OLAI_AGY",
    exe: resolve(import.meta.dirname, "agy"),
    harness: "agy",
  },
  env: ({ on, stored }): Readonly<Record<string, string>> =>
    on && stored ? { OLAI_FAKE_ANTIGRAVITY_STORED: "yes" } : {},
};
