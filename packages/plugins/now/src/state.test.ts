/** THE AGENT LINE'S STATE: one answer for the page's line and for a reader outside. */
import { expect, test } from "bun:test"

import { stateOf } from "./state.ts"
import { NOTHING_READ, type Now } from "./wire.ts"

const ENGINES = [{ id: "claude", name: "Claude Code" }]
const AGENT = { engine: "claude", name: "Claude Code" }
const RUNNING = { at: "2026-08-12T09:10:00Z", count: 6 }

const stateWith = (fields: Partial<Now>): string => stateOf({ ...NOTHING_READ, engines: ENGINES, ...fields })

test("each state of the agent line", () => {
  expect(stateWith({})).toBe("pick")
  expect(stateWith({ reading: "2026-08-12T09:00:00Z" })).toBe("reading")
  expect(stateWith({ agent: AGENT, updated: { widgets: [], at: "2026-08-12T09:12:00Z", count: 3 } })).toBe("updated")
  expect(stateWith({ agent: AGENT, updating: RUNNING })).toBe("updating")
  expect(stateWith({ agent: AGENT, failed: { at: "2026-08-12T09:18:00Z", said: "no widget" } })).toBe("failed")
})

test("engines empty wins over a picked agent", () => {
  expect(stateWith({ engines: [], agent: AGENT, updated: { widgets: [], at: "2026-08-12T09:12:00Z", count: 3 } })).toBe("no-agent")
})

test("updating wins over reading", () => {
  expect(stateWith({ agent: AGENT, reading: "2026-08-12T09:00:00Z", updating: RUNNING })).toBe("updating")
  // A press that is reading while it picks the first agent reads as such.
  expect(stateWith({ reading: "2026-08-12T09:00:00Z" })).toBe("reading")
})
