/**
 * THE TERMINAL'S VERB TABLE IS TOLD WHAT THE SERVED FACE IS TOLD about whether
 * a call changes something.
 *
 * `remoteFrom` builds one projection of a row's tools, and `changes(tool)` is
 * the one rule both readers use: the adapter advertises a verb as mutating with
 * it, and a read-only conversation refuses a verb by it. A projection that
 * disagreed would be a write advertised as harmless, or a read refused anyway —
 * so the whole bundle is walked rather than the one verb somebody remembered.
 *
 * The bundle is the registry, which is the one member allowed to name a row, so
 * the test lives here rather than in the terminal plugin: that plugin may not
 * import the registry without closing a cycle.
 */
import { expect, test } from "bun:test"

import type { Tool } from "@olai/ops"
import { changes, remoteFrom } from "olai-plugin-mcp/client"

import { AGENT_SIBLINGS } from "./agent-face.ts"

test("every projected verb's mutates agrees with changes(tool)", () => {
  let verbs = 0
  for (const [key, row] of Object.entries(AGENT_SIBLINGS)) {
    const tools = row.tools as ReadonlyArray<Tool>
    const built = remoteFrom(key, tools)
    for (const tool of tools) {
      verbs += 1
      expect([key, tool.name, built[tool.name]?.mutates]).toEqual([key, tool.name, changes(tool)])
    }
  }
  // NOT VACUOUS: a table that came back empty would satisfy every line above.
  expect(verbs).toBeGreaterThan(20)
})
