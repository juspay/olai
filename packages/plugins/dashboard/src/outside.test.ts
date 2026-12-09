import { expect, test } from "bun:test"
import { UsageFailure } from "@olai/format"
import type { AttentionEntry, AttentionItem } from "@olai/plugin-api/services"
import type { Tool } from "@olai/ops"
import { CATALOGUE } from "@olai/widgets"
import { Effect } from "effect"

import { cellOf } from "./frame.ts"
import type { ReadSource } from "./lines.ts"
import { type Outside, outsideOf, VERSION } from "./outside.ts"
import { NOT_SERVING, readToolFor, tools } from "./read-tool.ts"
import { type Kept, makeUpdater, PAUSE_AFTER, type Tie } from "./updater.ts"
import { NOTHING_READ, type Now } from "./wire.ts"

const TODAY = "2026-08-12"
const AS_OF = "2026-08-12T09:14:10Z"
const reading = (now: Now) => outsideOf(now, CATALOGUE, TODAY, AS_OF)

/** The verb's own answer, called the way a surface tool is called. */
const answerOf = (tool: Tool) =>
  tool.kind === "surface" ? tool.call(undefined as never, {} as never, null) : Effect.die(`${tool.name} is not a surface verb`)

const SOURCES: ReadonlyArray<ReadSource> = [
  { plugin: "post", key: "post", said: "Post", items: [
    { id: "kitchen", label: "cabinets", detail: "a parcel to collect", href: "/cabinets.md", tone: "notice", at: "2026-08-12T09:02:00Z" },
    { id: "budget", label: "budget" },
    { id: "plan", label: "plan" },
  ] },
  { plugin: "journal", key: "journal", said: "Agenda", items: [
    { id: "worktop", label: "order the worktop", detail: "3 days ago", href: "/house.olai#a1b2c3", tone: "alarm", at: "2026-08-09" },
    { id: "alcove", label: "measure the alcove", at: "2026-08-12" },
  ] },
  { plugin: "letters", key: "letters", said: "Letters", items: [{ id: "quote", label: "the worktop quote", at: "2026-08-12T08:40:00Z" }] },
]

const KNOWN = ["post:kitchen", "post:budget", "post:plan", "journal:worktop", "journal:alcove", "letters:quote"]

/** One dashboard holding a widget of every kind in the catalogue, as the
 *  server keeps it: with what the update was given, which no reader is sent. */
type KeptUpdate = NonNullable<Now["updated"]> & { readonly known: ReadonlyArray<string> }
const UPDATED: KeptUpdate = {
  widgets: [
    { kind: "headline", width: "full", data: { text: "The worktop quote came in this morning." } },
    { kind: "focus", width: "full", data: { id: "journal:worktop", why: "Three days late, and no longer blocked." } },
    { kind: "list", width: "half", data: { title: "Kitchen", items: [{ id: "post:kitchen", why: "Collect it today." }, { id: "letters:quote" }] } },
    { kind: "timeline", width: "half", data: { ids: ["journal:alcove"] } },
    { kind: "tally", width: "full", data: { tiles: [{ source: "Agenda" }, { title: "unread letters", ids: ["letters:quote"] }] } },
  ],
  at: "2026-08-12T09:12:00Z",
  known: KNOWN,
  count: KNOWN.length,
}

const CLAUDE = { engine: "claude", name: "Claude Code" }

/** A `Now` as the server makes it: these fields, and the lines and counts it
 *  reads off `sources`, the lists it holds, on `today`. */
const nowOf = (fields: Partial<Omit<Now, "updated">> & { readonly updated?: KeptUpdate | null }, sources: ReadonlyArray<ReadSource> = SOURCES, today = TODAY): Now => {
  const { updated = null, ...rest } = fields
  const base = { ...NOTHING_READ, ...rest, updated: updated === null ? null : { widgets: updated.widgets, at: updated.at, count: updated.count } }
  return { ...base, ...cellOf(sources, updated, CATALOGUE, today) }
}
const RUNNING = { at: "2026-08-12T09:10:00Z", count: 6 }

/** With no agent picked Now holds no list. */
const NONE: Now = nowOf({}, [])
const PICKED: Now = nowOf({ agent: CLAUDE })
const WHOLE: Now = nowOf({ agent: CLAUDE, updated: UPDATED })

test("with no agent Now holds no list: nothing needs you, nothing is counted, and no time is said", () => {
  const said = reading(NONE)
  expect(said.version).toBe(VERSION)
  expect(said.agent).toBeNull()
  expect(said.updating).toBe(false)
  expect(said.updatedAt).toBeNull()
  expect(said.failed).toBeNull()
  expect(said.headline).toBeNull()
  expect(said.widgets).toEqual([])
  expect(said.needsYou).toEqual([])
  expect(said.count).toBe(0)
  expect(said.waiting).toEqual([])
  expect(said.asOf).toBeNull()
})

test("with no agent picked a stored dashboard is not read: no widget, no line, no count", () => {
  const said = reading(nowOf({ updated: UPDATED }, []))
  expect(said.agent).toBeNull()
  expect(said.widgets).toEqual([])
  expect(said.headline).toBeNull()
  expect(said.needsYou).toEqual([])
  expect(said.waiting).toEqual([])
  // Even were a list held while a first pick reads, no line and no count is said.
  const reading2 = reading(nowOf({ updated: UPDATED }))
  expect([reading2.needsYou, reading2.widgets, reading2.waiting, reading2.asOf]).toEqual([[], [], [], null])
})

/** The same lines, with one that falls on a later day. */
const LATER: ReadonlyArray<ReadSource> = SOURCES.map((source) => source.said === "Agenda"
  ? { ...source, items: [...source.items, { id: "joiner", label: "the joiner starts", at: "2026-08-20" }] }
  : source)

test("a line that is only coming up is neither waiting on you nor counted", () => {
  const said = reading(nowOf({ agent: CLAUDE }, LATER))
  expect(said.needsYou).toEqual([])
  expect(said.waiting.map((one) => [one.source, one.count])).toEqual([["Post", 3], ["Agenda", 2], ["Letters", 1]])
  // On the day it falls on, the same line is waiting like any other.
  expect(outsideOf(nowOf({ agent: CLAUDE }, LATER, "2026-08-20"), CATALOGUE, "2026-08-20", AS_OF).waiting.map((one) => [one.source, one.count]))
    .toEqual([["Post", 3], ["Agenda", 3], ["Letters", 1]])
})

test("a coming-up line the agent put on the page is on it, and counted nowhere else", () => {
  const placed = nowOf({
    agent: CLAUDE,
    updated: {
      ...UPDATED,
      widgets: UPDATED.widgets.map((widget) =>
        widget.kind === "timeline" ? { ...widget, data: { ids: ["journal:alcove", "journal:joiner"] } } : widget),
      known: [...KNOWN, "journal:joiner"],
    },
  }, LATER)
  const said = reading(placed)
  expect(said.needsYou.map((line) => line.label)).toEqual([
    "order the worktop", "cabinets", "the worktop quote", "measure the alcove", "the joiner starts",
  ])
  expect(said.count).toBe(5)
  // Two lines the update knew, placed by no widget, are counted.
  expect(said.waiting).toEqual([{ source: "Post", count: 2, new: 0 }])
})

test("the first update is running, with nothing updated yet: no line needs you, and every line is counted as new", () => {
  const said = reading({ ...PICKED, updating: RUNNING })
  expect(said.agent).toBe("Claude Code")
  expect(said.updating).toBe(true)
  expect(said.updatedAt).toBeNull()
  expect(said.widgets).toEqual([])
  expect(said.count).toBe(0)
  expect(said.waiting).toEqual([
    { source: "Post", count: 3, new: 3 }, { source: "Agenda", count: 2, new: 2 }, { source: "Letters", count: 1, new: 1 },
  ])
  expect(said.asOf).toBe(AS_OF)
})

test("a dashboard of every widget kind reads back in page order, each widget pointing into needsYou", () => {
  const said = reading(WHOLE)
  // Widget by widget, each line once, and nothing a widget does not place.
  expect(said.needsYou.map((line) => line.label)).toEqual([
    "order the worktop", "cabinets", "the worktop quote", "measure the alcove",
  ])
  expect(said.count).toBe(4)
  expect(said.headline).toBe("The worktop quote came in this morning.")
  expect(said.updatedAt).toBe("2026-08-12T09:12:00Z")
  expect(said.needsYou[0]).toEqual({
    source: "Agenda", label: "order the worktop", detail: "3 days ago",
    why: "Three days late, and no longer blocked.", href: "/house.olai#a1b2c3", tone: "alarm", at: "2026-08-09",
  })
  expect(said.needsYou[1]!.why).toBe("Collect it today.")
  expect(said.widgets).toEqual([
    { kind: "headline", width: "full", text: "The worktop quote came in this morning." },
    { kind: "focus", width: "full", items: [0] },
    { kind: "list", width: "half", title: "Kitchen", items: [1, 2] },
    { kind: "timeline", width: "half", items: [3] },
    { kind: "tally", width: "full", tiles: [{ title: "Agenda", count: 2 }, { title: "unread letters", count: 1 }] },
  ])
  // The lines of a source that are not in needsYou, and no entry for a source
  // with none.
  expect(said.waiting).toEqual([{ source: "Post", count: 2, new: 0 }])
  // No line no widget places is in the value, and so in the reading.
  for (const label of ["budget", "plan"]) {
    expect(JSON.stringify(WHOLE)).not.toContain(`"${label}"`)
    expect(JSON.stringify(said)).not.toContain(`"${label}"`)
  }
})

test("updating again keeps the dashboard it has, and says an update is running", () => {
  const said = reading({ ...WHOLE, updating: { at: "2026-08-12T09:20:00Z", count: 6 } })
  expect(said.updating).toBe(true)
  expect(said.updatedAt).toBe("2026-08-12T09:12:00Z")
  expect(said.widgets).toHaveLength(5)
  expect(said.count).toBe(4)
})

test("paused and failed are each said, and a failure keeps the dashboard", () => {
  const paused = reading({ ...WHOLE, paused: true })
  expect(paused.paused).toBe(true)
  expect(paused.count).toBe(4)
  const failed = reading({ ...WHOLE, failed: { at: "2026-08-12T09:18:00Z", said: "The agent finished without sending a widget olai could show." } })
  expect(failed.failed).toEqual({ at: "2026-08-12T09:18:00Z", said: "The agent finished without sending a widget olai could show." })
  expect(failed.widgets).toHaveLength(5)
})

test("a widget with no line left is absent, and the lines after it move up", () => {
  const dealt = nowOf({ agent: CLAUDE, updated: UPDATED }, SOURCES.map((source) => ({ ...source, items: source.items.filter((line) => line.id !== "alcove") })))
  const said = reading(dealt)
  expect(said.widgets.map((widget) => widget["kind"])).toEqual(["headline", "focus", "list", "tally"])
  expect(said.needsYou.map((line) => line.label)).toEqual(["order the worktop", "cabinets", "the worktop quote"])
  expect(said.count).toBe(3)
  expect(said.widgets[3]).toEqual({ kind: "tally", width: "full", tiles: [{ title: "Agenda", count: 1 }, { title: "unread letters", count: 1 }] })
})

test("revision moves on each change, and not otherwise", () => {
  const same = [reading(WHOLE), reading(WHOLE), reading({ ...WHOLE })]
  expect(new Set(same.map((one) => one.revision)).size).toBe(1)
  const changes: ReadonlyArray<Now> = [
    NONE,
    PICKED,
    { ...PICKED, updating: RUNNING },
    WHOLE,
    { ...WHOLE, paused: true },
    { ...WHOLE, failed: { at: "2026-08-12T09:18:00Z", said: "no widget" } },
    nowOf({ agent: CLAUDE, updated: UPDATED }, SOURCES.slice(0, 2)),
    { ...WHOLE, updated: { widgets: UPDATED.widgets, count: UPDATED.count, at: "2026-08-12T10:00:00Z" } },
  ]
  const moved = changes.map((one) => reading(one).revision)
  expect(new Set(moved).size).toBe(changes.length)
  // A new reading time is a changed `asOf`, so it moves; the day a timeline is
  // grouped from is not in the reading at all, so it does not.
  expect(outsideOf(WHOLE, CATALOGUE, TODAY, "2026-08-12T09:15:00Z").revision).not.toBe(reading(WHOLE).revision)
  expect(outsideOf(WHOLE, CATALOGUE, "2026-08-13", AS_OF)).toEqual(reading(WHOLE))
})

const TIE: Tie = { engine: "claude", session: "s1" }

/** A world for one updater: a clock to move, one source that counts its reads,
 *  and a door that records what it was told. */
const world = (items: ReadonlyArray<AttentionItem> = [{ id: "worktop", label: "order the worktop", tone: "alarm", at: "2026-08-09" }]) => {
  let at = Date.parse("2026-08-12T09:00:00Z")
  let reads = 0
  const told: Array<string> = []
  const entry: AttentionEntry = { plugin: "journal", key: "journal", said: "Agenda", order: 20, moved: () => 0, read: () => Effect.sync(() => { reads++; return { items } }) }
  let saved: Kept | null = null
  let rows = 0
  const delivered = (text: string) =>
    updater.seen({ kind: "delivered", id: `row-${++rows}`, from: "dashboard", agent: "claude", session: "s1", body: text })
  const updater = makeUpdater({
    now: () => new Date(at).toISOString(),
    entries: () => [entry],
    door: () => ({
      engines: () => [{ id: "claude", name: "Claude Code" }],
      open: (input) => Effect.as(Effect.andThen(Effect.sync(() => { told.push(input.say) }), delivered(input.say)), { refusal: null }),
      say: (input) => Effect.as(Effect.andThen(Effect.sync(() => { told.push(input.text) }), delivered(input.text)), true),
    }),
    kept: undefined,
    save: (kept) => Effect.sync(() => { saved = kept }),
    createNote: Effect.void,
    keeps: "dashboard",
    catalogue: CATALOGUE,
    changed: () => {},
    wake: () => {},
    token: () => "t1",
    detach: (work) => Effect.asVoid(Effect.forkDetach(work)),
  })
  return { updater, told, saved: () => saved, reads: () => reads, pass: (ms: number) => { at += ms } }
}

test("a hundred reads start no run, read no source and do not end a pause", async () => {
  const w = world()
  await Effect.runPromise(w.updater.tieTo(TIE, true))
  await Effect.runPromise(w.updater.pick("claude", "press-1"))
  expect(w.updater.call("list", "t1", { items: [{ id: "journal:worktop" }] })).toEqual({ ok: true, widgets: 1 })
  await Effect.runPromise(w.updater.seen({ kind: "turn", agent: "claude", session: "s1", status: "done" }))
  w.pass(PAUSE_AFTER + 60_000)
  expect(w.updater.view().paused).toBe(true)
  const reads = w.reads()
  const told = w.told.length
  const saved = w.saved()
  const tool = readToolFor(() => outsideOf(w.updater.view(), CATALOGUE, TODAY, AS_OF))
  expect("mutates" in tool && tool.mutates).toBe(false)
  // The tool's answer is `unknown` to the ops layer, and this one is the value
  // this very test handed its getter.
  const answers: Array<Outside> = []
  for (let n = 0; n < 100; n++) answers.push(await Effect.runPromise(answerOf(tool)) as Outside)
  expect(answers).toHaveLength(100)
  expect(answers[0]!.count).toBe(1)
  expect(new Set(answers.map((one) => one.revision)).size).toBe(1)
  expect(w.reads()).toBe(reads)
  expect(w.told).toHaveLength(told)
  expect(w.saved()).toEqual(saved)
  expect(w.updater.view().paused).toBe(true)
})

test("a line's body reaches the agent and no program reading Now from outside", async () => {
  const w = world([{ id: "worktop", label: "order the worktop", tone: "alarm", at: "2026-08-09", body: "The fitters need it by Friday." }])
  await Effect.runPromise(w.updater.tieTo(TIE, true))
  await Effect.runPromise(w.updater.pick("claude", "press-1"))
  expect(w.updater.call("list", "t1", { items: [{ id: "journal:worktop" }] })).toEqual({ ok: true, widgets: 1 })
  await Effect.runPromise(w.updater.seen({ kind: "turn", agent: "claude", session: "s1", status: "done" }))
  expect(w.told[0]).toContain("| body: The fitters need it by Friday.")
  const said = JSON.stringify(outsideOf(w.updater.view(), CATALOGUE, TODAY, AS_OF))
  expect(said).toContain("order the worktop")
  expect(said).not.toContain("fitters")
})

test("the verb takes nothing, and with no dashboard to read it says so", async () => {
  expect(tools.map((tool) => tool.name)).toEqual(["read"])
  const declared = tools[0]!
  expect(declared.kind === "surface" && declared.mutates).toBe(false)
  const failure = await Effect.runPromise(Effect.flip(answerOf(declared)))
  expect(failure).toBeInstanceOf(UsageFailure)
  expect((failure as UsageFailure).reason).toBe(NOT_SERVING)
})
