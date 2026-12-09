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
import type { ReadOnly, Restricted } from "@olai/plugin-api/services"
import { bespokeFrom, type Served } from "./tools.ts"

const NOTHING = Schema.Struct({})

/** One row's two verbs: one that changes something, one that reads. */
const CHANGES: Tool = calls("archive", "Archive", "Archive a thread", NOTHING, true, () => Effect.succeed({}))
const READS: Tool = read("inbox", "Inbox", "List the inbox", NOTHING, NOTHING, () => Effect.succeed({}))

/** A face with no row behind it: the bundle is empty, so a call this rule lets
 *  through refuses one step later, in the capability's own words. `listed`
 *  is the lists on Now: which of a row's tools one names. */
const served = (
  readOnly: () => Restricted | null,
  listed?: (owner: string, tool: string) => boolean,
  acted?: (owner: string, tool: string) => boolean,
): Served => ({
  login: () => null,
  root: "/notes",
  vintage: Effect.succeed(undefined),
  doorAt: () => ({ clients: {} } as unknown as RootedSurfaceClients),
  readOnly,
  ...(listed === undefined ? {} : { listed }),
  ...(acted === undefined ? {} : { acted }),
  callerAt: () => null,
  record: () => Effect.succeed({} as never),
  push: Effect.succeed({} as never),
})

/** What the call said, however it ended. A call this rule lets through reaches
 *  a bundle with no row in it and DIES there — which is the discrimination
 *  these cases want: the read-only refusal, or anything else. */
const called = async (
  owner: string,
  tool: Tool,
  readOnly: () => Restricted | null,
  listed?: (owner: string, tool: string) => boolean,
  acted?: (owner: string, tool: string) => boolean,
) => {
  const table = bespokeFrom(owner, [tool], () => [], served(readOnly, listed, acted))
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
const held = (rule: ReadOnly, person = false): Restricted => ({ rule, person })
const RESTRICTED = () => held({ keeps: "dashboard" })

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

/** THE CONVERSATION THAT READS ONLY THE LISTS (`reads: "lists"`): besides the
 *  keeping plugin's tools, the directory's reads answer, and the read tools a
 *  list on Now names. */
const LISTS = (): Restricted => held({ keeps: "dashboard", reads: "lists" })
/** The directory's own WRITE, as `@olai/ops` declares one: its rule is the
 *  vault's ticket, not this face. Constructed here because the builder needs a
 *  request schema, and what is under test is the decision before the bundle. */
const WRITES = { name: "done", title: "Done", description: "Mark a row done", schema: NOTHING, kind: "write", fixed: { op: "done" } } as unknown as Tool
/** Another row's tool that says it changes nothing, and another. */
const LOOKS: Tool = calls("inbox", "Inbox", "List the inbox", NOTHING, false, () => Effect.succeed({}))
const DRAFTS: Tool = calls("drafts", "Drafts", "List the drafts", NOTHING, false, () => Effect.succeed({}))
/** The lists on Now, as core's table holds them, set by each test: pairs of
 *  a row and a tool one of its lists names. */
let named: ReadonlyArray<readonly [string, string]> = []
const LISTED = (owner: string, tool: string) => named.some(([one, name]) => one === owner && name === tool)

test("reading only the lists, a read tool a list names answers", async () => {
  named = [["letters", "inbox"]]
  expect(await called("letters", LOOKS, LISTS, LISTED)).not.toContain("read-only")
})

test("...and a read tool of the same plugin that no list names is refused in words", async () => {
  named = [["letters", "inbox"]]
  const said = await called("letters", DRAFTS, LISTS, LISTED)
  expect(said).toContain("`letters_drafts` was refused (read-only)")
  expect(said).toContain("reads the directory olai serves, what it was handed, and the read tools the lists on Now name, and nothing else of another plugin's")
})

test("...and a named tool that changes something is refused", async () => {
  named = [["letters", "archive"]]
  expect(await called("letters", CHANGES, LISTS, LISTED)).toContain("`letters_archive` was refused (read-only)")
})

test("...and a tool named by another plugin's list is refused", async () => {
  named = [["post", "inbox"]]
  expect(await called("letters", LOOKS, LISTS, LISTED)).toContain("`letters_inbox` was refused (read-only)")
})

test("...and with the list withdrawn the tool is refused again: the table is asked on every call", async () => {
  named = [["letters", "inbox"]]
  expect(await called("letters", LOOKS, LISTS, LISTED)).not.toContain("read-only")
  named = []
  expect(await called("letters", LOOKS, LISTS, LISTED)).toContain("`letters_inbox` was refused (read-only)")
  expect(await called("letters", LOOKS, LISTS)).toContain("`letters_inbox` was refused (read-only)")
})

test("...while a read of the directory answers, and the keeping plugin's tools answer, changing or not", async () => {
  named = []
  expect(await called("outlines", READS, LISTS, LISTED)).not.toContain("read-only")
  expect(await called("dashboard", CHANGES, LISTS, LISTED)).not.toContain("read-only")
  expect(await called("dashboard", LOOKS, LISTS, LISTED)).not.toContain("read-only")
})

test("without the word, the same tool answers as it does today", async () => {
  expect(await called("letters", LOOKS, RESTRICTED)).not.toContain("read-only")
})

/** THE TURN THE PERSON OPENED (`@olai/plugin-api`'s `Restricted`): the
 *  directory's write door is the ticket's (`./tickets.test.ts`), and what this
 *  face adds is the tools a list names in its `acts`. An update's turn is a
 *  plugin's, so the same tool is refused there. */
const MINE = (): Restricted => held({ keeps: "dashboard", reads: "lists" }, true)
/** The lists on Now, as core's table holds them: `tools` are what an update may
 *  read, `acts` what a person's own turn may also call. */
let things: ReadonlyArray<{ readonly owner: string; readonly tool: string; readonly act: boolean }> = []
const NAMED = (act: boolean) => (owner: string, tool: string) =>
  things.some((one) => one.owner === owner && one.tool === tool && one.act === act)

test("a tool a list names in acts answers in the person's own turn", async () => {
  things = [{ owner: "letters", tool: "archive", act: true }, { owner: "letters", tool: "inbox", act: true }]
  expect(await called("letters", CHANGES, MINE, undefined, NAMED(true))).not.toContain("read-only")
  expect(await called("letters", LOOKS, MINE, undefined, NAMED(true))).not.toContain("read-only")
})

test("...and is refused in an update's turn, which carries no person and no acts", async () => {
  things = [{ owner: "letters", tool: "archive", act: true }]
  expect(await called("letters", CHANGES, LISTS, undefined, NAMED(true))).toContain("`letters_archive` was refused (read-only)")
  // ...even when the same name is read off as an act: the turn is not the
  // person's, so the table is not asked to widen anything.
  expect(await called("letters", LOOKS, LISTS, undefined, NAMED(true))).toContain("`letters_inbox` was refused (read-only)")
})

test("...and a tool another plugin's list names in acts is refused", async () => {
  things = [{ owner: "post", tool: "archive", act: true }]
  expect(await called("letters", CHANGES, MINE, undefined, NAMED(true))).toContain("`letters_archive` was refused (read-only)")
})

test("...and with the list withdrawn, acts is gone too: the table is asked on every call", async () => {
  things = [{ owner: "letters", tool: "archive", act: true }]
  expect(await called("letters", CHANGES, MINE, undefined, NAMED(true))).not.toContain("read-only")
  things = []
  expect(await called("letters", CHANGES, MINE, undefined, NAMED(true))).toContain("`letters_archive` was refused (read-only)")
})

test("a plain keeps chat is unchanged by open: the keeping row's tools answer, another's change does not", async () => {
  const KEEPS = (): Restricted => held({ keeps: "dashboard" }, true)
  expect(await called("dashboard", CHANGES, KEEPS)).not.toContain("read-only")
  expect(await called("letters", CHANGES, KEEPS)).toContain("`letters_archive` was refused (read-only)")
})

test("the directory's own write goes to the directory's write door in the person's turn", async () => {
  // Open: the ops layer's gate is where it is answered, so this face must not
  // refuse it. (With a closed ticket the write is refused there, not here.)
  expect(await called("outlines", WRITES, MINE)).not.toContain("read-only")
  // ...and in an update's turn the face keeps its rule, so nothing reaches a door
  // an update could open.
  expect(await called("outlines", WRITES, LISTS)).toContain("`outlines_done` was refused (read-only)")
})

test("a lists chat says what is true of the turn it is in", async () => {
  // A turn olai started: the door names it, and points at the turn that may.
  const inUpdate = await called("letters", CHANGES, LISTS)
  expect(inUpdate).toContain("`letters_archive` was refused (read-only): olai started this turn")
  expect(inUpdate).toContain("A change the person asks for is made in the turn their own message starts.")
  // The person's own, and a tool no list names: the door names the tool.
  const mine = await called("letters", CHANGES, MINE)
  expect(mine).toContain("in this conversation the person's own turn may change the directory")
  expect(mine).toContain("`letters_archive` is not one of them.")
  // A plain keeps chat keeps today's sentence, whatever the turn.
  const plain = await called("letters", CHANGES, () => held({ keeps: "dashboard" }, true))
  expect(plain).toContain("this conversation reads and changes nothing. Only `dashboard`'s own tools")
})

test("a plain read-only chat stays closed in the person's turn, for a write kind too", async () => {
  const PLAIN = (): Restricted => held({ keeps: "dashboard" }, true)
  expect(await called("outlines", WRITES, PLAIN)).toContain("`outlines_done` was refused (read-only)")
  expect(await called("dashboard", WRITES, PLAIN)).not.toContain("read-only")
})
