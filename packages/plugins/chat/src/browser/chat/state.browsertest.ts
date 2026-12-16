import { createConversation } from "../agents/conversation-reading.ts"
import type { Row } from "../agents/roster.ts"
import { createAgentReadings, joinConversation } from "../agents/reading.ts"
import { createStarts } from "../agents/starts.ts"
import type { Roster } from "../agents/answered.tsx"
import { expect, test } from "bun:test"
import { buildSurfaceClient } from "@kolu/surface/solid"
import { Effect, Exit, Queue, Scope, Stream } from "effect"
import { createMemo, createRoot, createSignal, flush } from "solid-js"
import { CHAT_OFF, surface, type ChatState, type Conversing } from "../../wire.ts"
import { holdChatWire } from "../wire.ts"
import { createChat, createChatState } from "./state.ts"
import { createUnsentWords } from "./unsent.ts"

const settle = async () => { for (let i = 0; i < 8; i++) await Bun.sleep(0) }

test("two Chats read and send to their own conversations and keep refusals separate", async () => {
  const released: Array<string> = []
  const sent: Array<unknown> = []
  const wire = createRoot(dispose => ({ dispose, client: buildSurfaceClient(surface, {
    unary: (_tag, input) => Effect.sync(() => { sent.push(input) }),
    stream: (tag, input) => Stream.callback<unknown>(queue => Effect.acquireRelease(
      Effect.sync(() => {
        const to = input as Conversing
        const member = tag.split("/").at(-2)
        Queue.offerUnsafe(queue, member === "state" ? {
          ...CHAT_OFF, status: "idle", uploadScope: `scope-${to.session}`,
          session: { id: to.session, title: null, updatedAt: null },
        } : { kind: "snapshot", entries: member === "transcript" ? [["user:1", {
          kind: "user", id: "user:1", seq: 1, since: "2026-09-11T00:00:00Z", text: to.session,
        }]] : [] })
        return `${to.session}/${member}`
      }), key => Effect.sync(() => { released.push(key) }))),
  }, () => true) }))
  const activation = Scope.makeUnsafe()
  await Effect.runPromise(holdChatWire(() => wire.client).pipe(Effect.provideService(Scope.Scope, activation)))
  const first = createRoot(dispose => ({ dispose, chat: createChat({ agent: "alpha", session: "one" }) }))
  const second = createRoot(dispose => ({ dispose, chat: createChat({ agent: "beta", session: "two" }) }))
  try {
    await settle()
    expect(first.chat.entry("user:1")()?.text).toBe("one")
    expect(second.chat.entry("user:1")()?.text).toBe("two")
    first.chat.refuse(["only the first gesture failed"])
    flush()
    expect(first.chat.refused()?.message).toBe("only the first gesture failed")
    expect(second.chat.refused()).toBeNull()
    await second.chat.send("hello", [], [])
    expect(sent).toEqual([{ conv: { agent: "beta", session: "two" }, scope: "scope-two", text: "hello", attachments: [], context: [] }])
    first.dispose()
    await settle()
    expect(released.toSorted()).toEqual(["one/saying", "one/state", "one/transcript"])
    expect(second.chat.entry("user:1")()?.text).toBe("two")
  } finally {
    first.dispose(); second.dispose(); wire.dispose()
    await Effect.runPromise(Scope.close(activation, Exit.void))
  }
})

test("a send waits for its keyed opening, and disposal settles a queued gesture without sending", async () => {
  const states = new Map<string, Queue.Enqueue<unknown>>()
  const sent: Array<unknown> = []
  const wire = createRoot(dispose => ({ dispose, client: buildSurfaceClient(surface, {
    unary: (_tag, input) => Effect.sync(() => { sent.push(input) }),
    stream: (tag, input) => Stream.callback<unknown>(queue => Effect.sync(() => {
      const to = input as Conversing
      if (tag.split("/").at(-2) === "state") states.set(to.session, queue)
      else Queue.offerUnsafe(queue, { kind: "snapshot", entries: [] })
    })),
  }, () => true) }))
  const activation = Scope.makeUnsafe()
  await Effect.runPromise(holdChatWire(() => wire.client).pipe(Effect.provideService(Scope.Scope, activation)))
  const first = createRoot(dispose => ({ dispose, chat: createChat({ agent: "alpha", session: "opening" }) }))
  const second = createRoot(dispose => ({ dispose, chat: createChat({ agent: "alpha", session: "closed" }) }))
  try {
    await settle()
    const pending = first.chat.send("queued words", [], [])
    const abandoned = second.chat.send("kept words", [], [])
    await settle()
    expect(sent).toEqual([])
    second.dispose()
    expect(await abandoned).toBe(false)
    expect(second.chat.refused()?.message).toContain("Your message was kept")
    Queue.offerUnsafe(states.get("opening")!, {
      ...CHAT_OFF, status: "idle", uploadScope: "opened-lifetime",
      session: { id: "opening", title: null, updatedAt: null },
    })
    expect(await pending).toBe(true)
    expect(sent).toEqual([{ conv: { agent: "alpha", session: "opening" }, scope: "opened-lifetime", text: "queued words", attachments: [], context: [] }])
  } finally {
    first.dispose(); second.dispose(); wire.dispose()
    await Effect.runPromise(Scope.close(activation, Exit.void))
  }
})

test("an answer, a dismissal and Send again held for a fresh start go after it ends, and not at all from a Chat taken down meanwhile", async () => {
  const sent: Array<unknown> = []
  const wire = createRoot(dispose => ({ dispose, client: buildSurfaceClient(surface, {
    unary: (tag, input) => Effect.sync(() => { sent.push([tag.split("/").at(-1), (input as { conv: Conversing }).conv.session]) }),
    stream: (tag, input) => Stream.callback<unknown>(queue => Effect.sync(() => {
      const to = input as Conversing
      Queue.offerUnsafe(queue, tag.split("/").at(-2) === "state" ? {
        ...CHAT_OFF, status: "idle", uploadScope: `scope-${to.session}`,
        session: { id: to.session, title: null, updatedAt: null },
      } : { kind: "snapshot", entries: [] })
    })),
  }, () => true) }))
  const activation = Scope.makeUnsafe()
  await Effect.runPromise(holdChatWire(() => wire.client).pipe(Effect.provideService(Scope.Scope, activation)))
  const { promise: ended, resolve: end } = Promise.withResolvers<void>()
  const replacing = () => ({ carry: () => new Promise<never>(() => {}), ended: () => ended })
  const standing = createRoot(dispose => ({ dispose, chat: createChat({ agent: "alpha", session: "standing" }, { replacing }) }))
  const gone = createRoot(dispose => ({ dispose, chat: createChat({ agent: "alpha", session: "gone" }, { replacing }) }))
  try {
    await settle()
    for (const one of [standing.chat, gone.chat]) {
      one.answer("ask:1", [])
      one.decline("ask:2")
      one.resend("user:1")
    }
    await settle()
    expect(sent).toEqual([])
    gone.dispose()
    end()
    await settle()
    expect(sent.toSorted()).toEqual([["answer", "standing"], ["decline", "standing"], ["resend", "standing"]])
  } finally {
    standing.dispose(); gone.dispose(); wire.dispose()
    await Effect.runPromise(Scope.close(activation, Exit.void))
  }
})

/** A SEND THAT COULD NOT OPEN SAYS THE OPEN'S OWN REASON, and a kept reading —
 *  which opens nothing, so the refusal it carries is the last open somebody
 *  asked for — asks again when acted on again; a reading of its own answers at
 *  once, since its own attempt waits for a seat by itself. */
test("a refused open is said in its own words, and only a kept reading acted on again asks again", async () => {
  const FULL = "All 8 agents are awake — put one to sleep in Chats."
  const asleep = (session: string): ChatState => ({ ...CHAT_OFF, status: "idle", closed: true, session: { id: session, title: null, updatedAt: null } })
  const refusal = (session: string): ChatState => ({ ...CHAT_OFF, status: "idle", unopened: { what: session, why: FULL } })
  const states = new Map<string, Queue.Enqueue<unknown>>()
  const opens: Array<string> = []
  const sent: Array<unknown> = []
  let full = true
  const wire = createRoot(dispose => ({ dispose, client: buildSurfaceClient(surface, {
    unary: (tag, input) => Effect.sync(() => {
      if (tag.split("/").at(-1) !== "open") { sent.push(input); return undefined }
      const session = (input as { conv: Conversing }).conv.session
      opens.push(session)
      return full ? refusal(session) : { ...CHAT_OFF, status: "idle", uploadScope: `woken-${session}`, session: { id: session, title: null, updatedAt: null } }
    }),
    stream: (tag, input) => Stream.callback<unknown>(queue => Effect.sync(() => {
      const to = input as Conversing
      if (tag.split("/").at(-2) === "state") {
        states.set(to.session, queue)
        Queue.offerUnsafe(queue, asleep(to.session))
      } else Queue.offerUnsafe(queue, { kind: "snapshot", entries: [] })
    })),
  }, () => true) }))
  const activation = Scope.makeUnsafe()
  await Effect.runPromise(holdChatWire(() => wire.client).pipe(Effect.provideService(Scope.Scope, activation)))
  const kept = createRoot(dispose => ({ dispose, chat: createChat({ agent: "alpha", session: "kept", current: true, kept: true }) }))
  const own = createRoot(dispose => ({ dispose, chat: createChat({ agent: "alpha", session: "own" }) }))
  try {
    await settle()
    expect(await kept.chat.send("first words", [], [])).toBe(false)
    expect(kept.chat.refused()?.message).toBe(`${FULL} Your message was kept.`)
    expect(await own.chat.send("first words", [], [])).toBe(false)
    expect(own.chat.refused()?.message).toBe(`${FULL} Your message was kept.`)
    expect(opens).toEqual(["kept", "own"])
    // THE REFUSAL IS ON THE STATE NOW, as the server tells both readings.
    Queue.offerUnsafe(states.get("kept")!, refusal("kept"))
    Queue.offerUnsafe(states.get("own")!, refusal("own"))
    await settle()
    full = false
    expect(await own.chat.send("again", [], [])).toBe(false)
    expect(own.chat.refused()?.message).toBe(`${FULL} Your message was kept.`)
    expect(opens).toEqual(["kept", "own"])
    expect(await kept.chat.send("again", [], [])).toBe(true)
    expect(opens).toEqual(["kept", "own", "kept"])
    expect(sent).toEqual([{ conv: { agent: "alpha", session: "kept", current: true, kept: true }, scope: "woken-kept", text: "again", attachments: [], context: [] }])
  } finally {
    kept.dispose(); own.dispose(); wire.dispose()
    await Effect.runPromise(Scope.close(activation, Exit.void))
  }
})

test("a paragraph opening wakes the row that grows and the row that stopped, not every row", async () => {
  // Every row asks "am I the one growing" of one shared memo, and each message
  // that opens a paragraph moves it: read directly, that woke every row in the
  // conversation per message.
  const queues = new Map<string, Queue.Enqueue<unknown>>()
  const keys = Array.from({ length: 20 }, (_, at) => `agent:${at}`)
  const wire = createRoot(dispose => ({ dispose, client: buildSurfaceClient(surface, {
    unary: () => Effect.void,
    stream: (tag, input) => Stream.callback<unknown>(queue => Effect.sync(() => {
      const to = input as Conversing
      const member = tag.split("/").at(-2) ?? ""
      queues.set(member, queue)
      Queue.offerUnsafe(queue, member === "state" ? {
        ...CHAT_OFF, status: "idle", uploadScope: `scope-${to.session}`,
        session: { id: to.session, title: null, updatedAt: null },
      } : { kind: "snapshot", entries: member === "transcript" ? keys.map((key, seq) => [key, {
        kind: "agent", id: key, seq, since: "2026-09-11T00:00:00Z", text: `said ${seq}`,
      }]) : [] })
    })),
  }, () => true) }))
  const activation = Scope.makeUnsafe()
  await Effect.runPromise(holdChatWire(() => wire.client).pipe(Effect.provideService(Scope.Scope, activation)))
  const opened = createRoot(dispose => ({ dispose, chat: createChat({ agent: "alpha", session: "long" }) }))
  const runs = new Map<string, number>()
  const readers = createRoot(dispose => {
    for (const key of keys) {
      createMemo(() => {
        runs.set(key, (runs.get(key) ?? 0) + 1)
        return opened.chat.entry(key)()
      })
    }
    return dispose
  })
  const woken = async (frame: unknown): Promise<ReadonlyArray<string>> => {
    const before = new Map(runs)
    Queue.offerUnsafe(queues.get("saying")!, frame)
    await settle()
    return [...runs].filter(([key, count]) => count !== before.get(key)).map(([key]) => key).sort()
  }
  try {
    await settle()
    expect(opened.chat.entry("agent:5")()?.text).toBe("said 5")
    expect(await woken({ kind: "delta", upserts: [["agent:5#6", { of: "agent:5", at: 6, text: " more" }]], removes: [] }))
      .toEqual(["agent:5"])
    expect(opened.chat.entry("agent:5")()?.text).toBe("said 5 more")
    expect(await woken({ kind: "delta", upserts: [["agent:9#6", { of: "agent:9", at: 6, text: " next" }]], removes: ["agent:5#6"] }))
      .toEqual(["agent:5", "agent:9"])
    expect(opened.chat.entry("agent:9")()?.text).toBe("said 9 next")
    expect(opened.chat.entry("agent:5")()?.text).toBe("said 5")
  } finally {
    readers(); opened.dispose(); wire.dispose()
    await Effect.runPromise(Scope.close(activation, Exit.void))
  }
})


test("a node's new session waits for its matching draft owner while auth refusals remain visible", async () => {
  const queues = new Set<Queue.Enqueue<unknown>>()
  let current: ChatState = {
    ...CHAT_OFF, status: "idle", uploadScope: "first-lifetime",
    talking: { kind: "agent", id: "alpha", name: "Alpha", steers: false, queues: false, methods: [] },
    session: { id: "first", title: null, updatedAt: null },
  }
  const publish = (state: ChatState) => {
    current = state
    for (const queue of queues) Queue.offerUnsafe(queue, state)
  }
  const wire = createRoot(dispose => ({ dispose, client: buildSurfaceClient(surface, {
    unary: () => Effect.void,
    stream: () => Stream.callback<unknown>(queue => Effect.acquireRelease(Effect.sync(() => {
      queues.add(queue)
      Queue.offerUnsafe(queue, current)
    }), () => Effect.sync(() => { queues.delete(queue) }))),
  }, () => true) }))
  const activation = Scope.makeUnsafe()
  await Effect.runPromise(holdChatWire(() => wire.client).pipe(Effect.provideService(Scope.Scope, activation)))
  const first = createRoot(dispose => ({ dispose, state: createChatState({ node: "one" }, { agent: "alpha", session: "first" }).state }))
  let closeNext = () => {}
  try {
    await settle()
    expect(first.state().session?.id).toBe("first")
    publish({ ...current, uploadScope: "next-lifetime", session: { id: "next", title: null, updatedAt: null } })
    await settle()
    // The binding has not arrived. Seeing "next" here would invite typing
    // into an owner about to be replaced by the binding's next reader.
    expect(first.state().session).toBeNull()
    expect(first.state().status).toBe("off")
    const next = createRoot(dispose => {
      closeNext = dispose
      return createChatState({ node: "one" }, { agent: "alpha", session: "next" }).state
    })
    await settle()
    expect(next().session?.id).toBe("next")
    publish({ ...current, session: null, unopened: { what: null, why: "Authentication required" }, signIn: { kind: "choosing" } })
    await settle()
    expect(next().signIn?.kind).toBe("choosing")
    expect(next().unopened?.why).toBe("Authentication required")
  } finally {
    first.dispose(); closeNext(); wire.dispose()
    await Effect.runPromise(Scope.close(activation, Exit.void))
  }
})

test("conversation views lease one activation-owned reading until the last view leaves", async () => {
  let opened = 0, released = 0
  const wire = createRoot(dispose => ({ dispose, client: buildSurfaceClient(surface, {
    unary: () => Effect.void,
    stream: (tag) => Stream.callback<unknown>(queue => Effect.acquireRelease(
      Effect.sync(() => {
        opened++
        Queue.offerUnsafe(queue, tag.split("/").at(-2) === "state" ? CHAT_OFF : { kind: "snapshot", entries: [] })
      }), () => Effect.sync(() => { released++ }))),
  }, () => true) }))
  const activation = Scope.makeUnsafe()
  await Effect.runPromise(holdChatWire(() => wire.client).pipe(Effect.provideService(Scope.Scope, activation)))
  const owner = createRoot(dispose => ({ dispose, reading: createAgentReadings({} as Roster, createUnsentWords()) }))
  const pair = { agent: "alpha", session: "shared" }
  const view = () => createRoot(dispose => {
    const chat = owner.reading.conversation(pair, pair)
    const [shown, setShown] = createSignal(true)
    joinConversation(() => owner.reading, () => "node", () => chat, shown)
    return { dispose, chat, setShown }
  })
  const first = view(), second = view()
  try {
    await settle()
    expect(first.chat).toBe(second.chat)
    expect(opened).toBe(3)
    first.setShown(false)
    await settle()
    expect(released).toBe(0)
    first.dispose()
    await settle()
    expect(released).toBe(0)
    second.dispose()
    await settle()
    expect(released).toBe(3)
  } finally {
    first.dispose(); second.dispose(); owner.dispose(); wire.dispose()
    await Effect.runPromise(Scope.close(activation, Exit.void))
  }
})


test("a refused fresh start signs in through the node while keeping the previous session UI", async () => {
  const sent: unknown[] = []
  const wire = createRoot(dispose => ({ dispose, client: buildSurfaceClient(surface, {
    unary: (_tag, input) => Effect.sync(() => { sent.push(input) }),
    stream: (tag, input) => Stream.callback<unknown>(queue => Effect.sync(() => {
      const node = "node" in (input as object)
      Queue.offerUnsafe(queue, tag.split("/").at(-2) === "state" ? {
        ...CHAT_OFF, status: "idle", uploadScope: node ? "fresh" : "previous",
        talking: { kind: "agent", id: "alpha", name: "Alpha", steers: false, queues: false, methods: [] },
        session: node ? null : { id: "old", title: null, updatedAt: null },
        unopened: node ? { what: null, why: "Authentication required" } : null,
      } : { kind: "snapshot", entries: [] })
    })),
  }, () => true) }))
  const activation = Scope.makeUnsafe()
  await Effect.runPromise(holdChatWire(() => wire.client).pipe(Effect.provideService(Scope.Scope, activation)))
  const [row, setRow] = createSignal<Row>({ id: "one", kind: "node", file: "Work.olai", title: "one", engine: "alpha", session: "old", memory: 1, standing: "idle", waiting: 0, said: null, seen: null, unread: false, sleeps: false, sleep: null })
  const owner = createRoot(dispose => ({ dispose, reading: createAgentReadings({ at: () => row(), chatOf: () => row(), named: one => ({ name: one.title }), rows: () => [row()], engines: () => [], standings: () => [], only: () => null, missing: () => null, chats: () => null, askChats: () => {}, starts: createStarts() }, createUnsentWords()) }))
  const view = createRoot(dispose => ({ dispose, reading: createConversation(() => owner.reading, () => "one", () => true, () => true) }))
  try {
    await settle()
    const previous = view.reading.chat()!.ui
    previous.folds.toggleFold("tool")
    setRow(value => ({ ...value, unopened: true }))
    await settle()
    expect(view.reading.pair()).toBeNull()
    expect(view.reading.chat()!.state().unopened?.why).toBe("Authentication required")
    view.reading.chat()!.signIn("device-code")
    await settle()
    expect(sent).toEqual([{ conv: { node: "one" }, scope: "fresh", method: "device-code" }])
    owner.reading.visit("one", { agent: "alpha", session: "old" })
    await settle()
    expect(view.reading.pair()).toEqual({ agent: "alpha", session: "old" })
    expect(view.reading.chat()!.ui).toBe(previous)
    view.reading.chat()!.loadSession("alpha", "next")
    flush()
    expect(view.reading.pair()).toEqual({ agent: "alpha", session: "next" })
    view.reading.chat()!.loadSession("alpha", "old")
    flush()
    expect(view.reading.pair()).toEqual({ agent: "alpha", session: "old" })
  } finally {
    view.dispose(); owner.dispose(); wire.dispose()
    await Effect.runPromise(Scope.close(activation, Exit.void))
  }
})

/** WHAT A PAGE ASKS FOR SAYS WHETHER IT FOLLOWS THE NODE. The node's chat —
 *  read off the roster, or visited by hand while the node is bound to it — is
 *  read from the reading that only KEEPS it loaded, and claimed as the node's
 *  current chat, which the server serves only while it still is and which is
 *  the page saying somebody is reading it; an earlier chat is asked for as a
 *  plain visit, neither kept nor current. */
test("a page keeps the node's chat, claims it as current, and asks for an earlier chat as a visit", async () => {
  const asked: Array<unknown> = []
  const wire = createRoot(dispose => ({ dispose, client: buildSurfaceClient(surface, {
    unary: () => Effect.void,
    stream: (tag, input) => Stream.callback<unknown>(queue => Effect.sync(() => {
      const member = tag.split("/").at(-2)
      if (member === "state") asked.push(input)
      Queue.offerUnsafe(queue, member === "state" ? CHAT_OFF : { kind: "snapshot", entries: [] })
    })),
  }, () => true) }))
  const activation = Scope.makeUnsafe()
  await Effect.runPromise(holdChatWire(() => wire.client).pipe(Effect.provideService(Scope.Scope, activation)))
  const row: Row = { id: "one", kind: "node", file: "Work.olai", title: "one", engine: "alpha", session: "now", memory: 1, standing: "idle", waiting: 0, said: null, seen: null, unread: false, sleeps: false, sleep: null }
  const owner = createRoot(dispose => ({ dispose, reading: createAgentReadings({ at: () => row, chatOf: () => row, named: one => ({ name: one.title }), rows: () => [row], engines: () => [], standings: () => [], only: () => null, missing: () => null, chats: () => null, askChats: () => {}, starts: createStarts() }, createUnsentWords()) }))
  const view = createRoot(dispose => ({ dispose, reading: createConversation(() => owner.reading, () => "one", () => true, () => true) }))
  const followed = [
    { agent: "alpha", session: "now", current: true, kept: true },
    { agent: "alpha", session: "now", current: true },
  ]
  try {
    await settle()
    expect(asked).toEqual(expect.arrayContaining(followed))
    expect(asked).toHaveLength(followed.length)
    // Visiting the chat the node is bound to is still following it: the
    // same readings, nothing asked again.
    owner.reading.visit("one", { agent: "alpha", session: "now" })
    await settle()
    expect(asked).toHaveLength(followed.length)
    owner.reading.visit("one", { agent: "alpha", session: "earlier" })
    await settle()
    expect(asked.at(-1)).toEqual({ agent: "alpha", session: "earlier" })
    expect(Object.hasOwn(asked.at(-1) as object, "current")).toBe(false)
    expect(Object.hasOwn(asked.at(-1) as object, "kept")).toBe(false)
  } finally {
    view.dispose(); owner.dispose(); wire.dispose()
    await Effect.runPromise(Scope.close(activation, Exit.void))
  }
})

/**
 * WHAT THE TAB HOLDS WHEN THE WIRE RE-SHIPS — the half of the transcript that
 * is not the live window (`./state.ts`'s `holding`).
 *
 * Under the browser condition because the subject is a write followed by a
 * read: the frames are written from outside the panel's root and every claim
 * reads back what the fold and the memos over it made of them.
 *
 * A NODE ADDRESS BY DEFAULT, because it is the one whose session moves: what
 * the first two say is what the tab holds when the node is re-pointed under
 * it. A conversation asked for by `{ agent, session }` is pinned to one for
 * its whole life, so the third passes that address and asks what the tab holds
 * when the state cell's answer simply lands late.
 */
const said = (id: string, seq: number, text: string): readonly [string, unknown] =>
  [id, { kind: "user", id, seq, since: "2026-09-11T00:00:00Z", text }]

const panel = async (conv: Parameters<typeof createChat>[0] = { node: "one" }) => {
  const queues = new Map<string, Queue.Enqueue<unknown>>()
  const wire = createRoot(dispose => ({ dispose, client: buildSurfaceClient(surface, {
    unary: () => Effect.void,
    stream: (tag) => Stream.callback<unknown>(queue => Effect.sync(() => {
      queues.set(tag.split("/").at(-2) ?? "", queue)
    })),
  }, () => true) }))
  const activation = Scope.makeUnsafe()
  await Effect.runPromise(holdChatWire(() => wire.client).pipe(Effect.provideService(Scope.Scope, activation)))
  const opened = createRoot(dispose => ({ dispose, chat: createChat(conv) }))
  await settle()
  return {
    chat: opened.chat,
    /** WHICH SESSION THE NODE IS SERVING — the state cell's frame, the only
     *  place this tab is ever told that the conversation under it changed. */
    serving: (session: string) => Queue.offerUnsafe(queues.get("state")!, {
      ...CHAT_OFF, status: "idle", uploadScope: `scope-${session}`,
      session: { id: session, title: null, updatedAt: null },
    }),
    /** THE WHOLE TRANSCRIPT, as the wire ships it on a subscribe and on every
     *  reconnect. */
    snapshot: (entries: ReadonlyArray<readonly [string, unknown]>) =>
      Queue.offerUnsafe(queues.get("transcript")!, { kind: "snapshot", entries }),
    close: async () => {
      opened.dispose(); wire.dispose()
      await Effect.runPromise(Scope.close(activation, Exit.void))
    },
  }
}

test("a reconnect whose window moved past the held rows keeps them", async () => {
  const under = await panel()
  try {
    under.serving("first")
    under.snapshot([said("user:1", 0, "hello"), said("user:2", 1, "again")])
    await settle()
    expect(under.chat.rows()).toEqual(["user:1", "user:2"])
    // The server ships the newest rows only. This snapshot shares no key with
    // what the tab holds and begins ABOVE it: the same conversation, merely
    // grown past the window — so the rows it dropped are still the tab's.
    under.snapshot([said("user:3", 2, "later")])
    await settle()
    expect(under.chat.rows()).toEqual(["user:1", "user:2", "user:3"])
    expect(under.chat.entry("user:1")()?.text).toBe("hello")
    expect(under.chat.earlier()).toBe(0)
  } finally {
    await under.close()
  }
})

/**
 * ...AND THE OTHER ADDRESS, whose session the chat already knows. A
 * conversation opened from history is asked for by its own session, so its
 * subscribe's first frame IS that session's whole transcript — the state
 * cell only confirms it, and may land after the rows have.
 *
 * This is the shape the throttled-link scenario lost: the whole conversation
 * arrived before the state cell named the session, the registration snapshot
 * was skipped, the late session id minted the map again, and the reconnect's
 * newest-window re-ship left the tab holding 60 of 104 rows.
 */
test("a session-bound chat keeps the whole transcript that arrived before the state cell named it", async () => {
  const under = await panel({ agent: "alpha", session: "older" })
  try {
    const whole = Array.from({ length: 104 }, (_, at) => said(`user:${at}`, at, `row ${at}`))
    // The conversation, opened: every row arrives first.
    under.snapshot(whole)
    await settle()
    // ...and the state cell's answer comes after it.
    under.serving("older")
    await settle()
    expect(under.chat.rows().length).toBe(104)
    // A reconnect re-ships the newest window only; the rows above it are the
    // tab's, not the server's.
    under.snapshot(whole.slice(44))
    await settle()
    expect(under.chat.rows().length).toBe(104)
    expect(under.chat.rows()[0]).toBe("user:0")
    expect(under.chat.entry("user:0")()?.text).toBe("row 0")
  } finally {
    await under.close()
  }
})

test("a new session's empty transcript takes the old session's rows away, whichever frame lands first", async () => {
  const under = await panel()
  try {
    under.serving("first")
    under.snapshot([said("user:1", 0, "hello"), said("user:2", 1, "again")])
    await settle()
    expect(under.chat.rows()).toEqual(["user:1", "user:2"])
    // The node is re-pointed at a session that has said nothing yet. Its
    // snapshot is EMPTY — there is no row in it for a rule over rows to read
    // the restart from — and it is folded BEFORE the frame that names the
    // session, which is the order the two subscriptions make no promise about.
    under.snapshot([])
    await settle()
    under.serving("second")
    await settle()
    expect(under.chat.rows()).toEqual([])
    expect(under.chat.entry("user:1")()).toBeUndefined()
    // That session then says something, under the names the last one used: a
    // row id is only stable within its own session.
    under.snapshot([said("user:1", 0, "a fresh start")])
    await settle()
    expect(under.chat.rows()).toEqual(["user:1"])
    expect(under.chat.entry("user:1")()?.text).toBe("a fresh start")
    // ... and the other order, which is what a tab sees when the binding
    // reaches it first: the session is named, its empty transcript follows.
    under.serving("third")
    await settle()
    under.snapshot([])
    await settle()
    expect(under.chat.rows()).toEqual([])
  } finally {
    await under.close()
  }
})
