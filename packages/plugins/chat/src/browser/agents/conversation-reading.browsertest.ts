/**
 * A VIEW GOES ON DRAWING THE READING IT HAS UNTIL THE ONE IT MOVES TO HAS
 * ANSWERED (`./conversation-reading.ts`).
 *
 * The case is a refused chat. The page reads the node's bound session and is
 * told it could not be opened; a moment later the roster marks the row
 * `unopened`, and the view moves to asking for the NODE's own reading instead.
 * That reading has no frame yet, and a reading with no frame is `CHAT_OFF`,
 * which the panel draws as "Not set up" with a composer: a person on a slow
 * link read that, for a chat that had been refused, for as long as the answer
 * took. The refusal must stay on screen until the node's reading has said
 * something, and then the view must follow it at once.
 *
 * A real surface client over streams the test answers by hand, as in
 * `./reading.browsertest.ts`.
 */

import { expect, test } from "bun:test"
import { buildSurfaceClient } from "@kolu/surface/solid"
import { type Cause, Effect, Exit, Queue, Scope, Stream } from "effect"
import { createRoot, createSignal, flush } from "solid-js"
import { CHAT_OFF, surface, type ChatState } from "../../wire.ts"
import type { PanelAddress } from "../../wire/session.ts"
import { holdChatWire } from "../wire.ts"
import type { Roster } from "./answered.tsx"
import { createConversation } from "./conversation-reading.ts"
import { createAgentReadings } from "./reading.ts"
import { createUnsentWords } from "../chat/unsent.ts"
import type { Row } from "./roster.ts"

const settle = async () => { for (let i = 0; i < 8; i++) await Bun.sleep(0); flush() }

const REFUSED: ChatState = {
  ...CHAT_OFF,
  status: "idle",
  unopened: { why: "no such session", what: "install-session" },
}
/** What the node's own reading says: refused too, in other words. A node
 *  reading carries no session until the roster binds one (`createChatState`'s
 *  `expected` guard), so its answer here is about the node. */
const NODE_REFUSED: ChatState = {
  ...CHAT_OFF,
  status: "idle",
  unopened: { why: "the conversation store is away", what: null },
}

test("a refused chat stays drawn until the node's own reading has answered, then the view follows it", async () => {
  /** The node reading's state stream, answered when the test says. */
  const nodeState: Array<Queue.Queue<unknown, Cause.Done>> = []
  /** Which session state readings are open: the wire's own answer to "is the
   *  refused reading still held". */
  const open = new Set<string>()
  const wire = createRoot(dispose => ({ dispose, client: buildSurfaceClient(surface, {
    unary: () => Effect.void,
    stream: (tag, input) => Stream.callback<unknown>(queue => Effect.acquireRelease(
      Effect.sync(() => {
        const to = input as PanelAddress
        const member = tag.split("/").at(-2)
        if (member !== "state") { Queue.offerUnsafe(queue, { kind: "snapshot", entries: [] }); return null }
        if ("node" in to) { nodeState.push(queue); return null }
        Queue.offerUnsafe(queue, REFUSED)
        const key = JSON.stringify(to)
        open.add(key)
        return key
      }),
      key => Effect.sync(() => { if (key !== null) open.delete(key) }),
    )),
  }, () => true) }))
  const activation = Scope.makeUnsafe()
  await Effect.runPromise(holdChatWire(() => wire.client).pipe(Effect.provideService(Scope.Scope, activation)))
  const row = (unopened: boolean) =>
    ({ id: "install", engine: "claude", session: "install-session", standing: "idle", unopened, unread: false }) as unknown as Row
  const [rows, setRows] = createSignal<ReadonlyArray<Row>>([row(false)])
  const roster = { rows, at: (key: string) => rows().find(one => one.id === key), chats: () => null } as unknown as Roster
  const owner = createRoot(dispose => ({ dispose, reading: createAgentReadings(roster, createUnsentWords()) }))
  const view = createRoot(dispose => ({
    dispose,
    conversation: createConversation(() => owner.reading, () => "install", () => true, () => true),
  }))
  try {
    await settle()
    expect(view.conversation.chat()?.state().unopened?.why).toBe("no such session")
    // The roster catches up with the refusal: the view now asks for the node.
    setRows([row(true)])
    await settle()
    expect(nodeState).toHaveLength(1)
    // ...and has no answer from it yet. The refusal is still what is drawn.
    expect(view.conversation.chat()?.state().unopened?.why).toBe("no such session")
    expect(view.conversation.chat()?.state().status).not.toBe("off")
    // ...and alive: its lease is the view's, so its Try again still reaches
    // the server, though nothing else holds it any more.
    expect(open.size).toBe(1)
    // The node's reading answers: the view follows it at once.
    Queue.offerUnsafe(nodeState[0]!, NODE_REFUSED)
    await settle()
    expect(view.conversation.chat()?.state().unopened?.why).toBe("the conversation store is away")
    // The handover gives the old reading back.
    await settle()
    expect(open.size).toBe(0)
  } finally {
    view.dispose(); owner.dispose(); wire.dispose()
    await Effect.runPromise(Scope.close(activation, Exit.void))
  }
})

test("a view with nothing drawn yet starts on the reading it asks for", async () => {
  const wire = createRoot(dispose => ({ dispose, client: buildSurfaceClient(surface, {
    unary: () => Effect.void,
    // Nothing ever answers.
    stream: () => Stream.never,
  }, () => true) }))
  const activation = Scope.makeUnsafe()
  await Effect.runPromise(holdChatWire(() => wire.client).pipe(Effect.provideService(Scope.Scope, activation)))
  const rows = () => [({ id: "install", engine: "claude", session: null, standing: "idle", unopened: true, unread: false }) as unknown as Row]
  const roster = { rows, at: (key: string) => rows().find(one => one.id === key), chats: () => null } as unknown as Roster
  const owner = createRoot(dispose => ({ dispose, reading: createAgentReadings(roster, createUnsentWords()) }))
  const view = createRoot(dispose => ({
    dispose,
    conversation: createConversation(() => owner.reading, () => "install", () => true, () => true),
  }))
  try {
    await settle()
    expect(view.conversation.chat()?.state()).toEqual(CHAT_OFF)
  } finally {
    view.dispose(); owner.dispose(); wire.dispose()
    await Effect.runPromise(Scope.close(activation, Exit.void))
  }
})

test("a past session the person opens is drawn at once, answered or not", async () => {
  // The visit is another conversation: drawing the one before it until the
  // visit answered would put what is typed into the wrong chat.
  const wire = createRoot(dispose => ({ dispose, client: buildSurfaceClient(surface, {
    unary: () => Effect.void,
    stream: (tag, input) => Stream.callback<unknown>(queue => Effect.sync(() => {
      const to = input as PanelAddress
      const member = tag.split("/").at(-2)
      if (member !== "state") { Queue.offerUnsafe(queue, { kind: "snapshot", entries: [] }); return }
      // The past session never answers; the bound one is open.
      if ("session" in to && to.session === "install-session") {
        Queue.offerUnsafe(queue, {
          ...CHAT_OFF, status: "idle",
          session: { id: "install-session", title: null, updatedAt: null },
          talking: CLAUDE,
        })
      }
    })),
  }, () => true) }))
  const activation = Scope.makeUnsafe()
  await Effect.runPromise(holdChatWire(() => wire.client).pipe(Effect.provideService(Scope.Scope, activation)))
  const rows = () => [({ id: "install", engine: "claude", session: "install-session", standing: "idle", unopened: false, unread: false }) as unknown as Row]
  const roster = { rows, at: (key: string) => rows().find(one => one.id === key), chats: () => null } as unknown as Roster
  const owner = createRoot(dispose => ({ dispose, reading: createAgentReadings(roster, createUnsentWords()) }))
  const view = createRoot(dispose => ({
    dispose,
    conversation: createConversation(() => owner.reading, () => "install", () => true, () => true),
  }))
  try {
    await settle()
    expect(view.conversation.chat()?.state().status).toBe("idle")
    owner.reading.visit("install", { agent: "claude", session: "older" })
    await settle()
    expect(view.conversation.chat()?.state().status).toBe("off")
  } finally {
    view.dispose(); owner.dispose(); wire.dispose()
    await Effect.runPromise(Scope.close(activation, Exit.void))
  }
})

/** One node, "install", whose state readings the test answers: a state at
 *  once, or `later`, held by address until the test says. */
const scene = async (answer: (to: PanelAddress) => ChatState | "later", first: Row) => {
  const waiting = new Map<string, Queue.Queue<unknown, Cause.Done>>()
  // The page's rows are the KEPT reading of a session (`./reading.ts`'s
  // `keptAddress`); its claim to be reading is a second address of the same
  // session, and is told apart here so the answer goes to the rows.
  const keyOf = (to: PanelAddress) =>
    "node" in to ? `node:${to.node}` : `${to.kept === true ? "session" : "claim"}:${to.session}`
  const wire = createRoot(dispose => ({ dispose, client: buildSurfaceClient(surface, {
    unary: () => Effect.void,
    stream: (tag, input) => Stream.callback<unknown>(queue => Effect.sync(() => {
      const to = input as PanelAddress
      if (tag.split("/").at(-2) !== "state") { Queue.offerUnsafe(queue, { kind: "snapshot", entries: [] }); return }
      const now = answer(to)
      if (now === "later") waiting.set(keyOf(to), queue)
      else Queue.offerUnsafe(queue, now)
    })),
  }, () => true) }))
  const activation = Scope.makeUnsafe()
  await Effect.runPromise(holdChatWire(() => wire.client).pipe(Effect.provideService(Scope.Scope, activation)))
  const [rows, setRows] = createSignal<ReadonlyArray<Row>>([first])
  const roster = { rows, at: (key: string) => rows().find(one => one.id === key), chats: () => null } as unknown as Roster
  const owner = createRoot(dispose => ({ dispose, reading: createAgentReadings(roster, createUnsentWords()) }))
  const view = createRoot(dispose => ({
    dispose,
    conversation: createConversation(() => owner.reading, () => "install", () => true, () => true),
  }))
  return {
    drawn: () => view.conversation.chat()?.state(),
    bind: (row: Row) => setRows([row]),
    answer: (key: string, state: ChatState) => {
      const queue = waiting.get(key)
      if (queue === undefined) throw new Error(`nothing asked for ${key}`)
      Queue.offerUnsafe(queue, state)
    },
    asked: (key: string) => waiting.has(key),
    dispose: async () => {
      view.dispose(); owner.dispose(); wire.dispose()
      await Effect.runPromise(Scope.close(activation, Exit.void))
    },
  }
}

const bound = (session: string, unopened: boolean) =>
  ({ id: "install", engine: "claude", session, standing: "idle", unopened, unread: false }) as unknown as Row
/** The agent a session is with, as far as the reading's guard reads it (the
 *  engine's id); the rest of an agent's facts are no part of these cases. */
const CLAUDE = { kind: "agent", id: "claude", name: "Claude", steers: false, queues: false } as unknown as ChatState["talking"]
const opened = (session: string): ChatState => ({
  ...CHAT_OFF, status: "idle",
  session: { id: session, title: null, updatedAt: null },
  talking: CLAUDE,
})

test("an open chat is not drawn over the refusal of a session the node was bound to since", async () => {
  // What is typed into a composer drawn here goes to the chat it belongs to,
  // so the old session's composer must not stand in for another session.
  const at = await scene((to) => "session" in to ? opened(to.session) : "later", bound("one", false))
  try {
    await settle()
    expect(at.drawn()?.session?.id).toBe("one")
    at.bind(bound("two", true))
    await settle()
    expect(at.asked("node:install")).toBe(true)
    expect(at.drawn()?.session).toBeNull()
  } finally { await at.dispose() }
})

test("a refusal is not drawn over a session the node was bound to afresh", async () => {
  const at = await scene((to) => "node" in to ? NODE_REFUSED : "later", bound("one", true))
  try {
    await settle()
    expect(at.drawn()?.unopened?.why).toBe("the conversation store is away")
    at.bind(bound("two", false))
    await settle()
    expect(at.asked("session:two")).toBe(true)
    expect(at.drawn()?.unopened).toBeNull()
  } finally { await at.dispose() }
})

test("a refusal that is solved stays drawn until the session's reading opens, then the view follows it", async () => {
  const at = await scene((to) => "node" in to ? NODE_REFUSED : "later", bound("one", true))
  try {
    await settle()
    expect(at.drawn()?.unopened?.why).toBe("the conversation store is away")
    // The same binding, its refusal lifted: the view asks for the session.
    at.bind(bound("one", false))
    await settle()
    expect(at.asked("session:one")).toBe(true)
    expect(at.drawn()?.unopened?.why).toBe("the conversation store is away")
    at.answer("session:one", opened("one"))
    await settle()
    expect(at.drawn()?.session?.id).toBe("one")
    expect(at.drawn()?.unopened).toBeNull()
  } finally { await at.dispose() }
})
