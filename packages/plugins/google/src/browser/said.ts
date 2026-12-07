/**
 * WHAT THE HEADER LINE SAYS — the three arms of the account, as words, for the
 * line and the bar's health dot alike (`olai-plugin-layout`'s `BarStatus`), so
 * the two cannot disagree.
 */

import type { BarStatus } from "olai-plugin-layout/slots"

import type { Account } from "../wire.ts"

export const googleSaid = (account: Account): BarStatus => {
  switch (account.status) {
    case "connected":
      return {
        // STILL HEALTHY WHILE A RETRY RUNS: the token in memory is live, so
        // calls still answer. The words carry the trouble.
        tone: account.missing.length > 0 ? "notice" : "healthy",
        label: `Google ${account.address ?? ""}`.trim(),
        detail: [
          `Connected as ${account.address ?? "an unknown address"}`,
          account.missing.length > 0 ? "Google did not grant every permission olai asked for." : "",
          account.retrying ? (account.reason ?? "Retrying sign-in…") : "",
        ].filter(Boolean).join(". "),
      }
    case "absent":
      return {
        tone: "quiet",
        label: "No Google account",
        detail: account.reason ?? "No Google account connected",
      }
    case "fault":
      return {
        tone: "alarm",
        label: "Google error",
        detail: `${account.reason ?? "Google isn't working and gave no reason."}${account.retrying ? " Retrying…" : ""}`,
      }
  }
}
