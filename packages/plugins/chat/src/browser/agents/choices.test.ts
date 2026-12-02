/** The three standings, held as a table: which of them a person may pick, and
 *  which says something beside its name (`./choices.ts`). The arm that matters
 *  is `to-fetch` — an engine nothing on this machine has YET, which every
 *  picker must offer rather than grey, because picking it is what downloads
 *  it. */
import { expect, test } from "bun:test"

import type { AgentChoice } from "../../wire.ts"
import { FETCH_NOTE, noteOf, pickable } from "./choices.ts"

const here: AgentChoice = { id: "claude", name: "Claude", standing: "here" }
const toFetch: AgentChoice = { id: "opencode", name: "opencode", standing: "to-fetch" }
const notHere: AgentChoice = {
  id: "codex", name: "Codex", standing: "not-here",
  missing: { name: "codex", where: null, why: "Install Codex to use it here." },
}

test("everything but an absence can be picked, downloads included", () => {
  expect([here, toFetch, notHere].filter(pickable)).toEqual([here, toFetch])
})

test("only a download says anything beside its name, and says the same words everywhere", () => {
  expect(noteOf(toFetch)).toBe(FETCH_NOTE)
  expect(FETCH_NOTE).toBe("downloads on first use")
  expect(noteOf(here)).toBeNull()
  expect(noteOf(notHere)).toBeNull()
})
