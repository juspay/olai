export const TESTID = {
  dictate: "dictate",
  dictateCaption: "dictate-caption",
  dictateDownload: "dictate-download",
  dictateAllow: "dictate-allow",
  prefsDictationWhere: "prefs-dictation-where",
} as const

import type {} from "@olai/ui-primitives/testids.ts"
type OwnedTestIds = typeof TESTID
declare module "@olai/ui-primitives/testids.ts" {
  interface TestIdTables { readonly "plugins/dictation": OwnedTestIds }
}
