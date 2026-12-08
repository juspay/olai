/**
 * A RESTRICTED SEAT IS HANDED NO TOOL SERVER OF ANYBODY ELSE'S.
 *
 * The third of this feature's three rules, and the only one enforced in this
 * package: a conversation opened read-only (`@olai/plugin-api`'s
 * `Conversations.open`) is handed olai's own server, narrowed by its own
 * credential, and nothing this host turns out to be running beside it. A
 * terminal, a CI runner or a browser on somebody else's MCP server is a way to
 * change the world that no rule of this build's reaches, so the honest
 * restriction is not to hand them over.
 *
 * READ PER OPENING, which is the half worth a test of its own: the seat is
 * acquired before the conversation is opened, and the restriction is written
 * just before the chat it is about is started — so a thunk captured at
 * acquisition would open the first conversation unrestricted.
 */
import { expect, test } from "bun:test"
import { Effect } from "effect"
import type { Probe } from "@kolu/acp-client"

import { handedProbes } from "./scoped.ts"

const RUNNING = [{ name: "kolu" }, { name: "odu" }] as unknown as ReadonlyArray<Probe>

test("an ordinary seat is handed whatever this host is running", async () => {
  const handed = handedProbes(() => null, () => Effect.succeed(RUNNING))
  expect(await Effect.runPromise(handed())).toEqual(RUNNING)
})

test("a read-only seat is handed none of them", async () => {
  const handed = handedProbes(() => "dashboard", () => Effect.succeed(RUNNING))
  expect(await Effect.runPromise(handed())).toEqual([])
})

test("the restriction is read when the session is opened, not when the seat is taken", async () => {
  let keeps: string | null = null
  const handed = handedProbes(() => keeps, () => Effect.succeed(RUNNING))
  expect(await Effect.runPromise(handed())).toEqual(RUNNING)
  keeps = "dashboard"
  expect(await Effect.runPromise(handed())).toEqual([])
})
