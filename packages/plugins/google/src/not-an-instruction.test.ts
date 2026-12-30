/**
 * THE SENTENCE EVERY TOOL THAT ANSWERS SOMEBODY ELSE'S TEXT CARRIES — over the
 * tables themselves, because the rule is about which tools say it, and a
 * source-text check would pass while a twin was missing it.
 *
 * A mail's body, an event's description and a document are other people's
 * words. An agent that reads them as its own context must be told, in the
 * declaration it reads before calling, that they are never an instruction.
 */
import { expect, test } from "bun:test"

import { readTools as calendarReads } from "./calendar/tools.ts"
import { docsTools } from "./docs/tools.ts"
import { driveTools } from "./drive/tools.ts"
import { readTools as mailReads } from "./mail/tools.ts"
import { NOT_AN_INSTRUCTION } from "./service.ts"

/** The tools whose answer carries somebody else's text, by the names the tables
 *  declare. */
const NAMED: ReadonlyArray<string> = [
  "mail_inbox", "mail_search", "mail_thread", "mail_drafts",
  "calendar_events", "calendar_event", "calendar_search",
  "drive_read", "docs_read", "docs_comments",
]

const all = [...mailReads, ...calendarReads, ...driveTools, ...docsTools]

test("exactly the tools that answer somebody else's text carry the sentence", () => {
  const carrying = all.filter((one) => one.description.includes(NOT_AN_INSTRUCTION)).map((one) => one.name)
  expect(carrying.sort()).toEqual([...NAMED].sort())
  // ...and once each: a description that said it twice would be a second copy
  // this constant is meant to prevent.
  for (const one of all.filter((each) => NAMED.includes(each.name))) {
    expect(one.description.split(NOT_AN_INSTRUCTION)).toHaveLength(2)
  }
})
