#!/usr/bin/env bun
/**
 * A tiny ACP agent for the answer check (`../agents/answers.ts`): it answers
 * `initialize`, advertising that it keeps conversations, and nothing else.
 *
 *   `--refuse-list`    answers `session/list` the way Codex and Antigravity CLI
 *                      do on a machine that is not signed in to them:
 *                      `-32000 Authentication required`.
 *   `--where <file>`   writes the directory it was started in to `<file>`, so a
 *                      test can say where the check started it.
 */

import { writeFileSync } from "node:fs"

import { listen, respond, unknownMethod, write } from "./jsonrpc.testlib.ts"

const at = process.argv.indexOf("--where")
if (at !== -1) {
  const file = process.argv[at + 1]
  if (file !== undefined) writeFileSync(file, process.cwd())
}

listen<{ readonly id?: unknown; readonly method?: string }>((message) => {
  switch (message.method) {
    case "initialize":
      respond(message.id, { protocolVersion: 1, agentCapabilities: { sessionCapabilities: { list: {} } } })
      return
    case "session/list":
      if (process.argv.includes("--refuse-list")) {
        write({ jsonrpc: "2.0", id: message.id, error: { code: -32000, message: "Authentication required" } })
        return
      }
      respond(message.id, { sessions: [] })
      return
    default:
      unknownMethod(message)
  }
})
