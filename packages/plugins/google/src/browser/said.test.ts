/**
 * THE HEADER LINE'S WORDS, as a table: the account and Google refusing a
 * service, worst first.
 */

import { expect, test } from "bun:test"

import { GOOGLE_UNCONNECTED, type Account, type ServerRefusal } from "../wire.ts"
import { googleSaid } from "./said.ts"

const CONNECTED: Account = { ...GOOGLE_UNCONNECTED, status: "connected", address: "alice@olai.example.com", scope: "openid email" }
const REFUSED: ServerRefusal = { service: "Calendar", status: 403, message: "Calendar MCP API has not been used in project olai-example before or it is disabled." }

test("the header line's tone, label and words, worst first", () => {
  const rows: ReadonlyArray<readonly [string, Account, ReadonlyArray<ServerRefusal>, string, string]> = [
    ["connected, nothing refused", CONNECTED, [], "healthy", "Google alice@olai.example.com"],
    ["a refused service", CONNECTED, [REFUSED], "alarm", "Google refused Calendar"],
    ["a fault outranks everything", { ...CONNECTED, status: "fault", reason: "invalid_grant" }, [REFUSED], "alarm", "Google error"],
    ["no account", GOOGLE_UNCONNECTED, [], "quiet", "No Google account"],
  ]
  for (const [what, account, refusals, tone, label] of rows) {
    expect([what, googleSaid(account, refusals).tone, googleSaid(account, refusals).label]).toEqual([what, tone, label])
  }
})

test("the words name Google's own refusal", () => {
  expect(googleSaid(CONNECTED, [REFUSED]).detail)
    .toBe(`Google refused Calendar: ${REFUSED.message}. Connected as alice@olai.example.com`)
})
