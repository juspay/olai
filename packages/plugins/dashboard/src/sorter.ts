/**
 * THE SORTER — what is waiting, the agent's runs over it, and the dashboard
 * they leave, as one value a test can hold.
 *
 * It owns no fiber and reads no service: the server half hands it a clock,
 * the sources, the conversation door and a place to keep its record, and
 * calls it from its own fibers (`./server.ts`). Everything here is one
 * activation's state, gone with it.
 *
 * A RUN gets a random token and a snapshot of what is waiting. Each accepted
 * widget call adds one widget to the run's draft; nothing is shown while the
 * turn runs. When the turn ends, a draft with a widget replaces the dashboard
 * whole and is kept; an empty one is a failed sort, in a sentence.
 */
import type { ConversationSeen, Conversations, AttentionEntry } from "@olai/plugin-api/services"
import { accept, type Catalogue, type Draft } from "@olai/widgets"
import { Effect, Schema } from "effect"

import { NOTE } from "./index.ts"
import { READ_CAP, sourceOf } from "./lines.ts"
import { comingUp, itemsOf, lookupOf } from "./lookup.ts"
import { fingerprintOf, messageOf, type Reading, TEACH } from "./message.ts"
import { localDay } from "./reading.ts"
import { DEFAULT_EVERY, everyMillis } from "./settings.ts"
import { type Now, type Source, StoredWidget } from "./wire.ts"

/** A day with no Now page opened pauses the timer. */
export const PAUSE_AFTER = 24 * 3_600_000
export const NOTE_ITEM = { kind: "note" as const, path: NOTE }

export const SAID = {
  chatOff: "No agent is set up: the chat plugin is off.",
  unreachable: "The Now chat could not be reached; open it from the chat link and try again.",
  empty: "The agent finished without sending a widget olai could show.",
  running: "A sort is already running.",
  noAgent: "Pick an agent first.",
  token: "This is not the current Now run's token; only the run olai just sent may compose the page.",
} as const

/** What is kept between restarts: the last dashboard and when a page was
 *  last open. */
const Kept = Schema.Struct({
  sorted: Schema.optionalKey(Schema.NullOr(Schema.Struct({
    widgets: Schema.Array(StoredWidget),
    at: Schema.String,
    known: Schema.Array(Schema.String),
    count: Schema.Number,
    fingerprint: Schema.String,
  }))),
  opened: Schema.optionalKey(Schema.NullOr(Schema.String)),
})
export type Kept = typeof Kept.Type

/** Which agent: the note's own tie. */
export interface Tie {
  readonly engine: string
  readonly session: string | null
}

export type Door = Pick<Conversations, "engines" | "open" | "say">

export interface SorterDeps {
  readonly now: () => string
  readonly entries: () => ReadonlyArray<AttentionEntry>
  /** The conversation door, while chat is on. */
  readonly door: () => Door | undefined
  /** Whatever was kept last; anything unreadable is a fresh start. */
  readonly kept: unknown
  readonly save: (kept: Kept) => Effect.Effect<void>
  /** Writes the note, when it is missing, before a first sort. */
  readonly createNote: Effect.Effect<void>
  /** The plugin that keeps the chat's tools: this one. */
  readonly keeps: string
  readonly catalogue: Catalogue
  /** Called after every change a reader would see. */
  readonly changed: () => void
  readonly token?: () => string
}

interface Run {
  readonly token: string
  readonly at: string
  readonly sources: ReadonlyArray<Source>
  readonly fingerprint: string
  draft: Draft
}

/** A refusal's own sentence, whichever shape the provider gave it. */
const reasonOf = (failure: unknown): string =>
  typeof failure === "object" && failure !== null && "reason" in failure && typeof failure.reason === "string"
    ? failure.reason
    : String(failure)

const clockOf = (at: string): string => {
  const taken = new Date(at)
  return `${String(taken.getHours()).padStart(2, "0")}:${String(taken.getMinutes()).padStart(2, "0")}`
}

export type Called = { readonly ok: true; readonly widgets: number } | { readonly ok: false; readonly refused: string }

export interface Sorter {
  readonly view: () => Now
  readonly every: () => string
  /** The day the sources are read for, and when they were last read. */
  readonly today: () => string
  readonly readAt: () => string | null
  /** Why the timer starts no sort now, or `null` when it may. */
  readonly holdOf: () => string | null
  /** THE TIMER'S BEAT: read every source, then start a sort if it may. */
  readonly tick: Effect.Effect<void>
  /** Pick the agent and start its first sort; a refusal, or `null`. */
  readonly pick: (engine: string) => Effect.Effect<string | null>
  /** Sort now, whatever the interval and the pause say. */
  readonly refresh: Effect.Effect<string | null>
  /** A page is open, drawn for `day`; ends a pause. */
  readonly opened: (day: string) => Effect.Effect<void>
  /** The `every` setting; `true` when it moved. */
  readonly setEvery: (said: unknown) => boolean
  /** The note's tie, and whether the note exists. */
  readonly tieTo: (next: Tie | null, held: boolean) => void
  /** A conversation event; a finished turn of the Now chat ends the run. */
  readonly seen: (event: ConversationSeen) => Effect.Effect<void>
  /** One widget call: refused in a sentence, or added to the run's draft. */
  readonly call: (kind: string, token: string, input: unknown) => Called
}

export const makeSorter = (deps: SorterDeps): Sorter => {
  const kept = Schema.decodeUnknownOption(Kept)(deps.kept ?? {})
  let sorted = kept._tag === "Some" ? kept.value.sorted ?? null : null
  let opened: string = (kept._tag === "Some" ? kept.value.opened : null) ?? deps.now()
  const save = Effect.suspend(() => deps.save({ sorted, opened }))

  let readings: ReadonlyArray<Reading> = []
  let sources: ReadonlyArray<Source> = []
  let read = false
  let readAt: string | null = null
  let day: string | undefined
  let every = DEFAULT_EVERY
  let tie: Tie | null = null
  let noteHeld = false
  let run: Run | null = null
  let lastRun = Number.NEGATIVE_INFINITY
  let failed: { readonly at: string; readonly said: string } | null = null

  /** Moves on every change a reader would see, so a browser can take the
   *  whole value at once ({@link Now}'s `version`). */
  let version = 0
  const changed = () => {
    version++
    deps.changed()
  }

  const dayNow = () => day ?? localDay(deps.now())
  const paused = () => Date.parse(deps.now()) - Date.parse(opened) > PAUSE_AFTER

  const view = (): Now => {
    const engines = deps.door()?.engines() ?? []
    return {
      version,
      read,
      sources,
      engines: [...engines],
      agent: tie === null ? null : { engine: tie.engine, name: engines.find((one) => one.id === tie!.engine)?.name ?? tie.engine },
      sorting: run?.at ?? null,
      sorted: sorted === null ? null : { widgets: sorted.widgets, at: sorted.at, known: sorted.known, count: sorted.count },
      failed,
      every,
      paused: paused(),
    }
  }

  /** READ EVERY SOURCE, for the day a page last said, in the door's order. */
  const readAll = Effect.gen(function*() {
    const at = dayNow()
    const answered = yield* Effect.forEach(deps.entries(), (entry) =>
      Effect.map(entry.read(at), (reading) => ({ entry, reading })), { concurrency: "unbounded" })
    readings = answered.map(({ entry, reading }) => ({ key: entry.key, said: entry.said, items: reading.items.slice(0, READ_CAP) }))
    sources = answered.map(({ entry, reading }) => sourceOf(entry, reading))
    read = true
    readAt = deps.now()
    changed()
  })

  const fail = (said: string) => Effect.sync(() => {
    failed = { at: deps.now(), said }
    run = null
    changed()
  })

  /** START A SORT: a token, a snapshot, and one message into the Now chat —
   *  its first, through `open`, when the chat has none yet. */
  const start = (engine: string | null) => Effect.gen(function*() {
    const door = deps.door()
    if (door === undefined) return yield* fail(SAID.chatOff)
    const token = deps.token?.() ?? crypto.randomUUID()
    const message = messageOf(token, { day: dayNow(), time: clockOf(deps.now()) }, readings)
    run = { token, at: deps.now(), sources, fingerprint: fingerprintOf(readings), draft: [] }
    lastRun = Date.parse(deps.now())
    failed = null
    changed()
    if (engine !== null) {
      if (!noteHeld) yield* deps.createNote
      const answer = yield* Effect.result(door.open({ about: NOTE_ITEM, engine, say: message, teach: TEACH, readOnly: { keeps: deps.keeps, reads: "directory" } }))
      const refusal = answer._tag === "Success" ? answer.success.refusal : reasonOf(answer.failure)
      if (refusal !== null) yield* fail(refusal)
      return
    }
    if (!(yield* door.say({ about: NOTE_ITEM, text: message }))) yield* fail(SAID.unreachable)
  })

  /** Why the timer starts no sort now, or `null` when it may. */
  const holdOf = (): string | null => {
    const ms = everyMillis(every)
    if (ms === null || ms === undefined) return "off"
    if (tie === null) return "no agent"
    if (run !== null) return "running"
    if (deps.door() === undefined) return "chat off"
    if (paused()) return "paused"
    if (Date.parse(deps.now()) - lastRun < ms) return "too soon"
    if (fingerprintOf(readings) === (sorted?.fingerprint ?? "")) return "unchanged"
    return null
  }

  return {
    view,
    every: () => every,
    today: dayNow,
    readAt: () => readAt,
    holdOf,
    tick: Effect.gen(function*() {
      yield* readAll
      if (holdOf() === null) yield* start(null)
    }),
    pick: (engine) => Effect.gen(function*() {
      if (run !== null) return SAID.running
      yield* readAll
      yield* start(engine)
      return failed?.said ?? null
    }),
    refresh: Effect.gen(function*() {
      if (run !== null) return SAID.running
      if (tie === null) return SAID.noAgent
      yield* readAll
      yield* start(null)
      return failed?.said ?? null
    }),
    opened: (said) => Effect.gen(function*() {
      day = /^\d{4}-\d{2}-\d{2}$/.test(said) ? said : undefined
      opened = deps.now()
      changed()
      yield* save
    }),
    setEvery: (said) => {
      const next = typeof said === "string" && everyMillis(said) !== undefined ? said : DEFAULT_EVERY
      if (next === every) return false
      every = next
      changed()
      return true
    },
    tieTo: (next, held) => {
      noteHeld = held
      if (JSON.stringify(next) === JSON.stringify(tie)) return
      tie = next
      changed()
    },
    // THE TURN'S END IS THE VERDICT.
    seen: (event) => Effect.gen(function*() {
      if (event.kind !== "turn" || event.status !== "done" || run === null || tie === null) return
      if (event.agent !== tie.engine || (tie.session !== null && event.session !== tie.session)) return
      const finished = run
      if (finished.draft.length === 0) return yield* fail(SAID.empty)
      const items = itemsOf(finished.sources)
      const due = [...items.values()].filter((item) => !comingUp(item.at, dayNow())).length
      sorted = { widgets: finished.draft, at: deps.now(), known: [...items.keys()], count: due, fingerprint: finished.fingerprint }
      run = null
      failed = null
      changed()
      yield* save
    }),
    call: (kind, token, input) => {
      if (run === null || token !== run.token) return { ok: false, refused: SAID.token }
      const answer = accept(deps.catalogue, run.draft, kind, input, lookupOf(run.sources, dayNow()))
      if (!answer.ok) return answer
      run.draft = answer.draft
      return { ok: true, widgets: answer.draft.length }
    },
  }
}
