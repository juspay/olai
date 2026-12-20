import { expect, test } from "bun:test"
import { UsageFailure } from "@olai/format"
import type { AttentionEntry, AttentionItem } from "@olai/plugin-api/services"
import type { Tool } from "@olai/ops"
import { CATALOGUE } from "@olai/widgets"
import { Effect } from "effect"

import { cellOf, frameOf } from "./frame.ts"
import type { ReadSource } from "./lines.ts"
import { type Outside, outsideOf, VERSION, type Whole } from "./outside.ts"
import { NOT_SERVING, readToolFor, tools } from "./read-tool.ts"
import { type Kept, makeUpdater, PAUSE_AFTER, type Tie } from "./updater.ts"
import { NOTHING_READ, type Now } from "./wire.ts"

const TODAY = "2026-08-12"
const AS_OF = "2026-08-12T09:14:10Z"
const reading = (now: Now, parts: ReadonlyArray<Whole> = []) => outsideOf(now, CATALOGUE, TODAY, AS_OF, parts)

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
    { kind: "tally", width: "full", data: { tiles: [{ source: "Agenda" }, { title: "unread letters", ids: ["letters:quote"] }, { title: "late work", ids: ["journal:worktop"] }] } },
    { kind: "day", width: "full", data: { ids: ["journal:worktop", "letters:quote"] } },
  ],
  at: "2026-08-12T09:12:00Z",
  known: KNOWN,
  count: KNOWN.length,
}

const CLAUDE = { engine: "claude", name: "Claude Code" }
const ENGINES = [{ id: "claude", name: "Claude Code" }]

/** A `Now` as the server makes it: these fields, and the lines and counts it
 *  reads off `sources`, the lists it holds, on `today`. */
const nowOf = (fields: Partial<Omit<Now, "updated">> & { readonly updated?: KeptUpdate | null }, sources: ReadonlyArray<ReadSource> = SOURCES, today = TODAY): Now => {
  const { updated = null, ...rest } = fields
  const base = { ...NOTHING_READ, engines: ENGINES, ...rest, updated: updated === null ? null : { widgets: updated.widgets, at: updated.at, count: updated.count } }
  return { ...base, ...cellOf(sources, updated, CATALOGUE, today) }
}
const RUNNING = { at: "2026-08-12T09:10:00Z", count: 6 }

/** With no agent picked Now holds no list. */
const NONE: Now = nowOf({ engines: [] }, [])
const PICKED: Now = nowOf({ agent: CLAUDE })
const WHOLE: Now = nowOf({ agent: CLAUDE, updated: UPDATED })

test("with no agent Now holds no list: nothing needs you, nothing is counted, and no time is said", () => {
  const said = reading(NONE)
  expect(said.version).toBe(VERSION)
  expect(said.agent).toBeNull()
  expect(said.state).toBe("no-agent")
  expect(said.updating).toBeNull()
  expect(said.updated).toBeNull()
  expect(said.failed).toBeNull()
  expect(said.headline).toBeNull()
  expect(said.widgets).toEqual([])
  expect(said.needsYou).toEqual([])
  expect(said.count).toBe(0)
  expect(said.waiting).toEqual([])
  expect(said.nothing).toBe(false)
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
  expect(said.waiting.map((one) => [one.source, one.waiting + one.new])).toEqual([["Post", 3], ["Agenda", 2], ["Letters", 1]])
  // On the day it falls on, the same line is waiting like any other.
  expect(outsideOf(nowOf({ agent: CLAUDE }, LATER, "2026-08-20"), CATALOGUE, "2026-08-20", AS_OF, []).waiting.map((one) => [one.source, one.waiting + one.new]))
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
  expect(said.waiting).toEqual([{
    key: "post", source: "Post", waiting: 2, new: 0, said: "2 waiting",
  }])
})

test("the first update is running, with nothing updated yet: no line needs you, and every line is counted as new", () => {
  const said = reading({ ...PICKED, updating: RUNNING })
  expect(said.agent).toBe("Claude Code")
  expect(said.state).toBe("updating")
  expect(said.updating).toEqual(RUNNING)
  expect(said.updated).toBeNull()
  expect(said.widgets).toEqual([])
  expect(said.count).toBe(0)
  expect(said.waiting).toEqual([
    { key: "post", source: "Post", waiting: 0, new: 3, said: "3 new" },
    { key: "journal", source: "Agenda", waiting: 0, new: 2, said: "2 new" },
    { key: "letters", source: "Letters", waiting: 0, new: 1, said: "1 new" },
  ])
  expect(said.asOf).toBe(AS_OF)
})

test("a dashboard of every widget kind reads back in page order, as the page draws it", () => {
  const said = reading(WHOLE)
  // Widget by widget, each line once, and nothing a widget does not place.
  expect(said.needsYou.map((line) => line.label)).toEqual([
    "order the worktop", "cabinets", "the worktop quote", "measure the alcove",
  ])
  expect(said.count).toBe(4)
  expect(said.headline).toBe("The worktop quote came in this morning.")
  expect(said.updated).toEqual({ at: "2026-08-12T09:12:00Z", count: 6 })
  expect(said.today).toBe(TODAY)
  expect(said.every).toBe("15m")
  expect(said.state).toBe("updated")
  expect(said.needsYou[0]).toEqual({
    id: "journal:worktop", source: "Agenda", label: "order the worktop", detail: "3 days ago",
    href: "/house.olai#a1b2c3", tone: "alarm", at: "2026-08-09",
  })
  // The reasons sit with the widgets that placed the lines, not on the line.
  expect(said.needsYou.every((line) => !("why" in line))).toBe(true)
  // The lines of a source that are not in needsYou, and no entry for a source
  // with none.
  expect(said.waiting).toEqual([{
    key: "post", source: "Post", waiting: 2, new: 0, said: "2 waiting",
  }])
  // No line no widget places is in the value, and so in the reading.
  for (const label of ["budget", "plan"]) {
    expect(JSON.stringify(WHOLE)).not.toContain(`"${label}"`)
    expect(JSON.stringify(said)).not.toContain(`"${label}"`)
  }
})

/**
 * A CHANGE HERE CHANGES WHAT OUTSIDE READERS GET: decide whether `VERSION` moves.
 *
 * The page's own values, written out: every widget of the catalogue, the very
 * values `shownOf` makes and the page draws.
 */
test("the read carries the page's own values, pinned for a reader we never rebuild", () => {
  const worktop = {
    id: "journal:worktop", label: "order the worktop", source: "Agenda", detail: "3 days ago",
    href: "/house.olai#a1b2c3", tone: "alarm" as const, at: "2026-08-09",
  }
  const kitchen = {
    id: "post:kitchen", label: "cabinets", source: "Post", detail: "a parcel to collect",
    href: "/cabinets.md", tone: "notice" as const, at: "2026-08-12T09:02:00Z",
  }
  const quote = { id: "letters:quote", label: "the worktop quote", source: "Letters", at: "2026-08-12T08:40:00Z" }
  const alcove = { id: "journal:alcove", label: "measure the alcove", source: "Agenda", at: "2026-08-12" }
  expect(reading(WHOLE).widgets).toEqual([
    {
      kind: "headline", width: "full", seat: "main", row: 0, placed: [],
      view: { text: "The worktop quote came in this morning." },
    },
    {
      kind: "focus", width: "full", seat: "main", row: 1, placed: [{ id: "journal:worktop", why: "Three days late, and no longer blocked." }],
      view: { item: worktop, why: "Three days late, and no longer blocked.", cap: "First" },
    },
    {
      kind: "list", width: "half", seat: "main", row: 2, placed: [{ id: "post:kitchen", why: "Collect it today." }, { id: "letters:quote" }],
      view: { title: "Kitchen", lines: [{ item: kitchen, why: "Collect it today." }, { item: quote }] },
    },
    {
      kind: "timeline", width: "half", seat: "side", placed: [{ id: "journal:alcove" }],
      view: {
        today: "2026-08-12",
        line: { rungs: [{
          date: "2026-08-12",
          felt: { standing: "today", days: 0, calendar: "Wed, Aug 12", distance: "Today", fade: 1, shade: "accent" },
          quiet: { days: 0, label: undefined, space: 1.75 },
          from: undefined,
          band: "Today",
          rows: [
            { kind: "now", when: "now" },
            { kind: "item", item: alcove, when: "Today" },
          ],
        }] },
      },
    },
    {
      kind: "tally", width: "full", seat: "main", row: 3, placed: [],
      view: {
        tiles: [
          { count: 2, caption: "Agenda" },
          { count: 1, caption: "unread letters" },
          { count: 1, caption: "late work", tone: "alarm" },
        ],
      },
    },
    {
      kind: "day", width: "full", seat: "top", placed: [{ id: "journal:worktop" }, { id: "letters:quote" }],
      view: {
        today: "2026-08-12", title: "Today", from: 7, to: 21,
        hours: [
          { label: "07", at: 0 },
          { label: "09", at: 2 / 14 },
          { label: "11", at: 4 / 14 },
          { label: "13", at: 6 / 14 },
          { label: "15", at: 8 / 14 },
          { label: "17", at: 10 / 14 },
          { label: "19", at: 12 / 14 },
          { label: "21", at: 1 },
        ],
        tag: 0.22,
        chips: [{ item: worktop, late: "3 days late" }],
        pins: [{ item: quote, time: "08:40", at: 100 / 840, flip: false, lane: 0 }],
        lanes: 1,
      },
    },
  ])
})

test("the read's widgets are the page's own values", () => {
  expect(reading(WHOLE).widgets).toEqual(frameOf(WHOLE, CATALOGUE, TODAY)!.shown)
  expect(reading(WHOLE).widgets.map((one) => one.kind)).toEqual(["headline", "focus", "list", "timeline", "tally", "day"])
})

test("one line placed by two widgets keeps both reasons, and needsYou holds it once", () => {
  const twins = nowOf({
    agent: CLAUDE,
    updated: {
      ...UPDATED,
      widgets: [
        { kind: "focus", width: "full", data: { id: "journal:worktop", why: "Order it first." } },
        { kind: "list", width: "full", data: { items: [{ id: "journal:worktop", why: "The fitters need it." }] } },
      ],
    },
  })
  const said = reading(twins)
  expect(said.needsYou.map((line) => line.id)).toEqual(["journal:worktop"])
  expect(said.needsYou[0]).not.toHaveProperty("why")
  expect(said.widgets[0]!.placed).toEqual([{ id: "journal:worktop", why: "Order it first." }])
  expect(said.widgets[1]!.placed).toEqual([{ id: "journal:worktop", why: "The fitters need it." }])
})

test("the line's state, and whether the page says nothing needs you", () => {
  const stateWith = (fields: Partial<Now>) => reading({ ...nowOf({}, []), engines: ENGINES, ...fields }).state
  expect(reading({ ...NONE, engines: [] }).state).toBe("no-agent")
  expect(stateWith({})).toBe("pick")
  expect(stateWith({ agent: CLAUDE, updating: RUNNING })).toBe("updating")
  expect(stateWith({ agent: CLAUDE, failed: { at: "2026-08-12T09:18:00Z", said: "no widget" } })).toBe("failed")
  expect(stateWith({ agent: CLAUDE, updated: { widgets: [], at: "2026-08-12T09:12:00Z", count: 0 } })).toBe("updated")
  // Nothing needs you only with an agent picked, nothing shown, nothing counted, nothing running.
  const picked = nowOf({ agent: CLAUDE, engines: ENGINES }, [])
  expect(reading(picked).nothing).toBe(true)
  expect(reading({ ...picked, updating: RUNNING }).nothing).toBe(false)
  expect(reading({ ...picked, reading: "2026-08-12T09:00:00Z" }).nothing).toBe(false)
  expect(reading(WHOLE).nothing).toBe(false)
})

test("a list's Also waiting entry is the page's own words, with the list's address where it has one", () => {
  const withHref = nowOf({ agent: CLAUDE }, SOURCES.map((source) => source.said === "Agenda" ? { ...source, href: "/house.olai" } : source))
  expect(reading(withHref).waiting).toEqual([
    { key: "post", source: "Post", waiting: 0, new: 3, said: "3 new" },
    { key: "journal", source: "Agenda", href: "/house.olai", waiting: 0, new: 2, said: "2 new" },
    { key: "letters", source: "Letters", waiting: 0, new: 1, said: "1 new" },
  ])
})

test("a list's own part is handed on, and its list is not counted under Also waiting", () => {
  const parts: ReadonlyArray<Whole> = [{ key: "journal", source: "Agenda", view: { said: "2 overdue" } }]
  const said = reading(nowOf({ agent: CLAUDE }), parts)
  expect(said.parts).toEqual([{ key: "journal", source: "Agenda", view: { said: "2 overdue" } }])
  expect(said.waiting.map((one) => one.source)).toEqual(["Post", "Letters"])
  // A part with nothing to say is not in the value, and its list is still
  // the owner's, not counted here.
  const quiet = reading(nowOf({ agent: CLAUDE }), [{ key: "journal", source: "Agenda", view: undefined }])
  expect(quiet.parts).toEqual([])
  expect(quiet.waiting.map((one) => one.source)).toEqual(["Post", "Letters"])
})

test("a part carries its address only where the page would make a link, and moves revision when it changes", () => {
  const part = (href: string | undefined, said: string): Whole => ({ key: "journal", source: "Agenda", ...(href === undefined ? {} : { href }), view: { said } })
  expect(reading(WHOLE, [part("/house.olai", "2 overdue")]).parts[0]!.href).toBe("/house.olai")
  expect(reading(WHOLE, [part("javascript:alert(1)", "2 overdue")]).parts[0]).not.toHaveProperty("href")
  expect(reading(WHOLE, [part(undefined, "2 overdue")]).revision).not.toBe(reading(WHOLE, [part(undefined, "3 overdue")]).revision)
})

test("a part is listed with no agent picked too, and the lists stay empty", () => {
  const said = reading(NONE, [{ key: "journal", source: "Agenda", view: { said: "2 overdue" } }])
  expect(said.parts).toHaveLength(1)
  expect([said.needsYou, said.widgets, said.waiting, said.asOf]).toEqual([[], [], [], null])
})

test("updating again keeps the dashboard it has, and says an update is running", () => {
  const said = reading({ ...WHOLE, updating: { at: "2026-08-12T09:20:00Z", count: 6 } })
  expect(said.state).toBe("updating")
  expect(said.updating).toEqual({ at: "2026-08-12T09:20:00Z", count: 6 })
  expect(said.updated).toEqual({ at: "2026-08-12T09:12:00Z", count: 6 })
  expect(said.widgets).toHaveLength(6)
  expect(said.count).toBe(4)
})

test("paused and failed are each said, and a failure keeps the dashboard", () => {
  const paused = reading({ ...WHOLE, paused: true })
  expect(paused.paused).toBe(true)
  expect(paused.count).toBe(4)
  const failed = reading({ ...WHOLE, failed: { at: "2026-08-12T09:18:00Z", said: "The agent finished without sending a widget olai could show." } })
  expect(failed.failed).toEqual({ at: "2026-08-12T09:18:00Z", said: "The agent finished without sending a widget olai could show." })
  expect(failed.state).toBe("failed")
  expect(failed.widgets).toHaveLength(6)
})

test("a widget with no line left is absent, and the lines after it move up", () => {
  const dealt = nowOf({ agent: CLAUDE, updated: UPDATED }, SOURCES.map((source) => ({ ...source, items: source.items.filter((line) => line.id !== "alcove") })))
  const said = reading(dealt)
  expect(said.widgets.map((widget) => widget["kind"])).toEqual(["headline", "focus", "list", "tally", "day"])
  expect(said.needsYou.map((line) => line.label)).toEqual(["order the worktop", "cabinets", "the worktop quote"])
  expect(said.count).toBe(3)
  expect(said.widgets[3]).toEqual({
    kind: "tally", width: "full", seat: "main", row: 3, placed: [],
    view: {
      tiles: [
        { count: 1, caption: "Agenda" },
        { count: 1, caption: "unread letters" },
        { count: 1, caption: "late work", tone: "alarm" },
      ],
    },
  })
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
  // A new reading time is a changed `asOf`, so it moves; a new day is in the
  // reading, so it moves too.
  expect(outsideOf(WHOLE, CATALOGUE, TODAY, "2026-08-12T09:15:00Z", []).revision).not.toBe(reading(WHOLE).revision)
  expect(outsideOf(WHOLE, CATALOGUE, "2026-08-13", AS_OF, []).revision).not.toBe(reading(WHOLE).revision)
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
    updater.seen({ kind: "delivered", id: `row-${++rows}`, from: "now", agent: "claude", session: "s1", body: text })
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
    keeps: "now",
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
  const tool = readToolFor(Effect.sync(() => outsideOf(w.updater.view(), CATALOGUE, TODAY, AS_OF, [])))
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
  const said = JSON.stringify(outsideOf(w.updater.view(), CATALOGUE, TODAY, AS_OF, []))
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
