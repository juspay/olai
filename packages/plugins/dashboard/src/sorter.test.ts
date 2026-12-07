import { describe, expect, test } from "bun:test"
import type { AttentionEntry, AttentionItem } from "@olai/plugin-api/services"
import { CATALOGUE } from "@olai/widgets"
import { Effect } from "effect"

import { messageOf } from "./message.ts"
import { type Door, type Kept, makeSorter, PAUSE_AFTER, SAID, type Tie } from "./sorter.ts"
import { toolsFor } from "./tools.ts"

const run = <A>(effect: Effect.Effect<A>): Promise<A> => Effect.runPromise(effect)
const MINUTE = 60_000
const TIE: Tie = { engine: "claude", session: "s1" }

/** A world for one sorter: a clock to move, sources to change, a door that
 *  records what it was told, and the record it keeps. */
const world = (options: { readonly kept?: unknown; readonly door?: boolean } = {}) => {
  let now = Date.parse("2026-08-12T09:00:00Z")
  let items: ReadonlyArray<AttentionItem> = [
    { id: "worktop", label: "order the worktop", tone: "alarm", at: "2026-08-09" },
    { id: "alcove", label: "measure the alcove", tone: "quiet", at: "2026-08-12" },
  ]
  let reads = 0
  const told: Array<{ readonly how: "open" | "say"; readonly text: string; readonly readOnly?: unknown }> = []
  let saved: Kept | null = null
  let tokens = 0
  const entry: AttentionEntry = {
    plugin: "journal", key: "journal", said: "Agenda", order: 20,
    read: () => Effect.sync(() => { reads++; return { items } }),
  }
  const door: Door = {
    engines: () => [{ id: "claude", name: "Claude Code" }],
    open: (input) => Effect.sync(() => { told.push({ how: "open", text: input.say, readOnly: input.readOnly }); return { refusal: null } }),
    say: (input) => Effect.sync(() => { told.push({ how: "say", text: input.text }); return true }),
  }
  let chatOn = options.door ?? true
  const sorter = makeSorter({
    now: () => new Date(now).toISOString(),
    entries: () => [entry],
    door: () => chatOn ? door : undefined,
    kept: options.kept,
    save: (kept) => Effect.sync(() => { saved = kept }),
    createNote: Effect.void,
    keeps: "dashboard",
    catalogue: CATALOGUE,
    changed: () => {},
    token: () => `t${++tokens}`,
  })
  return {
    sorter,
    told,
    reads: () => reads,
    saved: () => saved,
    token: () => `t${tokens}`,
    pass: (ms: number) => { now += ms },
    setItems: (next: ReadonlyArray<AttentionItem>) => { items = next },
    chat: (on: boolean) => { chatOn = on },
    done: () => sorter.seen({ kind: "turn", agent: "claude", session: "s1", status: "done" }),
  }
}

/** A world with an agent picked and its first sort finished on a list. */
const sortedWorld = async () => {
  const w = world()
  w.sorter.tieTo(TIE, true)
  expect(await run(w.sorter.pick("claude"))).toBeNull()
  expect(w.sorter.call("list", w.token(), { items: [{ id: "journal:worktop" }] })).toEqual({ ok: true, widgets: 1 })
  await run(w.done())
  return w
}

describe("the message", () => {
  const readings = [{
    plugin: "journal", key: "journal", said: "Agenda",
    items: [{ id: "worktop", label: "order the worktop", detail: "3 days late", at: "2026-08-09" }, { id: "kitchen", label: "kitchen", held: true }],
  }]
  test("opens with the run, the day and the time, and lists each item by its run id", () => {
    const lines = messageOf("tok", { day: "2026-08-12", time: "09:00" }, readings).split("\n")
    expect(lines[0]).toBe("Run: tok")
    expect(lines[1]).toBe("Today is 2026-08-12; it is 09:00 local time.")
    expect(lines).toContain("- [Agenda] id=journal:worktop | label: order the worktop | detail: 3 days late | at: 2026-08-09")
    expect(lines).toContain("- [Agenda] id=journal:kitchen | label: kitchen | (always shown)")
  })
  test("marks a line due on a later day as coming up", () => {
    const later = [{ key: "journal", said: "Agenda", items: [{ id: "tiles", label: "pick the tiles", at: "2026-08-14" }] }]
    expect(messageOf("tok", { day: "2026-08-12", time: "09:00" }, later)).toContain("- [Agenda] id=journal:tiles | label: pick the tiles | at: 2026-08-14 | (coming up)")
  })
  test("says when nothing is waiting", () => {
    expect(messageOf("tok", { day: "2026-08-12", time: "09:00" }, [])).toContain("Nothing is waiting.")
  })
})

describe("the widget tools", () => {
  test("one olai tool per widget in the catalogue handed, refusing a token not the run's", async () => {
    const w = world()
    const tools = toolsFor(CATALOGUE, w.sorter)
    expect(tools.map((tool) => tool.name)).toEqual(CATALOGUE.map((widget) => widget.kind))
    expect(tools.every((tool) => "mutates" in tool && tool.mutates)).toBe(true)
    expect(w.sorter.call("headline", "nobody", { text: "Hi." })).toEqual({ ok: false, refused: SAID.token })
    w.sorter.tieTo(TIE, true)
    await run(w.sorter.pick("claude"))
    expect(w.sorter.call("headline", "t0", { text: "Hi." })).toEqual({ ok: false, refused: SAID.token })
    expect(w.sorter.call("headline", w.token(), { text: "Hi." })).toEqual({ ok: true, widgets: 1 })
  })
})

describe("the timer", () => {
  test("each tick reads the sources", async () => {
    const w = world()
    await run(w.sorter.tick)
    await run(w.sorter.tick)
    await run(w.sorter.tick)
    expect(w.reads()).toBe(3)
  })
  test("no agent, chat off, off, too soon, unchanged, running and paused each start nothing", async () => {
    const w = await sortedWorld()
    const said = () => w.told.length
    const before = said()
    w.pass(20 * MINUTE)
    await run(w.sorter.tick)
    expect(w.sorter.holdOf()).toBe("unchanged")
    w.setItems([{ id: "fresh", label: "call the electrician" }])
    w.sorter.tieTo(null, true)
    await run(w.sorter.tick)
    expect(w.sorter.holdOf()).toBe("no agent")
    w.sorter.tieTo(TIE, true)
    w.chat(false)
    expect(w.sorter.holdOf()).toBe("chat off")
    w.chat(true)
    w.sorter.setEvery("off")
    expect(w.sorter.holdOf()).toBe("off")
    w.sorter.setEvery("1h")
    expect(w.sorter.holdOf()).toBe("too soon")
    w.sorter.setEvery("15m")
    w.pass(PAUSE_AFTER)
    expect(w.sorter.holdOf()).toBe("paused")
    expect(said()).toBe(before)
  })
  test("a changed fingerprint starts exactly one run", async () => {
    const w = await sortedWorld()
    w.pass(20 * MINUTE)
    w.setItems([{ id: "fresh", label: "call the electrician" }])
    await run(w.sorter.tick)
    await run(w.sorter.tick)
    expect(w.told.map((one) => one.how)).toEqual(["open", "say"])
    expect(w.sorter.holdOf()).toBe("running")
  })
  test("Refresh starts a run inside the interval and while paused", async () => {
    const w = await sortedWorld()
    expect(await run(w.sorter.refresh)).toBeNull()
    await run(w.done())
    w.pass(PAUSE_AFTER + MINUTE)
    expect(w.sorter.view().paused).toBe(true)
    expect(await run(w.sorter.refresh)).toBeNull()
    expect(w.told.map((one) => one.how)).toEqual(["open", "say", "say"])
  })
  test("the pause ends when a page opens", async () => {
    const w = await sortedWorld()
    w.pass(PAUSE_AFTER + MINUTE)
    w.setItems([{ id: "fresh", label: "call the electrician" }])
    await run(w.sorter.tick)
    expect(w.sorter.holdOf()).toBe("paused")
    await run(w.sorter.opened("2026-08-13"))
    await run(w.sorter.tick)
    expect(w.told).toHaveLength(2)
  })
})

describe("a run", () => {
  test("opens the Now chat read-only, keeping this plugin's tools and reading only the directory", async () => {
    const w = world()
    w.sorter.tieTo(TIE, true)
    await run(w.sorter.pick("claude"))
    expect(w.told[0]!.readOnly).toEqual({ keeps: "dashboard", reads: "directory" })
  })
  test("ending with an empty draft fails in words and keeps the last dashboard", async () => {
    const w = await sortedWorld()
    const last = w.sorter.view().sorted
    await run(w.sorter.refresh)
    await run(w.done())
    expect(w.sorter.view().failed?.said).toBe(SAID.empty)
    expect(w.sorter.view().sorted).toEqual(last)
  })
  test("with chat off, picking fails in words", async () => {
    const w = world({ door: false })
    expect(await run(w.sorter.pick("claude"))).toBe(SAID.chatOff)
  })
  test("the dashboard survives a reload of the record", async () => {
    const w = await sortedWorld()
    const reloaded = world({ kept: w.saved() })
    expect(reloaded.sorter.view().sorted).toEqual(w.sorter.view().sorted)
    expect(reloaded.saved()).toBeNull()
    expect(w.saved()?.sorted?.widgets).toEqual([{ kind: "list", width: "full", data: { items: [{ id: "journal:worktop" }] } }])
  })
})
