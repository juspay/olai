/** Test ids the Now plugin's browser half draws. */
export const TESTID = {
  /** The page itself, under the pane chrome navigation hosts it in. */
  nowPage: "now-page",
  /** The day beside the heading. */
  nowDay: "now-day",
  /** One source's plain list; `data-plugin` names the plugin that handed it in. */
  nowSource: "now-source",
  /** One line; `data-line-id` is its id within its source, `data-tone` its mark. */
  nowLine: "now-line",
  /** A line's quieter words. */
  nowLineDetail: "now-line-detail",
  /** A plain list's last line. */
  nowRest: "now-rest",
  /** The sidebar's entry, and its icon on the rail. */
  nowLink: "now-link",
  nowRail: "now-rail",
} as const

export type TestId = (typeof TESTID)[keyof typeof TESTID]

import type {} from "@olai/ui-primitives/testids.ts"
type OwnedTestIds = typeof TESTID
declare module "@olai/ui-primitives/testids.ts" {
  interface TestIdTables { readonly "plugins/dashboard": OwnedTestIds }
}
