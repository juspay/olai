/**
 * THE HEADER LINE'S WORDS, as a table: the account, Google refusing a
 * service, and Google's questions waiting, worst first.
 */

import { expect, test } from "bun:test"

import { GOOGLE_UNCONNECTED, type Account, type Question, type ServerRefusal } from "../wire.ts"
import { googleSaid } from "./said.ts"

const CONNECTED: Account = { ...GOOGLE_UNCONNECTED, status: "connected", address: "alice@olai.example.com", scope: "openid email" }
const question = (tool: string, chosen: string | null = null): Question => ({
  id: tool, tool, message: "", question: "Allow?", choices: [{ value: "ALLOW_ONCE", label: "Allow once" }], chosen,
})
const REFUSED: ServerRefusal = { service: "Calendar", status: 403, message: "Calendar MCP API has not been used in project olai-example before or it is disabled." }

test("the header line's tone, label and words, worst first", () => {
  const rows: ReadonlyArray<readonly [string, Account, ReadonlyArray<Question>, ReadonlyArray<ServerRefusal>, string, string]> = [
    ["connected, nothing waiting", CONNECTED, [], [], "healthy", "Google alice@olai.example.com"],
    ["one question", CONNECTED, [question("google_mail_trash")], [], "notice", "Google asks · 1"],
    ["two questions, one already chosen", CONNECTED, [question("google_mail_trash"), question("google_calendar_create"), question("google_calendar_delete", "ALLOW_ONCE")], [], "notice", "Google asks · 2"],
    ["only a chosen question: it waits on the agent, not the person", CONNECTED, [question("google_mail_trash", "ALLOW_ONCE")], [], "healthy", "Google alice@olai.example.com"],
    ["a refused service outranks questions", CONNECTED, [question("google_mail_trash")], [REFUSED], "alarm", "Google refused Calendar"],
    ["a fault outranks everything", { ...CONNECTED, status: "fault", reason: "invalid_grant" }, [question("google_mail_trash")], [REFUSED], "alarm", "Google error"],
    ["no account", GOOGLE_UNCONNECTED, [], [], "quiet", "No Google account"],
  ]
  for (const [what, account, questions, refusals, tone, label] of rows) {
    expect([what, googleSaid(account, questions, refusals).tone, googleSaid(account, questions, refusals).label]).toEqual([what, tone, label])
  }
})

test("the words name the tools asked about once each, and Google's own refusal", () => {
  expect(googleSaid(CONNECTED, [question("google_mail_trash"), question("google_mail_trash")], []).detail)
    .toBe("Google asks you first about google_mail_trash. Connected as alice@olai.example.com")
  expect(googleSaid(CONNECTED, [], [REFUSED]).detail)
    .toBe(`Google refused Calendar: ${REFUSED.message}. Connected as alice@olai.example.com`)
})
