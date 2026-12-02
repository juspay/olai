/**
 * OMP'S FAKE DESCRIPTOR — the one fact this plugin contributes to the harness
 * fold (section 13.3). Oh My Pi is reached exactly the way opencode is: olai
 * runs the `omp` agent-distro downloads, or the one `OLAI_OMP` names, and looks
 * on no `PATH` at all. So `program` is this engine's whole half of the fold —
 * the knob, the scripted executable beside this file, and `omp`, the name
 * agent-distro publishes that program under. `@omp` points the knob at the
 * fake; `@fetch:omp` leaves it unset, so the harness's stand-in index answers.
 */
import { resolve } from "node:path";
import type { Fake } from "@olai/tests/harness/fake.ts";

export const fake: Fake = {
  word: "omp",
  program: {
    knob: "OLAI_OMP",
    exe: resolve(import.meta.dirname, "omp"),
    harness: "omp",
  },
  env: ({ on, stored }): Readonly<Record<string, string>> =>
    on && stored ? { OLAI_FAKE_OMP_STORED: "yes" } : {},
};
