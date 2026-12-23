/**
 * THE STANDING PLUGIN'S TEST IDENTIFIERS — what a scenario finds on a row.
 *
 * The row menu's entries are core's (`standing:turn-on`, `standing:pause`,
 * `standing:run-now`, outlines composing the plugin's name with its verb).
 */
export const TESTID = {
  /** The chip beside an instruction's title; `data-state` is `invalid`,
   *  `unrecorded`, `off`, `elsewhere`, `chat-off`, `on`, `starting`,
   *  `running` or `waiting`. */
  standingChip: "standing-chip",
} as const

export type TestId = (typeof TESTID)[keyof typeof TESTID]

import type {} from "@olai/ui-primitives/testids.ts"
type OwnedTestIds = typeof TESTID
declare module "@olai/ui-primitives/testids.ts" {
  interface TestIdTables { readonly "plugins/standing": OwnedTestIds }
}
