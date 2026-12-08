/**
 * WHAT THE HEADER LINE SAYS — the account and Google's refusals of a service,
 * as words, for the line and the bar's health dot alike
 * (`olai-plugin-layout`'s `BarStatus`), so the two cannot disagree.
 *
 * The worst comes first: an account Google stopped accepting, then a service
 * Google refuses, then a permission not granted. The dot wears the tone and
 * its name and tip say these words.
 */

import type { BarStatus } from "olai-plugin-layout/slots"

import type { Account, ServerRefusal } from "../wire.ts"

/** The services Google refuses, as the dot's label and the Plugins row both say them. */
export const refusedLabel = (refusals: ReadonlyArray<ServerRefusal>): string => `Google refused ${refusals.map((refusal) => refusal.service).join(", ")}`

export const googleSaid = (account: Account, refusals: ReadonlyArray<ServerRefusal>): BarStatus => {
  switch (account.status) {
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
    case "connected": {
      const connected = [
        `Connected as ${account.address ?? "an unknown address"}`,
        account.missing.length > 0 ? "Google did not grant every permission olai asked for." : "",
        account.retrying ? (account.reason ?? "Retrying sign-in…") : "",
      ].filter(Boolean).join(". ")
      if (refusals.length > 0) {
        return {
          tone: "alarm",
          label: refusedLabel(refusals),
          detail: [...refusals.map((refusal) => `Google refused ${refusal.service}: ${refusal.message}`), connected].join(". "),
        }
      }
      return {
        // STILL HEALTHY WHILE A RETRY RUNS: the token in memory is live, so
        // calls still answer. The words carry the trouble.
        tone: account.missing.length > 0 ? "notice" : "healthy",
        label: `Google ${account.address ?? ""}`.trim(),
        detail: connected,
      }
    }
  }
}
