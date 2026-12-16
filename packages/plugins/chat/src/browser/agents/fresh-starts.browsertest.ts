import { expect, test } from "bun:test"
import { createRoot, createSignal, flush } from "solid-js"
import type { Conversing } from "../../sessions.ts"
import type { PanelAddress } from "../../wire/session.ts"
import { type Chat, DID_NOT_OPEN } from "../chat/state.ts"
import { createConversationUI, type ConversationUI } from "../chat/ui.tsx"
import { draftIn } from "../chat/message-draft.ts"
import { createFreshStarts } from "./fresh-starts.ts"

const settle = async () => { for (let i = 0; i < 8; i++) await Bun.sleep(0); flush() }
const before: Conversing = { agent: "claude", session: "before" }
const after: Conversing = { agent: "claude", session: "after" }

/** The owner over a roster row it can move, a memory per pair, and a new
 *  conversation whose sends are recorded and answered by `took`. */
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
  return createRoot((dispose) => {
    const fresh = createFreshStarts({
      at: () => row(),
      ui,
      retainUI: () => () => {},
      lease: (to) => ({ send: async (text: string) => { sent.push({ to, text }); return took(text) } } as unknown as Chat),
    })
    return { fresh, setRow, ui, sent, dispose }
  })
}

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
