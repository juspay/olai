/**
 * THE GOOGLE FACES' TEST IDS — this plugin's half of olai's testid table.
 *
 * Names only, and this module imports nothing: `packages/tests` runs under a
 * cucumber process with no browser in it, and an id door that pulled a
 * component would put SolidJS on the graph of a suite that only wanted a string.
 */

export const TESTID = {
  /** THE STORY LINE under a tool call: `data-google-story` is olai's tool word
   *  (`calendar_events`) or `refused`. */
  googleStory: "google-story",
  /** THE HEADER LINE: `data-google` is `absent` / `connected` / `fault`, and
   *  `data-address` the connected address. */
  google: "google",
  /** THE PLUGINS LINE'S OWN FACE: `data-google-row` is the account's status,
   *  `data-google-missing` the permissions Google did not grant, space-separated. */
  googleRow: "google-row",
  /** A button on that line: `data-google-action` is `connect` or `disconnect`. */
  googleAction: "google-action",
  /** THE HEADER LINE'S OWN PANEL, opened from it while Google asks or refuses. */
  googlePanel: "google-panel",
  /** The sentence a press came back with. */
  googleRefused: "google-refused",
  /** GOOGLE REFUSED A SERVICE, in Google's own words: `data-google-service` is
   *  the service by its readable name (`Calendar`). */
  googleServiceRefused: "google-service-refused",
  /** The redirect address to register with Google (`data-google-redirect`). */
  googleRedirect: "google-redirect",
  /** ONE OF GOOGLE'S QUESTIONS on the line: `data-google-tool` is olai's tool
   *  name, `data-google-chosen` the choice made, or absent. */
  googleQuestion: "google-question",
  /** A button for one of Google's choices: `data-google-choice` is Google's
   *  identifier, the text Google's own words. */
  googleChoice: "google-choice",
  /** olai's own sentence under a question whose choices it narrowed. */
  googleNarrowed: "google-narrowed",
  /** A conversation's **Alert on new mail** switch: `aria-checked` says whether it is on. */
  googleWakeSwitch: "google-wake-switch",
  /** **Withdraw**, under a choice made and not yet carried to Google. */
  googleWithdraw: "google-withdraw",
  /** **Dismiss**, on every waiting question: removes it and sends nothing. */
  googleDismiss: "google-dismiss",
} as const

import type {} from "@olai/ui-primitives/testids.ts"
type OwnedTestIds = typeof TESTID
declare module "@olai/ui-primitives/testids.ts" {
  interface TestIdTables { readonly "plugins/google": OwnedTestIds }
}
