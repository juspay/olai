/**
 * SAY TO A CHAT AS A PLAIN VALUE — the palette row, its choosing step and an
 * aimed step, asked the way the palette asks them (`./say.tsx`).
 *
 * Under the browser condition because the steps' rows are memos, and a
 * server-resolved run never re-runs one.
 */
import { expect, test } from "bun:test"
import { createRoot, createSignal, flush } from "solid-js"
import type { PaletteGroup, PaletteItem, PaletteValue } from "olai-plugin-navigation/contract"

import type { PanelAddress } from "../../wire/session.ts"
import { createMessageMemory, draftIn } from "../chat/message-draft.ts"
import { createUnsentWords, holdUnsentWords, rowUnsent, type UnsentWords } from "../chat/unsent.ts"
import type { Roster } from "./answered.tsx"
import { holdAgentReadings, type AgentReadings } from "./reading.ts"
import type { Row, Standing } from "./roster.ts"
import { SAY_ROW, sayChoice, sayRow } from "./say.tsx"

const row = (id: string, standing: Standing, over: Partial<Row> = {}): Row => ({
  id, kind: "node", file: "a.olai", title: id, engine: "one", session: `s-${id}`, memory: 0, waiting: 0, standing,
  said: null, seen: null, unread: false, sleeps: false, sleep: null, ...over,
}) as Row

const rosterOf = (rows: () => ReadonlyArray<Row>) => ({
  rows,
  at: (key: string) => rows().find((one) => one.id === key),
  named: (one: Row) => ({ name: one.title }),
  engines: () => [],
}) as unknown as Roster

const levelOf = (item: PaletteItem) => {
  if (item.action.kind !== "level") throw new Error(`${item.id} opens no step`)
  return item.action.level
}

test("the palette row opens a step listing the awake chats in the list's order, nothing chosen, narrowed by what is typed", () => {
  const [rows, setRows] = createSignal<ReadonlyArray<Row>>([
    row("garden", "working", { title: "Garden beds" }),
    row("asleep", "asleep", { title: "Bike repair" }),
    row("coast", "idle", { title: "Coast trip", said: { text: "Three days, trains only.", at: "2026-01-01T00:00:00Z" } }),
    row("unbound", "unbound", { session: null, title: "Nothing yet" }),
  ])
  const item = sayRow(rosterOf(rows))
  expect(item.id).toBe(SAY_ROW)
  const choosing = levelOf(item) as PaletteGroup
  expect(choosing.kind).toBe("group")
  expect(choosing.unchosen).toBe(true)
  const view = createRoot((dispose) => {
    const [typed, setTyped] = createSignal("")
    const children = typeof choosing.children === "function"
      ? choosing.children({ typed, signal: new AbortController().signal })
      : () => choosing.children as ReadonlyArray<PaletteItem>
    return { dispose, setTyped, children }
  })
  try {
    // AWAKE ONLY, BY NAME: the asleep chat and the item with no chat are not offered.
    expect(view.children().map((one) => one.id)).toEqual([sayChoice("coast"), sayChoice("garden")])
    expect(view.children()[0]!.place).toBe("Three days, trains only.")
    expect(choosing.hint).toBe("Awake chats only. 1 asleep is not offered.")
    view.setTyped("gard")
    flush()
    expect(view.children().map((one) => one.id)).toEqual([sayChoice("garden")])
    // A CHAT THAT WAKES JOINS THE LIST; one that sleeps leaves it.
    view.setTyped("")
    setRows((all) => all.map((one) => one.id === "asleep" ? { ...one, standing: "idle" } : one.id === "garden" ? { ...one, standing: "asleep" } : one))
    flush()
    expect(view.children().map((one) => one.id)).toEqual([sayChoice("asleep"), sayChoice("coast")])
  } finally { view.dispose() }
})

test("the choosing step matches every typed word in any order, in the name or the line under it, and says when nothing matches", () => {
  const rows = () => [
    row("kitchen", "idle", { title: "kitchen remodel #home" }),
    row("install", "idle", { title: "install the cabinets" }),
    row("order", "idle", {
      title: "order the new cabinets",
      said: { text: "you said: the walnut sample arrived", at: "2026-01-01T00:00:00Z" },
    }),
    row("asleep", "asleep", { title: "bike repair" }),
  ]
  const choosing = levelOf(sayRow(rosterOf(rows))) as PaletteGroup
  const view = createRoot((dispose) => {
    const [typed, setTyped] = createSignal("")
    const children = typeof choosing.children === "function"
      ? choosing.children({ typed, signal: new AbortController().signal })
      : () => choosing.children as ReadonlyArray<PaletteItem>
    return { dispose, setTyped, children }
  })
  const listed = () => view.children().map((one) => one.id)
  const type = (text: string) => { view.setTyped(text); flush() }
  try {
    expect(choosing.hint).toBe("Awake chats only. 1 asleep is not offered.")
    // WORDS NEED NOT BE SIDE BY SIDE, NOR IN THE NAME'S ORDER.
    type("new cabinets")
    expect(listed()).toEqual([sayChoice("order")])
    type("order cabinets")
    expect(listed()).toEqual([sayChoice("order")])
    type("cabinets order")
    expect(listed()).toEqual([sayChoice("order")])
    // A WORD IS FOUND IN THE NAME OR IN THE LINE SHOWN UNDER IT.
    type("walnut")
    expect(listed()).toEqual([sayChoice("order")])
    type("sample")
    expect(listed()).toEqual([sayChoice("order")])
    type("order walnut")
    expect(listed()).toEqual([sayChoice("order")])
    expect(choosing.hint).toBe("Awake chats only. 1 asleep is not offered.")
    // NOTHING FOUND: THE LINE SAYS SO IN PLACE OF THE AWAKE-ONLY LINE.
    type("zzzz")
    expect(listed()).toEqual([])
    expect(choosing.hint).toBe("No awake chat matches")
    type("")
    expect(listed()).toEqual([sayChoice("install"), sayChoice("kitchen"), sayChoice("order")])
    expect(choosing.hint).toBe("Awake chats only. 1 asleep is not offered.")
  } finally { view.dispose() }
})

test("a keystroke that leaves the chats listed unchanged keeps the list it handed back before", () => {
  const rows = () => [
    row("coast", "idle", { title: "Coast trip", said: { text: "Three days, trains only.", at: "2026-01-01T00:00:00Z" } }),
  ]
  const choosing = levelOf(sayRow(rosterOf(rows))) as PaletteGroup
  const view = createRoot((dispose) => {
    const [typed, setTyped] = createSignal("")
    const children = typeof choosing.children === "function"
      ? choosing.children({ typed, signal: new AbortController().signal })
      : () => choosing.children as ReadonlyArray<PaletteItem>
    return { dispose, setTyped, children }
  })
  try {
    view.setTyped("coast")
    flush()
    const matched = view.children()
    expect(matched.map((one) => one.id)).toEqual([sayChoice("coast")])
    // THE SAME ROW, TYPED AGAIN IN ANOTHER CASE AND WITH A TRAILING SPACE.
    view.setTyped("COAST ")
    flush()
    expect(view.children()).toBe(matched)
  } finally { view.dispose() }
})

test("an aimed step names its chat on both ways to send, and with nothing typed Enter does nothing", async () => {
  const rows = () => [row("garden", "idle", { title: "Garden beds" })]
  const choosing = levelOf(sayRow(rosterOf(rows))) as PaletteGroup
  const view = createRoot((dispose) => ({
    dispose,
    children: typeof choosing.children === "function"
      ? choosing.children({ typed: () => "", signal: new AbortController().signal })
      : () => [],
  }))
  try {
    const aimed = levelOf(view.children()[0]!) as PaletteValue
    expect(aimed.kind).toBe("value")
    expect(aimed.submitLabel).toBe("Send to Garden beds, stay here")
    expect(aimed.second?.label).toBe("Send and open Garden beds")
    expect(await aimed.submit("   ", undefined, new AbortController().signal, false, () => null)).toEqual({ keepOpen: true })
  } finally { view.dispose() }
})

test("opening an aimed step asks for the conversation by the key chat's activation already holds it by", () => {
  const asked: Array<PanelAddress> = []
  const rows = () => [row("garden", "idle", { title: "Garden beds", engine: "one", session: "s-garden" })]
  const fake = {
    conversation: (to: PanelAddress) => { asked.push(to); return { ui: { messages: new Map() } } },
    ui: () => ({ messages: new Map() }),
  } as unknown as AgentReadings
  const release = holdAgentReadings(fake)
  flush()
  const choosing = levelOf(sayRow(rosterOf(rows))) as PaletteGroup
  const view = createRoot((dispose) => {
    const children = typeof choosing.children === "function"
      ? choosing.children({ typed: () => "", signal: new AbortController().signal })
      : () => []
    const aimed = levelOf(children()[0]!) as PaletteValue
    // WHAT THE STEP HOLDS WHILE IT IS OPEN, and it offers no options.
    aimed.open?.({ typed: () => "", signal: new AbortController().signal })
    return { dispose, options: aimed.options }
  })
  try {
    flush()
    // THE SAME KEY `awakeLeases` HOLDS IT BY: the node's current session, kept —
    // so the lease shares the conversation and no subscription is added.
    expect(asked).toEqual([{ agent: "one", session: "s-garden", current: true, kept: true }])
    expect(view.options).toBeUndefined()
  } finally { view.dispose(); release() }
})

/**
 * WHAT A CLOSING STEP HANDS BACK. Words typed to a chat that is not open leave
 * its conversation's draft for the unsent words, in the undo the step's
 * settled step returns; both outlive the step. The `say.draft` apply runs
 * before that settled step, so a step dropped before either ran moves
 * nothing. The development build's preload fails each case on any diagnostic.
 */
const withStep = (
  open: boolean,
  run: (step: (typed: () => string) => () => void, words: UnsentWords, draft: { readonly text: () => string; readonly set: (text: string) => void }) => void,
): void => {
  const messages = createMessageMemory()
  const state = { unopened: null, closed: !open, uploadScope: "invented-scope" }
  const fake = {
    conversation: () => ({ ui: { messages }, state: () => state }),
    ui: () => ({ messages }),
  } as unknown as AgentReadings
  const words = createRoot(() => createUnsentWords())
  const releaseWords = holdUnsentWords(words)
  const releaseReadings = holdAgentReadings(fake)
  flush()
  const rows = () => [row("garden", "idle", { title: "Garden beds", engine: "one", session: "s-garden" })]
  const step = (typed: () => string) => createRoot((dispose) => {
    const choosing = levelOf(sayRow(rosterOf(rows))) as PaletteGroup
    const children = typeof choosing.children === "function"
      ? choosing.children({ typed: () => "", signal: new AbortController().signal })
      : () => []
    const aimed = levelOf(children()[0]!) as PaletteValue
    aimed.open?.({ typed, signal: new AbortController().signal })
    return dispose
  })
  try {
    run(step, words, draftIn(messages, { agent: "one", session: "s-garden" }))
  } finally { releaseReadings(); releaseWords() }
}

test("words typed to a chat that is not open are kept for it when the step closes", () => {
  withStep(false, (step, words, draft) => {
    const close = step(() => "water the beans")
    flush()
    expect(draft.text()).toBe("water the beans")
    close()
    flush()
    expect(words.now(rowUnsent("garden"))).toBe("water the beans")
    expect(draft.text()).toBe("")
  })
})

test("an open chat keeps its draft when the step closes", () => {
  withStep(true, (step, words, draft) => {
    const close = step(() => "prune the roses")
    flush()
    close()
    flush()
    expect(draft.text()).toBe("prune the roses")
    expect(words.now(rowUnsent("garden"))).toBe("")
  })
})

test("a step opened and dropped before it settled moves nothing", () => {
  withStep(false, (step, words, draft) => {
    step(() => "never drawn")()
    flush()
    expect(draft.text()).toBe("")
    expect(words.now(rowUnsent("garden"))).toBe("")
  })
})
