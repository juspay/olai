/**
 * THE SORTER — what is waiting, the agent's runs over it, and the dashboard
 * they leave, as one value a test can hold.
 *
 * It owns no fiber and reads no service: the server half hands it a clock,
 * the sources, the conversation door and a place to keep its record, and
 * calls it from its own fibers (`./server.ts`). Everything here is one
 * activation's state, gone with it.
 *
 * A RUN gets a random token and a snapshot of what is waiting. ONE PLACE
 * CLAIMS IT, so a tick, a `pick` and a `refresh` cannot start two, and one
 * place ends it. Each accepted widget call adds one widget to the run's
 * draft; nothing is shown while the turn runs. The end is the finished turn
 * OF THE CONVERSATION the sort was said into: a draft with a widget replaces
 * the dashboard whole and is kept. An empty draft, a refusal, and a
 * conversation that has gone or been started again are each a failed sort,
 * in a sentence the next Refresh clears.
 */
import type { ConversationSeen, Conversations, AttentionEntry } from "@olai/plugin-api/services"
import { accept, type Catalogue, type Draft, Stored } from "@olai/widgets"
import { Deferred, Effect, Schema } from "effect"

import { NOTE } from "./index.ts"
import { drawnOf, type ReadSource, sourceOf } from "./lines.ts"
import { comingUp, itemsOf, lookupOf } from "./lookup.ts"
import { fingerprintOf, messageOf, TEACH } from "./message.ts"
import { clockOf, localDay } from "./reading.ts"
import { DEFAULT_EVERY, DEFAULT_SOON, everyMillis } from "./settings.ts"
import { type Now } from "./wire.ts"

/** A day with no Now page opened pauses the timer. */
export const PAUSE_AFTER = 24 * 3_600_000
/** How many presses the sorter remembers the answers of. */
const PRESSES_KEPT = 16
export const NOTE_ITEM = { kind: "note" as const, path: NOTE }

export const SAID = {
  chatOff: "No agent is set up: the chat plugin is off.",
  unreachable: "The Now chat could not be reached; open it from the chat link and try again.",
  empty: "The agent finished without sending a widget olai could show.",
  running: "A sort is already running.",
  noAgent: "Pick an agent first.",
  working: "The Now chat is in the middle of a turn; try again once it has finished.",
  chatGone: "The chat plugin went while the sort was running.",
  noteGone: `${NOTE} went while the sort was running.`,
  restarted: "The Now chat was started again while the sort was running.",
  token: "This is not the current Now run's token; only the run olai just sent may compose the page.",
} as const

/** What is kept between restarts: the last dashboard and when a page was
 *  last open. */
const Kept = Schema.Struct({
  sorted: Schema.optionalKey(Schema.NullOr(Schema.Struct({
    widgets: Schema.Array(Stored),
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
  /** Called when a run ends, however it ended, so the timer can look again. */
  readonly ended: () => void
  readonly token?: () => string
  /** Runs a press's work apart from the call that brought it, on the
   *  activation's own scope, so a call the connection cut leaves the press to
   *  finish and its answer to be read by the call made again. */
  readonly detach: (work: Effect.Effect<void>) => Effect.Effect<void>
}

interface Run {
  readonly token: string
  readonly at: string
  /** The agent the sort was said to. */
  readonly engine: string
  /** The conversation it landed in — `null` until the note's tie names it,
   *  which a first sort's own turn can end before. */
  session: string | null
  /** Turns that ended while `session` was still `null`. */
  readonly ended: Set<string>
  /** The note held this sort's conversation when the run started, so a note
   *  going is a conversation gone rather than one not written yet. */
  readonly tied: boolean
  readonly sources: ReadonlyArray<ReadSource>
  readonly fingerprint: string
  draft: Draft
}

/** A refusal's own sentence, whichever shape the provider gave it. */
const reasonOf = (failure: unknown): string =>
  typeof failure === "object" && failure !== null && "reason" in failure && typeof failure.reason === "string"
    ? failure.reason
    : String(failure)

export type Called = { readonly ok: true; readonly widgets: number } | { readonly ok: false; readonly refused: string }

export interface Sorter {
  readonly view: () => Now
  readonly every: () => string
  /** The day the sources are read for, and when they were last read. */
  readonly today: () => string
  readonly readAt: () => string | null
  /** Why the timer starts no sort now, or `null` when it may. */
  readonly holdOf: () => string | null
  /** How long the timer may sleep before it looks again, unless woken: `every`,
   *  or less when lines the last sort did not know wait for `soon` to run out;
   *  `null` with `every` off. */
  readonly nextWake: () => number | null
  /** THE TIMER'S BEAT: read every source, then start a sort if it may. */
  readonly tick: Effect.Effect<void>
  /** Pick the agent and start its first sort; a refusal, or `null`. `press`
   *  is the page's one press: the same press again starts nothing and is
   *  answered with that press's own answer. */
  readonly pick: (engine: string, press: string) => Effect.Effect<string | null>
  /** Sort now, whatever the interval and the pause say; `press` as for `pick`. */
  readonly refresh: (press: string) => Effect.Effect<string | null>
  /** A page is open, drawn for `day`; ends a pause. */
  readonly opened: (day: string) => Effect.Effect<void>
  /** The `every` setting; `true` when it moved. */
  readonly setEvery: (said: unknown) => boolean
  /** The `soon` setting; `true` when it moved. */
  readonly setSoon: (said: unknown) => boolean
  /** The note's tie, and whether the note exists. Ends the run in flight
   *  when the conversation it was said into is gone or replaced, and ends it
   *  with its page when the tie names the conversation a turn already
   *  finished in. */
  readonly tieTo: (next: Tie | null, held: boolean) => Effect.Effect<void>
  /** A conversation event; a finished turn OF THE RUN'S OWN CONVERSATION
   *  ends the run, and a turn elsewhere leaves it in flight. */
  readonly seen: (event: ConversationSeen) => Effect.Effect<void>
  /** The conversations provider went (`false`), or one arrived (`true`) — core's
   *  `ConversationsWatch.changes`, after the value it starts with. The page
   *  is drawn again either way. When the provider went, or one arrived over
   *  one still standing (a replacement), nothing the old one promised
   *  survives: a run in flight ends in its sentence and every turn
   *  remembered as running is forgotten. An arrival after an absence ends
   *  nothing. */
  readonly conversationsChanged: (present: boolean) => Effect.Effect<void>
  /** One widget call: refused in a sentence, or added to the run's draft. */
  readonly call: (kind: string, token: string, input: unknown) => Called
}

export const makeSorter = (deps: SorterDeps): Sorter => {
  const kept = Schema.decodeUnknownOption(Kept)(deps.kept ?? {})
  let sorted = kept._tag === "Some" ? kept.value.sorted ?? null : null
  let opened: string = (kept._tag === "Some" ? kept.value.opened : null) ?? deps.now()
  const save = Effect.suspend(() => deps.save({ sorted, opened }))

  /** WHAT WAS READ, held once: the agent's message reads it whole, and
   *  everyone else ({@link view}) reads it with no body. */
  let sources: ReadonlyArray<ReadSource> = []
  let read = false
  let readAt: string | null = null
  let day: string | undefined
  let every = DEFAULT_EVERY
  let soon = DEFAULT_SOON
  /** The lists' fingerprint the soon rule last started a sort over: it starts
   *  none again over the same lists, so a sort that failed is not retried by
   *  it until a list moves. */
  let soonTried: string | null = null
  let tie: Tie | null = null
  let noteHeld = false
  let run: Run | null = null
  let lastRun = Number.NEGATIVE_INFINITY
  let failed: { readonly at: string; readonly said: string } | null = null

  /** THE CONVERSATIONS WHOSE TURN IS RUNNING, as the events say, keyed by
   *  agent and session: a sort is never said into a Now chat that is
   *  working, so no earlier turn's end can be taken for the sort's own. */
  const turning = new Set<string>()
  /** Whether a conversations provider stood at the last change {@link conversationsChanged} was told of. */
  let providerThere = deps.door() !== undefined
  const busy = (): boolean => tie !== null && tie.session !== null && turning.has(`${tie.engine}\n${tie.session}`)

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
      sources: sources.map(drawnOf),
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
    sources = answered.map(({ entry, reading }) => sourceOf(entry, reading))
    read = true
    readAt = deps.now()
    changed()
  })

  /** THE ONE PLACE A RUN ENDS IN WORDS: no run, and the sentence the Now
   *  line shows, so the next Refresh starts one. */
  const stop = (said: string): void => {
    if (run === null) return
    run = null
    failed = { at: deps.now(), said }
    changed()
    deps.ended()
  }

  /** ...AND THE ONE PLACE IT ENDS WITH A PAGE: the turn it was waiting for
   *  finished, so its draft replaces the dashboard whole. */
  const settle = Effect.suspend(() => {
    const finished = run
    if (finished === null) return Effect.void
    if (finished.draft.length === 0) {
      stop(SAID.empty)
      return Effect.void
    }
    run = null
    const items = itemsOf(finished.sources)
    const due = [...items.values()].filter((item) => !comingUp(item.at, dayNow())).length
    sorted = { widgets: finished.draft, at: deps.now(), known: [...items.keys()], count: due, fingerprint: finished.fingerprint }
    failed = null
    changed()
    deps.ended()
    return save
  })

  /** WHY NO TURN CAN END THE RUN IN FLIGHT ANY MORE — chat gone, the note
   *  gone, or a conversation that is not the one the sort was said into — or
   *  `null` while a turn still can. */
  const lostOf = (): string | null => {
    if (run === null) return null
    if (deps.door() === undefined) return SAID.chatGone
    if (run.tied && !noteHeld) return SAID.noteGone
    if (tie !== null && tie.engine !== run.engine) return SAID.restarted
    if (run.session !== null && (tie === null || tie.session !== run.session)) return SAID.restarted
    return null
  }
  const lost = (): void => {
    const why = lostOf()
    if (why !== null) stop(why)
  }

  /** THE ONE PLACE A RUN BEGINS: a look and a claim with nothing suspended
   *  between them, so the timer's tick, `pick` and `refresh` cannot start
   *  two. Whoever loses the claim is answered in words and says nothing into
   *  the chat. The sources are read before it, and the run is held to them. */
  const claim = (engine: string | null): Run | string => {
    lost()
    if (run !== null) return SAID.running
    const who = engine ?? tie?.engine
    if (who === undefined) return SAID.noAgent
    if (busy()) return SAID.working
    run = {
      token: deps.token?.() ?? crypto.randomUUID(),
      at: deps.now(),
      engine: who,
      session: tie !== null && tie.engine === who ? tie.session : null,
      ended: new Set(),
      tied: noteHeld,
      sources,
      fingerprint: fingerprintOf(sources),
      draft: [],
    }
    lastRun = Date.parse(deps.now())
    failed = null
    changed()
    return run
  }

  /** ...AND THE MESSAGE THAT CARRIES IT: one into the Now chat — its first,
   *  through `open`, when the chat has none yet. Answers the refusal a
   *  person reads, or `null`. */
  const begin = (engine: string | null) => Effect.gen(function*() {
    const mine = claim(engine)
    if (typeof mine === "string") return mine
    const door = deps.door()
    if (door === undefined) {
      stop(SAID.chatOff)
      return SAID.chatOff
    }
    const message = messageOf(mine.token, { day: dayNow(), time: clockOf(deps.now()) }, sources, sorted?.known ?? null)
    if (engine !== null) {
      if (!noteHeld) yield* deps.createNote
      const answer = yield* Effect.result(door.open({ about: NOTE_ITEM, engine, say: message, teach: TEACH, readOnly: { keeps: deps.keeps, reads: "directory" } }))
      const refusal = answer._tag === "Success" ? answer.success.refusal : reasonOf(answer.failure)
      if (refusal !== null && run === mine) stop(refusal)
    } else if (!(yield* door.say({ about: NOTE_ITEM, text: message })) && run === mine) stop(SAID.unreachable)
    return run === mine ? null : failed?.said ?? null
  })

  /** ONE PRESS IS ONE PICK OR ONE REFRESH, however many times its call is
   *  made: the page mints a press id once and sends it again when a replaced
   *  connection cut the call. A press already taken is answered with its own
   *  answer, waiting for it if it is still being made, and starts nothing.
   *  The work runs apart from the call ({@link SorterDeps.detach}), so a call
   *  that goes leaves the press to finish, and the answer is however the work
   *  ended: a work that dies ends every call waiting on it with that defect.
   *  The newest {@link PRESSES_KEPT} presses are kept: a call is made again
   *  within one reconnection. */
  const presses = new Map<string, Deferred.Deferred<string | null>>()
  const pressed = (press: string, work: Effect.Effect<string | null>): Effect.Effect<string | null> =>
    Effect.suspend(() => {
      const taken = presses.get(press)
      if (taken !== undefined) return Deferred.await(taken)
      const answer = Deferred.makeUnsafe<string | null>()
      presses.set(press, answer)
      if (presses.size > PRESSES_KEPT) presses.delete(presses.keys().next().value!)
      // The detached fiber ends quietly: the calls waiting on `answer` are
      // where the work's end is said.
      const settled = Effect.exit(Effect.onExit(work, (exit) => Deferred.done(answer, exit)))
      return Effect.andThen(deps.detach(Effect.asVoid(settled)), Deferred.await(answer))
    })

  /** Lines the last sort did not know that are not only coming up: what the
   *  soon rule sorts. */
  const unseen = (): boolean => {
    const known = new Set(sorted?.known ?? [])
    return [...itemsOf(sources).values()].some((item) => !known.has(item.id) && !comingUp(item.at, dayNow()))
  }
  /** How long until the soon rule may start a sort, or `null` when it starts
   *  none over these lists: soon off, nothing unseen, or tried already. */
  const soonLeft = (): number | null => {
    const ms = everyMillis(soon)
    if (ms === null || ms === undefined || !unseen() || fingerprintOf(sources) === soonTried) return null
    return lastRun + ms - Date.parse(deps.now())
  }

  /** Why the timer starts no sort now, or `null` when it may. */
  const holdOf = (): string | null => {
    const ms = everyMillis(every)
    if (ms === null || ms === undefined) return "off"
    if (tie === null) return "no agent"
    if (run !== null) return "running"
    if (deps.door() === undefined) return "chat off"
    if (busy()) return "working"
    if (paused()) return "paused"
    const left = soonLeft()
    if (Date.parse(deps.now()) - lastRun < ms && (left === null || left > 0)) return "too soon"
    if (fingerprintOf(sources) === (sorted?.fingerprint ?? "")) return "unchanged"
    return null
  }

  /** A setting as written when it is a duration or `off`, else its default. */
  const durationOf = (said: unknown, fallback: string): string =>
    typeof said === "string" && everyMillis(said) !== undefined ? said : fallback

  return {
    view,
    every: () => every,
    today: dayNow,
    readAt: () => readAt,
    holdOf,
    nextWake: () => {
      const ms = everyMillis(every)
      if (ms === null || ms === undefined) return null
      // WHILE A SORT MAY START, THE SOURCES ARE READ EVERY `soon`: a list
      // that looks only when it is read (Google's) brings what arrived no
      // later than that. With no agent, chat off or the page paused no sort
      // can start, and they are read every `every`.
      const soonMs = everyMillis(soon)
      const reads = soonMs !== null && soonMs !== undefined && soonMs < ms && tie !== null && deps.door() !== undefined && !paused() ? soonMs : ms
      const left = run === null ? soonLeft() : null
      return left !== null && left > 0 && left < reads ? left : reads
    },
    tick: Effect.gen(function*() {
      lost()
      yield* readAll
      if (holdOf() !== null) return
      // Started inside `every`, the sort is the soon rule's: it is tried once
      // over these lists.
      if (Date.parse(deps.now()) - lastRun < (everyMillis(every) ?? 0)) soonTried = fingerprintOf(sources)
      yield* begin(null)
    }),
    pick: (engine, press) => pressed(press, Effect.gen(function*() {
      lost()
      if (run !== null) return SAID.running
      yield* readAll
      return yield* begin(engine)
    })),
    refresh: (press) => pressed(press, Effect.gen(function*() {
      lost()
      if (run !== null) return SAID.running
      if (tie === null) return SAID.noAgent
      yield* readAll
      return yield* begin(null)
    })),
    opened: (said) => Effect.gen(function*() {
      day = /^\d{4}-\d{2}-\d{2}$/.test(said) ? said : undefined
      opened = deps.now()
      changed()
      yield* save
    }),
    setEvery: (said) => {
      const next = durationOf(said, DEFAULT_EVERY)
      if (next === every) return false
      every = next
      changed()
      return true
    },
    setSoon: (said) => {
      const next = durationOf(said, DEFAULT_SOON)
      if (next === soon) return false
      soon = next
      return true
    },
    tieTo: (next, held) => Effect.suspend(() => {
      noteHeld = held
      if (JSON.stringify(next) !== JSON.stringify(tie)) {
        tie = next
        changed()
      }
      lost()
      const mine = run
      // THE TIE NAMES THE CONVERSATION a first sort opened, which a turn can
      // end before the note says which one it is.
      if (mine === null || mine.session !== null || next === null || next.engine !== mine.engine || next.session === null) return Effect.void
      mine.session = next.session
      return mine.ended.has(next.session) ? settle : Effect.void
    }),
    conversationsChanged: (present) => Effect.sync(() => {
      // GONE OR REPLACED: nobody is left to end the old provider's turns or
      // the run said into it. A provider arriving after an absence is the one
      // any run in flight was said to, so it ends nothing.
      const lost = !present || providerThere
      providerThere = present
      if (lost) turning.clear()
      if (lost && run !== null) stop(SAID.chatGone)
      else changed()
    }),
    // THE TURN'S END IS THE VERDICT — the turn of the conversation the sort
    // was said into, and of no other.
    seen: (event) => Effect.suspend(() => {
      if (event.kind !== "turn") return Effect.void
      const who = `${event.agent}\n${event.session}`
      if (event.status === "working") {
        turning.add(who)
        return Effect.void
      }
      turning.delete(who)
      if (run === null || event.agent !== run.engine) return Effect.void
      if (run.session === null) {
        run.ended.add(event.session)
        return Effect.void
      }
      return event.session === run.session ? settle : Effect.void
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
