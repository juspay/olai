import type { Chat } from "../chat/state.ts"
import { expect, test } from "bun:test"
import { buildSurfaceClient } from "@kolu/surface/solid"
import { Effect, Exit, Queue, Scope, Stream } from "effect"
import { createRoot, createSignal, flush } from "solid-js"
import { CHAT_OFF, surface, type Conversing } from "../../wire.ts"
import { holdChatWire } from "../wire.ts"
import type { Roster } from "./answered.tsx"
import { createAgentReadings, joinConversation } from "./reading.ts"
import { createUnsentWords } from "../chat/unsent.ts"
import type { Row, Standing } from "./roster.ts"

const settle = async () => { for (let i = 0; i < 8; i++) await Bun.sleep(0) }

test("palette ancestor metadata shares the conversation's UI, not its pending node UI", () => {
  createRoot(dispose => {
    try {
      // No roster query is needed to acquire a draft owner.
      const reading = createAgentReadings({ rows: () => [], chats: () => null } as unknown as Roster, createUnsentWords())
      const ancestor = { node: "install", file: "house.olai", agent: "claude", session: "stored" }
      const conversation = reading.ui({ agent: ancestor.agent, session: ancestor.session })
      expect(reading.ui(ancestor)).toBe(conversation)
      expect(reading.ui({ node: ancestor.node })).not.toBe(conversation)
      expect(reading.ui({ node: "another" })).not.toBe(reading.ui({ node: ancestor.node }))
    } finally { dispose() }
  })
})


test("the last reader releases empty UI and a pending send releases after completion", async () => {
  const owner = createRoot(dispose => ({ dispose, reading: createAgentReadings({ rows: () => [], chats: () => null } as unknown as Roster, createUnsentWords()) }))
  const pair = { agent: "claude", session: "session" }
  const ui = owner.reading.ui(pair)
  const first = createRoot(dispose => {
    joinConversation(() => owner.reading, () => "node", () => ({ ui } as Chat), () => true)
    return dispose
  })
  const second = createRoot(dispose => {
    joinConversation(() => owner.reading, () => "node", () => ({ ui } as Chat), () => true)
    return dispose
  })
  first()
  flush()
  expect(owner.reading.ui(pair)).toBe(ui)
  ui.pendingSends[1](1)
  second()
  flush()
  expect(owner.reading.ui(pair)).toBe(ui)
  await Promise.resolve()
  flush()
  ui.pendingSends[1](0)
  flush()
  expect(owner.reading.ui(pair)).not.toBe(ui)
  owner.dispose()
})

test("UI leases retain folds, armed context, previews and starting operations", async () => {
  const owner = createRoot(dispose => ({ dispose, reading: createAgentReadings({ rows: () => [], chats: () => null } as unknown as Roster, createUnsentWords()) }))
  const pair = { agent: "claude", session: "kept" }
  try {
    const ui = owner.reading.ui(pair)
    const release = owner.reading.retainUI(ui)
    ui.folds.toggleFold("tool")
    ui.armed.armNode("node")
    ui.previewing.togglePreview("child")
    ui.starting[1](1)
    flush()
    release()
    await Promise.resolve()
    flush()
    expect(owner.reading.ui(pair)).toBe(ui)
    ui.folds.toggleFold("tool")
    ui.armed.disarmNode("node")
    ui.previewing.togglePreview("child")
    flush()
    expect(owner.reading.ui(pair)).toBe(ui)
    ui.starting[1](0)
    flush()
    expect(owner.reading.ui(pair)).not.toBe(ui)
  } finally { owner.dispose() }
})

test("a same-update UI handover acquires before empty state can be evicted", async () => {
  const owner = createRoot(dispose => ({ dispose, reading: createAgentReadings({ rows: () => [], chats: () => null } as unknown as Roster, createUnsentWords()) }))
  const pair = { agent: "claude", session: "handover" }
  try {
    const ui = owner.reading.ui(pair)
    const first = owner.reading.retainUI(ui)
    first()
    const second = owner.reading.retainUI(owner.reading.ui(pair))
    await Promise.resolve()
    expect(owner.reading.ui(pair)).toBe(ui)
    second()
    await Promise.resolve()
    expect(owner.reading.ui(pair)).not.toBe(ui)
  } finally { owner.dispose() }
})

/**
 * EVERY AWAKE CHAT STAYS LOADED: the activation holds the conversation of each
 * awake agent, so a page leaving it disposes nothing, and only the agent
 * sleeping, its chat closing or chat withdrawing ends the three subscriptions.
 */
test("an awake chat's conversation outlives its page and ends when it sleeps, closes or chat withdraws", async () => {
  // WHICH STREAMS ARE OPEN, by session and member: the wire's own answer to
  // "is this conversation still held", rather than a peek at a private map.
  const open = new Set<string>()
  const wire = createRoot(dispose => ({ dispose, client: buildSurfaceClient(surface, {
    unary: () => Effect.void,
    stream: (tag, input) => Stream.callback<unknown>(queue => Effect.acquireRelease(
      Effect.sync(() => {
        const to = input as Conversing
        const member = tag.split("/").at(-2)
        Queue.offerUnsafe(queue, member === "state"
          ? { ...CHAT_OFF, status: "idle", session: { id: to.session, title: null, updatedAt: null } }
          : { kind: "snapshot", entries: [] })
        const key = `${to.session}/${member}`
        open.add(key)
        return key
      }), key => Effect.sync(() => { open.delete(key) }))),
  }, () => true) }))
  const activation = Scope.makeUnsafe()
  await Effect.runPromise(holdChatWire(() => wire.client).pipe(Effect.provideService(Scope.Scope, activation)))
  const row = (id: string, session: string, standing: Standing) =>
    ({ id, engine: "claude", session, standing, unread: false }) as unknown as Row
  const [rows, setRows] = createSignal<ReadonlyArray<Row>>([
    row("kitchen", "one", "idle"), row("order", "two", "working"), row("install", "three", "asleep"),
  ])
  const roster = { rows, at: (key: string) => rows().find(one => one.id === key), chats: () => null } as unknown as Roster
  const sessions = () => [...new Set([...open].map(key => key.split("/")[0]))].toSorted()
  const owner = createRoot(dispose => ({ dispose, reading: createAgentReadings(roster, createUnsentWords()) }))
  try {
    await settle()
    expect(sessions()).toEqual(["one", "two"])
    expect([...open].filter(key => key.startsWith("one/")).toSorted()).toEqual(["one/saying", "one/state", "one/transcript"])
    // A PAGE asks by the same key and is handed the held conversation; its
    // leaving takes nothing with it.
    const pair = { agent: "claude", session: "one" }
    const page = createRoot(dispose => ({ dispose, chat: owner.reading.conversation({ ...pair, current: true }, pair) }))
    const again = createRoot(dispose => ({ dispose, chat: owner.reading.conversation({ ...pair, current: true }, pair) }))
    expect(again.chat).toBe(page.chat)
    page.dispose()
    again.dispose()
    await settle()
    expect(sessions()).toEqual(["one", "two"])
    // SLEEPING ends it.
    setRows(all => all.map(one => one.id === "kitchen" ? row("kitchen", "one", "asleep") : one))
    flush()
    await settle()
    expect(sessions()).toEqual(["two"])
    // ...and so does CLOSING: the row goes.
    setRows(all => all.filter(one => one.id !== "order"))
    flush()
    await settle()
    expect(sessions()).toEqual([])
    // A chat that wakes is held, and WITHDRAWAL ends it.
    setRows(all => all.map(one => one.id === "install" ? row("install", "three", "waking") : one))
    flush()
    await settle()
    expect(sessions()).toEqual(["three"])
    owner.dispose()
    await settle()
    expect(sessions()).toEqual([])
  } finally {
    owner.dispose(); wire.dispose()
    await Effect.runPromise(Scope.close(activation, Exit.void))
  }
})
