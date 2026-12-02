/**
 * OPENCODE'S FAKE DESCRIPTOR — the one fact this plugin contributes to the
 * harness fold (section 13.3). olai runs the `opencode` agent-distro downloads,
 * or the one `OLAI_OPENCODE` names, and looks on no `PATH` at all — so the
 * descriptor's `program` is this engine's whole half of the fold: the knob, the
 * scripted executable beside this file, and `opencode`, the name agent-distro
 * publishes that program under. `@opencode` points the knob at the fake;
 * `@fetch:opencode` leaves it unset, so the harness's stand-in index is what
 * answers.
 */
import { resolve } from "node:path";
import type { Fake } from "@olai/tests/harness/fake.ts";

export const fake: Fake = {
  word: "opencode",
  program: {
    knob: "OLAI_OPENCODE",
    exe: resolve(import.meta.dirname, "opencode"),
    harness: "opencode",
  },
  env: ({ on, stored }): Readonly<Record<string, string>> =>
    on && stored ? { OLAI_FAKE_OPENCODE_STORED: "yes" } : {},
};
