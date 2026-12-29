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

/** Open the choosing step the way the palette does: its rows' function run
 *  once, in a scope of its own, with the box's text as a signal. */
const openChoosing = (choosing: PaletteGroup) => createRoot((dispose) => {
  const [typed, setTyped] = createSignal("")
  const children = typeof choosing.children === "function"
    ? choosing.children({ typed, signal: new AbortController().signal })
    : () => choosing.children as ReadonlyArray<PaletteItem>
  const listed = () => children().map((one) => one.id)
  const type = (text: string) => { setTyped(text); flush() }
  return { dispose, children, listed, type }
})

const NONE_AWAKE = "No chat is awake. Only awake chats are offered."

/** The harness's three chats, one with a last line, and one asleep. */
const house = () => [
  row("kitchen", "idle", { title: "kitchen remodel #home" }),
  row("install", "idle", { title: "install the cabinets" }),
  row("order", "idle", {
    title: "order the new cabinets",
    said: { text: "you said: the walnut sample arrived", at: "2026-01-01T00:00:00Z" },
  }),
  row("asleep", "asleep", { title: "bike repair" }),
]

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
  const view = openChoosing(choosing)
  try {
    // AWAKE ONLY, BY NAME: the asleep chat and the item with no chat are not offered.
    expect(view.listed()).toEqual([sayChoice("coast"), sayChoice("garden")])
    expect(view.children()[0]!.place).toBe("Three days, trains only.")
    expect(choosing.hint).toBe("Awake chats only. 1 asleep is not offered.")
    view.type("gard")
    expect(view.listed()).toEqual([sayChoice("garden")])
    // A CHAT THAT WAKES JOINS THE LIST; one that sleeps leaves it.
    view.type("")
    setRows((all) => all.map((one) => one.id === "asleep" ? { ...one, standing: "idle" } : one.id === "garden" ? { ...one, standing: "asleep" } : one))
    flush()
    expect(view.listed()).toEqual([sayChoice("asleep"), sayChoice("coast")])
  } finally { view.dispose() }
})

test("the choosing step matches every typed word in any order, in the name or the line under it, and says when nothing matches", () => {
  const choosing = levelOf(sayRow(rosterOf(house))) as PaletteGroup
  const { dispose, listed, type } = openChoosing(choosing)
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
    // NOTHING FOUND: THE PALETTE DRAWS THE STEP'S OWN WORDS IN THE HINT'S
    // PLACE; the hint itself still says what is offered.
    type("zzzz")
    expect(listed()).toEqual([])
    expect(choosing.unmatched).toBe("No awake chat matches")
    expect(choosing.hint).toBe("Awake chats only. 1 asleep is not offered.")
    type("")
    expect(listed()).toEqual([sayChoice("install"), sayChoice("kitchen"), sayChoice("order")])
    expect(choosing.hint).toBe("Awake chats only. 1 asleep is not offered.")
  } finally { dispose() }
})

test("a word several chats hold lists them all in the list's order, and words from two chats list neither", () => {
  const { dispose, listed, type } = openChoosing(levelOf(sayRow(rosterOf(house))) as PaletteGroup)
  try {
    type("cabinets")
    expect(listed()).toEqual([sayChoice("install"), sayChoice("order")])
    // KITCHEN IS IN ONE CHAT'S NAME AND WALNUT IN ANOTHER'S LINE.
    type("kitchen walnut")
    expect(listed()).toEqual([])
  } finally { dispose() }
})

test("spaces before, between and after words part them and are never one, and case is folded in the line too", () => {
  const { dispose, listed, type } = openChoosing(levelOf(sayRow(rosterOf(house))) as PaletteGroup)
  try {
    type("  order   cabinets ")
    expect(listed()).toEqual([sayChoice("order")])
    // SPACES ONLY ARE NO WORDS: every chat is listed.
    type("   ")
    expect(listed()).toEqual([sayChoice("install"), sayChoice("kitchen"), sayChoice("order")])
    type("WALNUT")
    expect(listed()).toEqual([sayChoice("order")])
  } finally { dispose() }
})

test("a name in another script is found typed in the other case, and a full-width space parts two words", () => {
  const rows = () => [
    row("shelves", "idle", { title: "Полки для кладовой" }),
    row("kitchen", "idle", { title: "kitchen remodel #home" }),
  ]
  const { dispose, listed, type } = openChoosing(levelOf(sayRow(rosterOf(rows))) as PaletteGroup)
  try {
    type("ПОЛКИ")
    expect(listed()).toEqual([sayChoice("shelves")])
    type("кладовой\u3000полки")
    expect(listed()).toEqual([sayChoice("shelves")])
  } finally { dispose() }
})

test("with no chat awake the hint and the line for nothing found say the same sentence", () => {
  const rows = () => [row("asleep", "asleep", { title: "bike repair" })]
  const choosing = levelOf(sayRow(rosterOf(rows))) as PaletteGroup
  const { dispose, listed, type } = openChoosing(choosing)
  try {
    expect(listed()).toEqual([])
    expect(choosing.hint).toBe(NONE_AWAKE)
    type("kitchen")
    expect(listed()).toEqual([])
    expect(choosing.hint).toBe(NONE_AWAKE)
    expect(choosing.unmatched).toBe(NONE_AWAKE)
  } finally { dispose() }
})

test("a keystroke that leaves the chats listed unchanged keeps the list it handed back before", () => {
  const rows = () => [
    row("coast", "idle", { title: "Coast trip", said: { text: "Three days, trains only.", at: "2026-01-01T00:00:00Z" } }),
  ]
  const { dispose, children, type } = openChoosing(levelOf(sayRow(rosterOf(rows))) as PaletteGroup)
  try {
    type("coast")
    const matched = children()
    expect(matched.map((one) => one.id)).toEqual([sayChoice("coast")])
    // THE SAME ROW, TYPED AGAIN IN ANOTHER CASE AND WITH A TRAILING SPACE.
    type("COAST ")
    expect(children()).toBe(matched)
    // MORE LETTERS OF THE SAME MATCH.
    type("coa")
    const shorter = children()
    type("coas")
    expect(children()).toBe(shorter)
  } finally { dispose() }
})

test("a key reads the roster no further and rebuilds no row, and emptying the box lists the rows it started with", () => {
  let reads = 0
  const [rows] = createSignal<ReadonlyArray<Row>>(house())
  const roster = rosterOf(() => { reads++; return rows() })
  const { dispose, children, type } = openChoosing(levelOf(sayRow(roster)) as PaletteGroup)
  try {
    const first = children()
    const order = first.find((one) => one.id === sayChoice("order"))!
    const before = reads
    type("o")
    type("or")
    type("order cab")
    expect(children()).toEqual([order])
    expect(children()[0]).toBe(order)
    type("")
    expect(children()).toBe(first)
    expect(reads).toBe(before)
  } finally { dispose() }
})

test("a step whose opening is gone holds nothing of it: its lines answer from the roster alone", () => {
  const [rows, setRows] = createSignal<ReadonlyArray<Row>>(house())
  const choosing = levelOf(sayRow(rosterOf(rows))) as PaletteGroup
  const { dispose, listed, type } = openChoosing(choosing)
  type("zzzz")
  expect(listed()).toEqual([])
  dispose()
  expect(choosing.hint).toBe("Awake chats only. 1 asleep is not offered.")
  expect(choosing.unmatched).toBe("No awake chat matches")
  setRows((all) => all.map((one) => ({ ...one, standing: "asleep" })))
  flush()
  expect(choosing.hint).toBe(NONE_AWAKE)
  expect(choosing.unmatched).toBe(NONE_AWAKE)
  // A FRESH OPENING STARTS FROM NOTHING TYPED.
  setRows(house())
  flush()
  const again = openChoosing(choosing)
  try {
    expect(again.listed()).toEqual([sayChoice("install"), sayChoice("kitchen"), sayChoice("order")])
  } finally { again.dispose() }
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
