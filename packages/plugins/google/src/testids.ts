/**
 * THE GOOGLE FACES' TEST IDS — this plugin's half of olai's testid table.
 *
 * Names only, and this module imports nothing: `packages/tests` runs under a
 * cucumber process with no browser in it, and an id door that pulled a
 * component would put SolidJS on the graph of a suite that only wanted a string.
 */

export const TESTID = {
  /** THE HEADER LINE: `data-google` is `absent` / `connected` / `fault`, and
   *  `data-address` the connected address. */
  google: "google",
  /** THE PLUGINS LINE'S OWN FACE: `data-google-row` is the account's status,
   *  `data-google-missing` the permissions Google did not grant, space-separated. */
  googleRow: "google-row",
  /** A button on that line: `data-google-action` is `connect` or `disconnect`. */
  googleAction: "google-action",
  /** The sentence a press came back with. */
  googleRefused: "google-refused",
  /** The redirect address to register with Google (`data-google-redirect`). */
  googleRedirect: "google-redirect",
} as const

import type {} from "@olai/ui-primitives/testids.ts"
type OwnedTestIds = typeof TESTID
declare module "@olai/ui-primitives/testids.ts" {
  interface TestIdTables { readonly "plugins/google": OwnedTestIds }
}
