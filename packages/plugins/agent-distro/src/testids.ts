/**
 * THE AGENT-DOWNLOADS FACE'S TEST IDS — this plugin's half of olai's testid
 * table.
 *
 * Names only, and this module imports nothing of this plugin's own: the
 * cucumber suite runs with no browser in it, and an id door that pulled a
 * component would put SolidJS — and, through `./harnesses.ts`, a `nix` child —
 * on the graph of a suite that only wanted a string.
 */

export const TESTID = {
  /**
   * ONE AGENT'S LINE in the plugins panel's row (`./browser/Row.tsx`).
   * `data-harness` is agent-distro's name for the program, which is the only
   * thing that tells two lines apart, and the line's own words carry the
   * version, when the copy arrived and how the last look went.
   */
  distroHarness: "distro-harness",
  /** THE **Look now** BUTTON on that line, one per agent this machine holds a
   *  copy of. Disabled while a download or a look for this agent is running. */
  distroLookNow: "distro-look-now",
  /** HOW THE LAST LOOK ENDED, drawn on the line it belongs to.
   *  `data-outcome` is the kind (`same`, `newer`, `failed`, `refused`,
   *  `replaced`, `broken`) and the words are the sentence a person reads. */
  distroLookOutcome: "distro-look-outcome",
  /** WHY A **Look now** PRESS WAS REFUSED, under the line it was pressed on. */
  distroLookRefused: "distro-look-refused",
} as const

import type {} from "@olai/ui-primitives/testids.ts"
type OwnedTestIds = typeof TESTID
declare module "@olai/ui-primitives/testids.ts" {
  interface TestIdTables { readonly "plugins/agent-distro": OwnedTestIds }
}
