import { QUEUES } from "@kolu/acp-client/testlib"
import { expect, test } from "bun:test"

import type { Installed } from "./agents/roster.ts"
import { ownServerFor } from "./chat.ts"

const row = (toolNames?: Installed["toolNames"]): Installed => ({
  id: "antigravity",
  name: "Antigravity CLI",
  adapter: { command: "agy", args: ["acp", "--process-per-session"] },
  leg: QUEUES,
  prompt: { kind: "first-turn" },
  ...(toolNames === undefined ? {} : { toolNames }),
})

const OWN = {
  name: "olai",
  url: "http://127.0.0.1:7714/mcp",
  jointless: "http://127.0.0.1:7714/mcp/jointless",
  token: "a-token",
}

test("an engine that asks for jointless names is handed the jointless address", () => {
  expect(ownServerFor(row("jointless"), OWN)).toEqual({
    kind: "http",
    name: "olai",
    url: OWN.jointless,
    headers: { Authorization: "Bearer a-token" },
  })
})

test("an engine that says nothing is handed the ordinary address", () => {
  expect(ownServerFor(row(), OWN).url).toBe(OWN.url)
})
