import { UsageFailure } from "@olai/format"
/**
 * THE TWO GESTURES THAT BIND A NODE TO A CONVERSATION — the orders, and the one
 * refusal.
 *
 * ## Where these came from and what changed
 *
 * They were `@olai/server`'s `runtime.test.ts`, driven through a bound surface
 * against a real store: the case pressed `surface/chat/assignSession` and then
 * read the `.olai` file off the disk. Both halves of that were the composition
 * root's while the composition root composed the gesture — and it does not, any
 * more. What survives is every claim, held one layer in: the ORDER, the
 * lineage, and the refusal.
 *
 * The property write is a door now ({@link ../../../plugin-api/src/services.ts}'s
 * `Ops.prop`), so the durable half is a recorded call rather than a file read.
 * That is not a weaker claim about ordering — the cases below assert what was
 * written AND that nothing was written where the gesture refused, which is what
 * the disk read was there to say.
 */

import { expect, test } from "bun:test"
import { Effect } from "effect"

import { CHAT_OFF } from "../wire/members.ts"
import { READ_ONLY_TYPE, SESSION_TYPE } from "../kinds.ts"
import type { Chat } from "../scoped.ts"
import { closeAgent, type Binding, NO_SLEEP_ON_A_NOTE, retie, setSleeping, startAgentSession } from "./binding.ts"

/** Every member no gesture here reaches. A DEATH rather than a refusal: a case
 *  that called one would be asking about something this module does not own,
 *  and a refusal it could catch would let it. */
const elsewhere = Effect.die(new Error("this stub chat opens conversations and nothing else"))

/**
 * A CHAT THAT DOES NOTHING BUT OPEN CONVERSATIONS.
 *
 * `opens` is the ids `newSession` and `startAgentSession` walk through, in
 * order — which is how a real agent answers: the verb hands back nothing and the
 * STATE is where every reader learns which conversation appeared.
 */
const chatOpening = (opens: ReadonlyArray<string>): {
  readonly chat: Chat
  readonly replaced: ReadonlyArray<
    { readonly agent: string; readonly session: string; readonly by: { readonly agent: string; readonly session: string } }
  >
} => {
  const replaced: Array<
    { readonly agent: string; readonly session: string; readonly by: { readonly agent: string; readonly session: string } }
  > = []
  let at = -1
  const chat = {
    entries: () => new Map(),
    state: () => ({
      ...CHAT_OFF,
      session: at < 0 || opens[at] === undefined
        ? null
        : { id: opens[at] as string, title: null, updatedAt: null },
    }),
    live: () => new Map(),
    overheard: () => [],
    replaced: (to: { readonly agent: string; readonly session: string }, by: { readonly agent: string; readonly session: string }) =>
      Effect.sync(() => void replaced.push({ ...to, by })),
    reread: () => {},
    send: () => elsewhere,
    attach: () => elsewhere,
    resend: () => elsewhere,
    cancel: elsewhere,
    newSession: () => Effect.sync(() => void (at += 1)),
    startAgentSession: (_node: string, agent: string, committed?: (to: { agent: string; session: string }) => Effect.Effect<void, import("@olai/format").OpFailure>) => Effect.gen(function*() {
      at += 1
      const session = opens[at]
      if (session === undefined || session === null) return yield* new UsageFailure({ reason: `${agent} opened no conversation to bind to this node` })
      if (committed !== undefined) yield* committed({ agent, session })
      return { agent, session }
    }),
    chooseAgent: () => elsewhere,
    loadSession: () => elsewhere,
    reopen: elsewhere,
    sessions: elsewhere,
    answer: () => elsewhere,
    recordRefusal: () => Effect.void,
    scope: () => elsewhere,
    start: Effect.void,
    stop: Effect.void,
    doorFor: () => ({ scopes: () => [], deliver: () => elsewhere }),
    faults: () => elsewhere,
  } as unknown as Chat
  return { chat, replaced }
}

/** The readings a binding reaches, as recorders: what the vault says this item
 *  is tied to, what the WRITE landed, what the REMOVE took off, and — for a
 *  NOTE — the text the gate holds and the documents that were written. */
const binding = (
  bound: { readonly engine: string; readonly session: string | null; readonly title: string } | null,
  notes: Record<string, string> = {},
): Binding & {
  readonly wrote: ReadonlyArray<{ node: string; value: string }>
  readonly removed: ReadonlyArray<string>
  readonly marked: ReadonlyArray<{ node: string; value: string }>
  readonly docs: ReadonlyArray<{ path: string; text: string; was: string }>
  readonly restricted: ReadonlyArray<{ node: string; value: string }>
} => {
  const wrote: Array<{ node: string; value: string }> = []
  const removed: Array<string> = []
  const marked: Array<{ node: string; value: string }> = []
  const docs: Array<{ path: string; text: string; was: string }> = []
  const restricted: Array<{ node: string; value: string }> = []
  return {
    wrote,
    removed,
    marked,
    docs,
    restricted,
    boundAt: () => bound,
    // The key the roster would resolve on a vault that has declared nothing —
    // the word this kind claims (`../kinds.ts`). It is spent by the refusal
    // below, by the note writer, and by nothing else.
    key: () => SESSION_TYPE,
    exclusive: work => work,
    write: (node, value) => Effect.sync(() => void wrote.push({ node, value })),
    remove: (node) => Effect.sync(() => void removed.push(node)),
    mark: (node, value) => Effect.sync(() => void marked.push({ node, value })),
    readOnlyKey: () => READ_ONLY_TYPE,
    restrict: (node, value) => Effect.sync(() => void restricted.push({ node, value })),
    text: (path) => Effect.sync(() => notes[path] ?? null),
    doc: (path, text, was) =>
      Effect.sync(() => {
        docs.push({ path, text, was })
        notes[path] = text
      }),
  }
}

/**
 * A FRESH SESSION records what it replaced, so the conversation it replaced is
 * not orphaned.
 *
 * Nothing else records it: no `/clear` happened, so no adapter has anything to
 * say about this supersession (`../succession.ts`). Without the mark the node
 * agent's own previous conversation comes back as a chat no node claims,
 * offered back to the node that had just left it — which is the one node that
 * would refuse it.
 */
test("a fresh session on a bound node re-points the property and records what it replaced", async () => {
  const it = chatOpening(["fake-session-2"])
  const at = binding({ engine: "claude", session: "fake-session-1", title: "a" })
  await Effect.runPromise(startAgentSession(it.chat, at, { node: "a", agent: "claude" }))
  expect(at.wrote).toEqual([{ node: "a", value: "claude:fake-session-2" }])
  expect(it.replaced).toEqual([
    { agent: "claude", session: "fake-session-1", by: { agent: "claude", session: "fake-session-2" } },
  ])
})

/** ... and a node that had no session replaced nothing, which is every press of
 *  the `•••` verb this gesture was written for. */
test("starting a session on an unbound node records no supersession", async () => {
  const it = chatOpening(["fake-session-1"])
  const at = binding({ engine: "claude", session: null, title: "a" })
  await Effect.runPromise(startAgentSession(it.chat, at, { node: "a", agent: "claude" }))
  expect(at.wrote).toEqual([{ node: "a", value: "claude:fake-session-1" }])
  expect(it.replaced).toEqual([])
})

/** ... and neither does an agent that answers with the conversation the node was
 *  already in, which is what the scripted agent does on every open: a session
 *  must not be recorded as having superseded itself. */
test("a fresh session that comes back as the same conversation supersedes nothing", async () => {
  const it = chatOpening(["fake-session-1"])
  const at = binding({ engine: "claude", session: "fake-session-1", title: "a" })
  await Effect.runPromise(startAgentSession(it.chat, at, { node: "a", agent: "claude" }))
  expect(it.replaced).toEqual([])
})

/** THE CROSS-ENGINE GESTURE: fresh start on a claude-bound node, picking
 *  codex. The property re-points to the CODEC session, and the supersession
 *  written down names the CODEC pair — the chain is walked across engines, so
 *  the link has to say whose before it can say which. */
test("a fresh session on another engine re-points the property and records the codex pair", async () => {
  const it = chatOpening(["fake-session-2"])
  const at = binding({ engine: "claude", session: "fake-session-1", title: "a" })
  await Effect.runPromise(startAgentSession(it.chat, at, { node: "a", agent: "codex" }))
  expect(at.wrote).toEqual([{ node: "a", value: "codex:fake-session-2" }])
  expect(it.replaced).toEqual([
    { agent: "claude", session: "fake-session-1", by: { agent: "codex", session: "fake-session-2" } },
  ])
})

/** AN OPEN THAT LANDED ON NO CONVERSATION WRITES NOTHING, which is the arm the
 *  order exists for: the property is written after `newSession` has resolved, so
 *  an agent that failed to start leaves no key naming a session nobody opened —
 *  and nothing at all on an item that had no tie, so the words a person typed
 *  stay in the box they were typed in. */
test("an open that produced no conversation refuses, and writes no property", async () => {
  const it = chatOpening([])
  const at = binding(null)
  const said = await Effect.runPromise(
    Effect.flip(startAgentSession(it.chat, at, { node: "a", agent: "claude" })),
  )
  expect(said.reason).toContain("opened no conversation")
  expect(at.wrote).toEqual([])
})

// ── closing a node agent ───────────────────────────────────────────────

/** CLOSING TAKES THE BINDING PROPERTY OFF AND NOTHING ELSE — no fresh
 *  session, so no supersession, and no write. The conversation the node was
 *  in keeps its transcript in the engine's store, tied to nothing; the seat
 *  closes by the same reading that opened it. */
test("closing a bound node takes the binding property off and supersedes nothing", async () => {
  const at = binding({ engine: "claude", session: "fake-session-1", title: "a" })
  await Effect.runPromise(closeAgent(at, { node: "a" }))
  expect(at.removed).toEqual(["a"])
  expect(at.wrote).toEqual([])
})

/** ... AND A NODE WITH NO BINDING REFUSES, because the removal of a key that
 *  is not there is the one gesture a close must not invent: nothing is on the
 *  node, so nothing is written and nothing is said to have happened. */
test("closing an unbound node refuses, and nothing is written", async () => {
  const at = binding(null)
  const said = await Effect.runPromise(Effect.flip(closeAgent(at, { node: "a" })))
  expect(said.reason).toBe("no chat is tied to `a` to close")
  expect(at.removed).toEqual([])
  expect(at.wrote).toEqual([])
})

for (const changed of [false, true]) {
  test(`an auth-refused first start ${changed ? "cannot overwrite a later binding" : "commits its real session after sign-in"}`, async () => {
    const it = chatOpening([])
    let current: ReturnType<Binding["boundAt"]> = null
    const writes: string[] = []
    let finish: ((to: { agent: string; session: string }) => Effect.Effect<void, import("@olai/format").OpFailure>) | undefined
    const at: Binding = {
      ...binding(null),
      boundAt: () => current,
      write: (_node, value) => Effect.sync(() => {
        writes.push(value)
        const [engine, session] = value.split(":")
        current = { engine: engine!, session: session ?? null, title: "node" }
      }),
    }
    const pending: Chat = { ...it.chat, startAgentSession: (_node, _agent, committed) => Effect.sync(() => {
      finish = committed
      return null
    }) }
    expect(await Effect.runPromise(startAgentSession(pending, at, { node: "a", agent: "codex" }))).toBeNull()
    expect(writes).toEqual(["codex"])
    if (changed) current = { engine: "claude", session: "elsewhere", title: "node" }
    const result = await Effect.runPromise(Effect.result(finish!({ agent: "codex", session: "opened" })))
    expect(result._tag).toBe(changed ? "Failure" : "Success")
    expect(writes).toEqual(changed ? ["codex"] : ["codex", "codex:opened"])
  })
}

/**
 * THE SLEEPING MARK, in the two directions a person presses it: `on` written,
 * and "off" as the key REMOVED — absent and `off` are one answer to the reading,
 * so the drawer keeps one spelling of no.
 */
test("the sleeping mark is written as `on`, and taken off by removing the key", async () => {
  const at = binding({ engine: "claude", session: "s1", title: "a" })
  await Effect.runPromise(setSleeping(at, { node: "a", on: true }))
  await Effect.runPromise(setSleeping(at, { node: "a", on: false }))
  expect(at.marked).toEqual([{ node: "a", value: "on" }, { node: "a", value: "" }])
  expect(at.wrote).toEqual([])
})

/** ...AND NOTHING IS MARKED WHERE THERE IS NO CHAT TO MARK: a mark on a row with
 *  no conversation would be a promise about something that is not there. */
test("marking a node that is not an agent refuses, and writes nothing", async () => {
  const at = binding(null)
  const said = await Effect.runPromise(Effect.flip(setSleeping(at, { node: "a", on: true })))
  expect(said.reason).toContain("no node agent")
  expect(at.marked).toEqual([])
})

// ── a note's tie, which is its front matter ────────────────────────────

test("closing a NOTE's chat takes its tie off and leaves every other line alone", async () => {
  const at = binding({ engine: "claude", session: "sess-1", title: "plan" }, {
    "notes/plan.md": "---\nchat-agent-session: claude:sess-1\nchat-opens: beside\ntopic: kitchen\n---\n\n# Plan\n",
  })
  await Effect.runPromise(closeAgent(at, { node: "/notes/plan.md" }))
  expect(at.removed).toEqual([])
  expect(at.docs).toHaveLength(1)
  expect(at.docs[0]?.path).toBe("notes/plan.md")
  // The `chat-opens:` line an older olai wrote is a key this one has no
  // meaning for, and a key it has no meaning for is a key it does not touch.
  expect(at.docs[0]?.text).toBe("---\nchat-opens: beside\ntopic: kitchen\n---\n\n# Plan\n")
  // The write is CONDITIONAL on the text it was derived from.
  expect(at.docs[0]?.was).toContain("chat-agent-session: claude:sess-1")
})

test("a note the directory no longer holds refuses in words rather than writing", async () => {
  const at = binding({ engine: "claude", session: "sess-1", title: "plan" })
  const said = await Effect.runPromise(Effect.flip(closeAgent(at, { node: "/notes/gone.md" })))
  expect(said.reason).toContain("notes/gone.md")
  expect(at.docs).toEqual([])
})

test("a note whose front matter already says what the write would say is not written at all", async () => {
  const at = binding({ engine: "claude", session: "sess-1", title: "plan" }, { "notes/plan.md": "# Plan\n" })
  // There is nothing to remove, so composing the text answers the text that
  // is already there and no document write is made.
  await Effect.runPromise(closeAgent(at, { node: "/notes/plan.md" }))
  expect(at.docs).toEqual([])
})

test("sleep is never offered on a note, whatever its tie says", async () => {
  const at = binding({ engine: "claude", session: "sess-1", title: "plan" })
  const said = await Effect.runPromise(Effect.flip(setSleeping(at, { node: "/notes/plan.md", on: true })))
  expect(said.reason).toBe(NO_SLEEP_ON_A_NOTE)
  expect(at.marked).toEqual([])
  expect(at.docs).toEqual([])
})

// ── and the tie, written back onto a note that stopped naming it ───────

/** THE ROSTER'S TWO READINGS, as a gesture is handed them: what can be seated,
 *  and which item already names a conversation. */
const roster = (seatable: boolean, owner: string | null = null) => ({
  seatable: () => seatable,
  claimedBy: () => owner,
})

test("a retie writes the conversation back into the note's front matter", async () => {
  const at = binding(null, { "notes/plan.md": "---\ntopic: kitchen\n---\n\n# Plan\n" })
  await Effect.runPromise(retie(at, roster(true), { node: "/notes/plan.md", agent: "claude", session: "sess-1" }))
  expect(at.docs).toHaveLength(1)
  expect(at.docs[0]?.text).toBe("---\ntopic: kitchen\nchat-agent-session: claude:sess-1\n---\n\n# Plan\n")
  // NO OTHER KEY IS TOUCHED: restoring a tie restores the tie.
  expect(at.docs[0]?.text).not.toContain("chat-opens")
})

/** AN OLDER OLAI'S `chat-opens:` LINE IS NOT OLAI'S ANY MORE — it is read by
 *  nothing and rewritten by nothing, so a retie onto the note it sits in
 *  leaves it byte for byte where the person's file has it. */
test("a retie leaves a note's existing `chat-opens:` line exactly as it was", async () => {
  const was = "---\nchat-opens: beside\ntopic: kitchen\n---\n\n# Plan\n"
  const at = binding(null, { "notes/plan.md": was })
  await Effect.runPromise(retie(at, roster(true), { node: "/notes/plan.md", agent: "claude", session: "sess-1" }))
  expect(at.docs[0]?.text).toBe("---\nchat-opens: beside\ntopic: kitchen\nchat-agent-session: claude:sess-1\n---\n\n# Plan\n")
  expect(at.docs[0]?.was).toBe(was)
})

test("a retie onto something that is not there refuses in words and writes nothing", async () => {
  const at = binding(null, { "notes/plan.md": "# Plan\n" })
  const said = await Effect.runPromise(Effect.flip(
    retie(at, roster(false), { node: "/notes/plan.md", agent: "claude", session: "sess-1" })))
  expect(said.reason).toContain("notes/plan.md")
  expect(at.docs).toEqual([])
})

test("a retie onto an item that already names a chat is refused", async () => {
  const at = binding({ engine: "claude", session: "sess-2", title: "plan" }, {
    "notes/plan.md": "---\nchat-agent-session: claude:sess-2\n---\n\n# Plan\n",
  })
  const said = await Effect.runPromise(Effect.flip(
    retie(at, roster(true), { node: "/notes/plan.md", agent: "claude", session: "sess-1" })))
  expect(said.reason).toContain("already names a chat")
  expect(at.docs).toEqual([])
})

test("a conversation another item already names is not tied twice", async () => {
  const at = binding(null, { "notes/plan.md": "# Plan\n" })
  const said = await Effect.runPromise(Effect.flip(
    retie(at, roster(true, "install"), { node: "/notes/plan.md", agent: "claude", session: "sess-1" })))
  expect(said.reason).toContain("install")
  expect(at.docs).toEqual([])
})

/**
 * ...AND SO IS A START, in both the shapes `startAgentSession` has: the first
 * one on a note that names no conversation yet, and the FRESH one on a note
 * that names one.
 *
 * A start rewrites the whole `---` block ({@link matterWritten}), which is the
 * one write in this module that could lose a key nobody reads. `chat-opens` is
 * such a key, it sits in files people already have, and the test is byte for
 * byte because "the line is still somewhere in the file" is the assertion that
 * would pass while the write reordered or respelled it.
 */
for (
  const { what, bound, was, then } of [
    {
      what: "a first start",
      bound: null,
      was: "---\nchat-opens: beside\ntopic: kitchen\n---\n\n# Plan\n",
      then: "---\nchat-opens: beside\ntopic: kitchen\nchat-agent-session: claude:sess-1\n---\n\n# Plan\n",
    },
    {
      what: "a fresh start",
      bound: { engine: "claude", session: "sess-0", title: "plan" },
      was: "---\nchat-opens: beside\nchat-agent-session: claude:sess-0\ntopic: kitchen\n---\n\n# Plan\n",
      then: "---\nchat-opens: beside\nchat-agent-session: claude:sess-1\ntopic: kitchen\n---\n\n# Plan\n",
    },
  ]
) {
  test(`${what} on a note keeps its \`chat-opens:\` line byte for byte`, async () => {
    const it = chatOpening(["sess-1"])
    const at = binding(bound, { "notes/plan.md": was })
    await Effect.runPromise(
      startAgentSession(it.chat, at, { node: "/notes/plan.md", agent: "claude" }),
    )
    expect(at.docs).toHaveLength(1)
    expect(at.docs[0]?.text).toBe(then)
    expect(at.docs[0]?.was).toBe(was)
  })
}
