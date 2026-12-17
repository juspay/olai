/** Test ids the Now plugin's browser half draws. */
export const TESTID = {
  /** The page itself, under the pane chrome navigation hosts it in. */
  nowPage: "now-page",
  /** The day beside the heading. */
  nowDay: "now-day",
  /** One line under **Also waiting**; `data-line-id` is its list, `data-mark` its mark. */
  nowLine: "now-line",
  /** A line's quieter words. */
  nowLineDetail: "now-line-detail",
  /** A source's part on the page. */
  nowPart: "now-part",
  /** The agent's line under the heading; `data-state` is `no-agent`, `pick`,
   *  `reading`, `updating`, `failed` or `updated`. */
  nowAgentLine: "now-agent-line",
  nowAgentPick: "now-agent-pick",
  nowAgentName: "now-agent-name",
  nowUpdate: "now-update",
  nowStanding: "now-standing",
  nowRefresh: "now-refresh",
  nowEvery: "now-every",
  nowOpenPlugins: "now-open-plugins",
  nowRefused: "now-refused",
  /** The frame's section of counts, now **Quiet counts**. */
  nowAlso: "now-also",
  /** The **Needs you** block, drawn from the focus and list widgets' lines. */
  nowNeeds: "now-needs",
  /** One line under **Needs you**; `data-line-id` is its run id. */
  nowNeed: "now-need",
  /** THE CHAT CARD, where chat's `now.chat` seat draws the conversation that
   *  updates the page. Absent with chat off, with no agent picked, and with no
   *  chat for the note. */
  nowChat: "now-chat",
} as const

export type TestId = (typeof TESTID)[keyof typeof TESTID]

import type {} from "@olai/ui-primitives/testids.ts"
type OwnedTestIds = typeof TESTID
declare module "@olai/ui-primitives/testids.ts" {
  interface TestIdTables { readonly "plugins/now": OwnedTestIds }
}
