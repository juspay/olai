import { expect, test } from "bun:test"
import { buildSurfaceClient } from "@kolu/surface/solid"
import { Effect, Exit, Queue, Scope, Stream } from "effect"
import { createRoot, createSignal, flush } from "solid-js"
import type { Conversing } from "../../sessions.ts"
import type { PanelAddress } from "../../wire/session.ts"
import { CHAT_OFF, surface } from "../../wire.ts"
import { holdChatWire } from "../wire.ts"
import { type Chat, DID_NOT_OPEN } from "../chat/state.ts"
import { createConversationUI, type ConversationUI } from "../chat/ui.tsx"
import { draftIn } from "../chat/message-draft.ts"
import { createUnsentWords, rowUnsent } from "../chat/unsent.ts"
import type { Roster } from "./answered.tsx"
import { createFreshStarts } from "./fresh-starts.ts"
import { createAgentReadings, keptAddress } from "./reading.ts"

const settle = async () => { for (let i = 0; i < 8; i++) await Bun.sleep(0); flush() }
const before: Conversing = { agent: "claude", session: "before" }
const after: Conversing = { agent: "claude", session: "after" }

/** The owner over a roster row it can move, a memory per pair, and a new
 *  conversation whose sends are recorded and answered by `took`. Its send
 *  asks the owner first, as `Chat.send` does (`../chat/state.ts`): a message
 *  for a conversation a start is replacing is handed to the start. */
const world = (took: (text: string) => boolean = () => true) => {
  const [row, setRow] = createSignal({ engine: before.agent, session: before.session as string | null })
  const uis = new Map<string, ConversationUI>()
  const ui = (to: PanelAddress) => {
    const key = JSON.stringify("session" in to ? [to.agent, to.session] : ["node", to.node])
    let value = uis.get(key)
    if (value === undefined) { value = createConversationUI(); uis.set(key, value) }
    return value
  }
  const sent: Array<{ readonly to: Conversing; readonly text: string }> = []
  const unsent = createUnsentWords()
  return createRoot((dispose) => {
    const fresh = createFreshStarts({
      at: () => row(),
      ui,
      retainUI: () => () => {},
      unsent,
      lease: (to) => ({
        send: async (text: string) => {
          const start = fresh.replacing(to)
          if (start !== undefined) return await start.carry({ text, context: [] }) === true
          sent.push({ to, text })
          return took(text)
        },
      } as unknown as Chat),
    })
    return { fresh, setRow, ui, sent, unsent, dispose }
  })
}

test("a start answered with the session it replaced sends what it held through that conversation's own Chat, once", async () => {
  const sent: Array<{ readonly text: string }> = []
  const wire = createRoot(dispose => ({ dispose, client: buildSurfaceClient(surface, {
    unary: (_tag, input) => Effect.sync(() => { sent.push(input as { text: string }) }),
    stream: (tag, input) => Stream.callback<unknown>(queue => Effect.sync(() => {
      const to = input as Conversing
      Queue.offerUnsafe(queue, tag.split("/").at(-2) === "state" ? {
        ...CHAT_OFF, status: "idle", uploadScope: `scope-${to.session}`,
        session: { id: to.session, title: null, updatedAt: null },
        talking: { kind: "agent", id: to.agent, name: "Claude Code", steers: false, queues: false, methods: [] },
      } : { kind: "snapshot", entries: [] })
    })),
  }, () => true) }))
  const activation = Scope.makeUnsafe()
  await Effect.runPromise(holdChatWire(() => wire.client).pipe(Effect.provideService(Scope.Scope, activation)))
  const row = { id: "install", engine: before.agent, session: before.session }
  const owner = createRoot(dispose => ({ dispose, reading: createAgentReadings({ at: () => row, rows: () => [], chats: () => null } as unknown as Roster, createUnsentWords()) }))
  const page = createRoot(dispose => ({ dispose, chat: owner.reading.conversation(keptAddress(before), before) }))
  try {
    await settle()
    const end = owner.reading.fresh.begin("install", before)
    const sending = page.chat.send("same chat", [], [])
    await settle()
    expect(sent).toEqual([])
    end({ opened: before })
    expect(await sending).toBe(true)
    expect(sent.map(one => one.text)).toEqual(["same chat"])
    // ...and the chat goes on sending as before.
    expect(await page.chat.send("after it", [], [])).toBe(true)
    expect(sent.map(one => one.text)).toEqual(["same chat", "after it"])
  } finally {
    page.dispose(); owner.dispose(); wire.dispose()
    await Effect.runPromise(Scope.close(activation, Exit.void))
  }
})

test("a change of mind sends what both starts held to the conversation the node ends on, whichever answers first", async () => {
  for (const order of ["overtaken first", "overtaker first"] as const) {
    const w = world()
    const first = w.fresh.begin("install", before)
    const held = [w.fresh.replacing(before)!.carry({ text: "to the first start", context: [] })]
    const second = w.fresh.begin("install", before)
    held.push(w.fresh.replacing(before)!.carry({ text: "to the second start", context: [] }))
    if (order === "overtaken first") first({ none: true })
    second({ opened: after })
    w.setRow({ engine: after.agent, session: after.session })
    flush()
    if (order === "overtaker first") first({ none: true })
    expect(await Promise.all(held)).toEqual([true, true])
    expect(w.sent).toEqual([{ to: after, text: "to the first start" }, { to: after, text: "to the second start" }])
    expect(w.unsent.now(rowUnsent("install"))).toBe("")
    w.dispose()
  }
})

test("a change of mind refused hands what it holds back to the start it overtook, which the node ends on", async () => {
  const w = world()
  const first = w.fresh.begin("install", before)
  const second = w.fresh.begin("install", before)
  const held = w.fresh.replacing(before)!.carry({ text: "for whichever opens", context: [] })
  second({ refused: "That agent could not be fetched." })
  await settle()
  expect(w.sent).toEqual([])
  first({ opened: after })
  w.setRow({ engine: after.agent, session: after.session })
  expect(await held).toBe(true)
  expect(w.sent).toEqual([{ to: after, text: "for whichever opens" }])
  w.dispose()
})

test("a start that stops at a sign-in sends nothing, and puts the words in the box of the conversation the sign-in opens, once each, in order", async () => {
  const w = world()
  const end = w.fresh.begin("install", before)
  const old = w.fresh.replacing(before)!
  const held = [old.carry({ text: "first", context: [] }), old.carry({ text: "second", context: [] })]
  end({ none: true })
  expect(await Promise.all(held)).toEqual([true, true])
  expect(w.fresh.replacing(before)).toBeUndefined()
  // While the sign-in runs the row still names the old conversation, whose
  // draft is not where these words belong.
  await settle()
  expect(draftIn(w.ui(before).messages, before).text()).toBe("")
  expect(w.unsent.now(rowUnsent("install"))).toBe("")
  w.setRow({ engine: after.agent, session: after.session })
  await settle()
  expect(draftIn(w.ui(after).messages, after).text()).toBe("first\nsecond")
  expect(w.unsent.now(rowUnsent("install"))).toBe("")
  expect(w.sent).toEqual([])
  w.dispose()
})

test("a start that stops at a sign-in keeps its words as the node's unsent words when the row moves to no conversation", async () => {
  const w = world()
  const end = w.fresh.begin("install", before)
  const held = w.fresh.replacing(before)!.carry({ text: "kept for the node", context: [] })
  end({ none: true })
  expect(await held).toBe(true)
  w.setRow({ engine: before.agent, session: null })
  await settle()
  expect(w.unsent.now(rowUnsent("install"))).toBe("kept for the node")
  expect(w.sent).toEqual([])
  w.dispose()
})

test("words a sign-in keeps are put nowhere once the activation is taken down", async () => {
  const w = world()
  const end = w.fresh.begin("install", before)
  const held = w.fresh.replacing(before)!.carry({ text: "for nobody", context: [] })
  end({ none: true })
  expect(await held).toBe(true)
  w.dispose()
  w.setRow({ engine: after.agent, session: after.session })
  await settle()
  expect(draftIn(w.ui(after).messages, after).text()).toBe("")
  expect(w.unsent.now(rowUnsent("install"))).toBe("")
})

test("a fresh start holds what is sent to the conversation it replaces, and sends it to the new one in order once the row has moved", async () => {
  const w = world()
  const end = w.fresh.begin("install", before)
  const old = w.fresh.replacing({ ...before, current: true, kept: true })!
  expect(old).toBeDefined()
  expect(w.fresh.replacing({ node: "install" })).toBeDefined()
  expect(w.fresh.replacing({ agent: "claude", session: "earlier" })).toBeUndefined()
  expect(w.fresh.replacing({ node: "another" })).toBeUndefined()
  const first = old.carry({ text: "first", context: [] })
  const second = old.carry({ text: "second", context: ["kitchen"] })
  await settle()
  expect(w.sent).toEqual([])
  end({ opened: after })
  await settle()
  // Nothing goes until the node's row has moved off the old pair.
  expect(w.sent).toEqual([])
  const third = old.carry({ text: "third", context: [] })
  w.setRow({ engine: after.agent, session: after.session })
  flush()
  expect(await Promise.all([first, second, third])).toEqual([true, true, true])
  expect(w.sent).toEqual([{ to: after, text: "first" }, { to: after, text: "second" }, { to: after, text: "third" }])
  expect(w.fresh.replacing(before)).toBeUndefined()
  w.dispose()
})

test("an agent that answers with the identity it had ends the wait at once", async () => {
  const w = world()
  const end = w.fresh.begin("install", before)
  const held = w.fresh.replacing(before)!.carry({ text: "same", context: [] })
  end({ opened: before })
  expect(await held).toBe(true)
  expect(w.sent).toEqual([{ to: before, text: "same" }])
  w.dispose()
})

test("words typed after the confirmation move whole to the new box; words left untouched stay", async () => {
  const touched = world()
  draftIn(touched.ui(before).messages, before).set("kept as it was")
  flush()
  const ending = touched.fresh.begin("install", before)
  draftIn(touched.ui(before).messages, before).set("kept as it was, and more")
  flush()
  ending({ opened: after })
  touched.setRow({ engine: after.agent, session: after.session })
  await settle()
  expect(draftIn(touched.ui(after).messages, after).text()).toBe("kept as it was, and more")
  expect(draftIn(touched.ui(before).messages, before).text()).toBe("")
  touched.dispose()

  const untouched = world()
  draftIn(untouched.ui(before).messages, before).set("kept as it was")
  flush()
  const end = untouched.fresh.begin("install", before)
  end({ opened: after })
  untouched.setRow({ engine: after.agent, session: after.session })
  await settle()
  expect(draftIn(untouched.ui(after).messages, after).text()).toBe("")
  expect(draftIn(untouched.ui(before).messages, before).text()).toBe("kept as it was")
  untouched.dispose()
})

test("one the new conversation refuses is kept in its box with every message after it, none sent after it", async () => {
  const w = world((text) => text !== "second")
  const end = w.fresh.begin("install", before)
  const old = w.fresh.replacing(before)!
  const held = ["first", "second", "third"].map((text) => old.carry({ text, context: [] }))
  end({ opened: after })
  w.setRow({ engine: after.agent, session: after.session })
  expect(await Promise.all(held)).toEqual([true, true, true])
  expect(w.sent.map((one) => one.text)).toEqual(["first", "second"])
  expect(draftIn(w.ui(after).messages, after).text()).toBe("second\nthird")
  w.dispose()
})

test("a refused start sends nothing and hands each message back with the refusal", async () => {
  const w = world()
  const end = w.fresh.begin("install", before)
  const old = w.fresh.replacing(before)!
  const held = [old.carry({ text: "first", context: [] }), old.carry({ text: "second", context: [] })]
  const ended = old.ended()
  end({ refused: "The agent would not start." })
  end({ opened: after })
  await ended
  expect(await Promise.all(held)).toEqual([{ why: "The agent would not start." }, { why: "The agent would not start." }])
  expect(w.sent).toEqual([])
  expect(w.fresh.replacing(before)).toBeUndefined()
  w.dispose()
})

test("an activation taken down mid-start hands every held message back", async () => {
  const w = world()
  w.fresh.begin("install", before)
  const held = w.fresh.replacing(before)!.carry({ text: "first", context: [] })
  w.dispose()
  expect(await held).toEqual({ why: DID_NOT_OPEN })
  expect(w.sent).toEqual([])
})
