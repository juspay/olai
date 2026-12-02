/**
 * The answer check a fetched copy passes (`./answers.ts`): held to the
 * handshake alone, started where the fetcher says, and saying which request
 * failed when it does.
 */

import { mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { collector } from "@olai/log/testlib"
import { afterEach, beforeEach, expect, test } from "bun:test"
import { Effect } from "effect"

import { QUEUES } from "@kolu/acp-client/testlib"

import { answersHandshake } from "./answers.ts"

const FIXTURE = join(import.meta.dirname, "..", "fixtures", "check-agent.ts")

const run = <A, E>(effect: Effect.Effect<A, E>) =>
  Effect.runPromise(Effect.result(effect).pipe(Effect.provide(collector().layer)))

let where = ""
beforeEach(() => {
  where = realpathSync(mkdtempSync(join(tmpdir(), "olai-answers-")))
})
afterEach(() => {
  rmSync(where, { recursive: true, force: true })
})

const check = (args: ReadonlyArray<string>, command = process.execPath) =>
  answersHandshake({ id: "codex", leg: QUEUES, adapter: { command, args: [...args] }, cwd: where })

test("an agent that shakes hands and refuses `session/list` for want of a sign-in answers", async () => {
  // Codex and Antigravity CLI on a machine not signed in to them: signing in
  // happens in a conversation, so a copy held to that answer could never be
  // started to sign in with.
  const said = await run(check([FIXTURE, "--refuse-list"]))
  expect(said._tag).toBe("Success")
})

test("the check starts the agent in the directory it is given", async () => {
  const file = join(where, "started-in")
  const said = await run(check([FIXTURE, "--where", file]))
  expect(said._tag).toBe("Success")
  expect(readFileSync(file, "utf8")).toBe(where)
})

test("an agent that goes away before its handshake fails, naming the request", async () => {
  const said = await run(check(["-e", "process.exit(1)"]))
  expect(said._tag).toBe("Failure")
  expect(said._tag === "Failure" ? said.failure : "").toContain("`initialize`")
})
