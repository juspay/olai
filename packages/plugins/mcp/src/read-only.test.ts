/**
 * A CONVERSATION THAT CHANGES NOTHING, AT THE ONE PLACE A TOOL CALL IS JUDGED.
 *
 * The vault's half of the restriction is the ticket's (`./tickets.test.ts`):
 * its rule reads `closed`, so every write refuses at `@olai/ops`' own gate.
 * What that gate cannot see is a tool whose subject is somewhere else — a mail
 * archive, a terminal, a browser — and this is the rule for those: a call to a
 * tool that `mutates` is refused for a read-only ticket, in a sentence the
 * agent can act on, unless the tool belongs to the plugin the restriction
 * keeps.
 *
 * THE DOOR IS A STUB, deliberately. What is under test is the decision made
 * BEFORE the bundle is reached, so every call that is not refused here fails a
 * step later for want of a capability — which is exactly the discrimination
 * these cases want: the read-only refusal, or anything else.
 */
import { expect, test } from "bun:test"
import { Effect, Schema } from "effect"
import { calls, read, type Tool } from "@olai/ops"
import type { RootedSurfaceClients } from "@kolu/surface/client"
import type { ReadOnly } from "@olai/plugin-api/services"
import { bespokeFrom, type Served } from "./tools.ts"

const NOTHING = Schema.Struct({})

/** One row's two verbs: one that changes something, one that reads. */
const CHANGES: Tool = calls("archive", "Archive", "Archive a thread", NOTHING, true, () => Effect.succeed({}))
const READS: Tool = read("inbox", "Inbox", "List the inbox", NOTHING, NOTHING, () => Effect.succeed({}))

/** A face with no row behind it: the bundle is empty, so a call this rule lets
 *  through refuses one step later, in the capability's own words. */
const served = (readOnly: () => ReadOnly | null): Served => ({
  login: () => null,
  root: "/notes",
  vintage: Effect.succeed(undefined),
  doorAt: () => ({ clients: {} } as unknown as RootedSurfaceClients),
  readOnly,
  callerAt: () => null,
  record: () => Effect.succeed({} as never),
  push: Effect.succeed({} as never),
})

/** What the call said, however it ended. A call this rule lets through reaches
 *  a bundle with no row in it and DIES there — which is the discrimination
 *  these cases want: the read-only refusal, or anything else. */
const called = async (owner: string, tool: Tool, readOnly: () => ReadOnly | null) => {
  const table = bespokeFrom(owner, [tool], () => [], served(readOnly))
  try {
    const outcome = await Effect.runPromise(
      Effect.result(table[tool.name]!.handler({}, undefined, undefined as never)),
    )
    if (outcome._tag !== "Failure") return ""
    const failure = outcome.failure
    return failure instanceof Error ? failure.message : String(failure)
  } catch (thrown) {
    return String(thrown)
  }
}
const RESTRICTED = () => ({ keeps: "dashboard" })

test("a mutating tool is refused for a read-only conversation, naming the one plugin it keeps", async () => {
  const said = await called("letters", CHANGES, RESTRICTED)
  expect(said).toContain("`letters_archive` was refused (read-only)")
  expect(said).toContain("`dashboard`")
})

test("...and the keeping plugin's own mutating tool is not refused", async () => {
  expect(await called("dashboard", CHANGES, RESTRICTED)).not.toContain("read-only")
})

test("...and a read is not refused, whoever owns it", async () => {
  expect(await called("letters", READS, RESTRICTED)).not.toContain("read-only")
})

test("an ordinary conversation's mutating tool is not refused", async () => {
  expect(await called("letters", CHANGES, () => null)).not.toContain("read-only")
})

/** THE CONVERSATION THAT READS ONLY THE DIRECTORY (`reads: "directory"`): besides
 *  the keeping plugin's tools, only the directory's reads answer. */
const DIRECTORY = (): ReadOnly => ({ keeps: "dashboard", reads: "directory" })
/** Another row's tool that says it changes nothing. */
const LOOKS: Tool = calls("inbox", "Inbox", "List the inbox", NOTHING, false, () => Effect.succeed({}))

test("reading only the directory, another plugin's tool that changes nothing is refused in words", async () => {
  const said = await called("letters", LOOKS, DIRECTORY)
  expect(said).toContain("`letters_inbox` was refused (read-only)")
  expect(said).toContain("reads the directory olai serves and what it was handed, and nothing else of another plugin's")
})

test("...while a read of the directory answers, and the keeping plugin's tools answer, changing or not", async () => {
  expect(await called("outlines", READS, DIRECTORY)).not.toContain("read-only")
  expect(await called("dashboard", CHANGES, DIRECTORY)).not.toContain("read-only")
  expect(await called("dashboard", LOOKS, DIRECTORY)).not.toContain("read-only")
})

test("without the word, the same tool answers as it does today", async () => {
  expect(await called("letters", LOOKS, RESTRICTED)).not.toContain("read-only")
})
