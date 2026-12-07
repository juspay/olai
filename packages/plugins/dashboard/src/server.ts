/**
 * THE NOW PLUGIN'S SERVER HALF — what is waiting, read off core's `Attention`
 * door, and the agent that sorts it.
 *
 * WHAT IT OWNS, all on this plugin's own scope, so switching it off stops
 * every part: the `now` cell every tab reads; one timer fiber that reads the
 * sources on a tick, on a source's change and on a page opening, and starts a
 * sort when it may; one fiber following the conversation watcher for the end
 * of a sort's turn; and the widget tools the sorting agent calls.
 *
 * THE AGENT IS THE CHAT OF THE NOTE `_olai/Now.md`. Which agent is that
 * note's own `chat-agent-session`; which model is chat's. Chat is reached per
 * call through `ConversationsWatch`, and turns are followed through
 * `WatchingWatch`, so with chat off this plugin still stands and its page says
 * no agent is set up.
 *
 * A RUN gets a random token and a snapshot of what is waiting. Each accepted
 * widget call adds one widget to the run's draft; nothing is shown while the
 * turn runs. When the turn ends, a draft with a widget replaces the dashboard
 * whole and is kept in this plugin's local state; an empty one is a failed
 * sort, in a sentence.
 */
import type { ImplementSurfaceDeps } from "@kolu/surface/server"
import { inMemoryStore } from "@kolu/surface/server"
import { markdownIn, type Reading, sessionIn, UsageFailure } from "@olai/format"
import { calls, type Tool } from "@olai/ops"
import type { Configuration } from "@olai/plugin-api/configuration"
import {
  Attention,
  type AttentionItem,
  Clock,
  ConfigurationWatch,
  ConversationsWatch,
  definePlugin,
  LocalState,
  Ops,
  Surfaces,
  Vault,
  WatchingWatch,
} from "@olai/plugin-api/services"
import { accept, CATALOGUE, type Draft, toolsOf } from "@olai/widgets"
import { Effect, Queue, Schema, Stream } from "effect"

import { NOTE } from "./index.ts"
import { sourceOf } from "./lines.ts"
import { itemsOf, lookupOf } from "./lookup.ts"
import { fingerprintOf, messageOf, type Reading as Read, TEACH } from "./message.ts"
import { localDay } from "./reading.ts"
import { Config, DEFAULT_EVERY, everyMillis } from "./settings.ts"
import { faces, name, NOTHING_READ, type Now, type Sorted, type Source, surface } from "./wire.ts"

export { faces, name, surface } from "./wire.ts"
export { Config } from "./settings.ts"

/** A day with no Now page opened pauses the timer. */
const PAUSE_AFTER = 24 * 3_600_000
/** How many sent-body records are kept. */
const SENT_KEPT = 500
const NOTE_ITEM = { kind: "note" as const, path: NOTE }
const NOTE_TEXT = [
  "# Now",
  "",
  "This note is read by the agent that sorts your Now page, before every sort.",
  "Write here what matters to you: what this week is about, who is urgent, what can always wait.",
  "",
].join("\n")

/** A refusal's own sentence, whichever shape the provider gave it. */
const reasonOf = (failure: unknown): string =>
  typeof failure === "object" && failure !== null && "reason" in failure && typeof failure.reason === "string"
    ? failure.reason
    : String(failure)

interface Run {
  readonly token: string
  readonly at: string
  readonly sources: ReadonlyArray<Source>
  readonly fingerprint: string
  draft: Draft
}

/** What this plugin keeps between restarts. */
const Kept = Schema.Struct({
  sorted: Schema.optionalKey(Schema.NullOr(Schema.Struct({
    widgets: Schema.Array(Schema.Struct({ kind: Schema.String, width: Schema.Literals(["full", "half"]), data: Schema.Unknown })),
    at: Schema.String,
    known: Schema.Array(Schema.String),
    count: Schema.Number,
    fingerprint: Schema.String,
  }))),
  sent: Schema.optionalKey(Schema.Array(Schema.String)),
  opened: Schema.optionalKey(Schema.NullOr(Schema.String)),
})

export default definePlugin({
  name,
  needs: [Attention, Clock, ConfigurationWatch, ConversationsWatch, LocalState, Ops, Surfaces, Vault, WatchingWatch],
  config: Config,
  configUpdates: "live",
  apply: Effect.gen(function*() {
    const attention = yield* Attention
    const clock = yield* Clock
    const configuration = yield* ConfigurationWatch
    const chats = yield* ConversationsWatch
    const local = yield* LocalState
    const gate = (yield* Ops).gate
    const vault = yield* Vault
    const watching = yield* WatchingWatch

    const kept = Schema.decodeUnknownOption(Kept)((yield* local.load) ?? {})
    let sorted: (Sorted & { readonly fingerprint: string }) | null = kept._tag === "Some" ? kept.value.sorted ?? null : null
    let sent: ReadonlyArray<string> = kept._tag === "Some" ? kept.value.sent ?? [] : []
    let opened: string = (kept._tag === "Some" ? kept.value.opened : null) ?? clock.now()
    const save = Effect.catch(
      Effect.suspend(() => local.save({ sorted, sent, opened })),
      (refusal) => Effect.logWarning(`dashboard: what Now holds could not be saved: ${String(refusal)}`),
    )

    let readings: ReadonlyArray<Read> = []
    let sources: ReadonlyArray<Source> = []
    let read = false
    let day: string | undefined
    let every = DEFAULT_EVERY
    let tie: { readonly engine: string; readonly session: string | null } | null = null
    let run: Run | null = null
    let lastRun = 0
    let failed: { readonly at: string; readonly said: string } | null = null
    let noteHeld = false

    /** THE CELL'S TWO WRITERS, one at a time (`olai-plugin-mail`'s server half
     *  argues the arrangement). */
    const store = inMemoryStore<Now>(NOTHING_READ)
    let ctx: { readonly cells: { readonly now: { readonly set: (value: Now) => void } } } | undefined
    const now = (): Now => {
      const door = chats.current()
      const engines = door?.engines() ?? []
      return {
        read,
        sources,
        engines: [...engines],
        agent: tie === null ? null : { engine: tie.engine, name: engines.find((one) => one.id === tie!.engine)?.name ?? tie.engine },
        sorting: run?.at ?? null,
        sorted: sorted === null ? null : { widgets: sorted.widgets, at: sorted.at, known: sorted.known, count: sorted.count },
        failed,
        every,
        paused: Date.parse(clock.now()) - Date.parse(opened) > PAUSE_AFTER,
      }
    }
    const paint = (): void => {
      const value = now()
      if (ctx === undefined) store.set(value)
      else ctx.cells.now.set(value)
    }

    const dayNow = () => day ?? localDay(clock.now())
    const readAll = Effect.gen(function*() {
      const at = dayNow()
      const answered = yield* Effect.forEach(attention.current(), (entry) =>
        Effect.map(entry.read(at), (reading) => ({ entry, reading })), { concurrency: "unbounded" })
      readings = answered.map(({ entry, reading }) => ({ plugin: entry.plugin, said: entry.said, items: reading.items.slice(0, 50) }))
      sources = answered.map(({ entry, reading }) => sourceOf(entry, reading))
      read = true
      paint()
    })

    const fail = (said: string) => Effect.sync(() => {
      failed = { at: clock.now(), said }
      run = null
      paint()
    })

    /** START A SORT: a token, a snapshot, and one message into the Now chat —
     *  its first, through `open`, when the chat has none yet. */
    const start = (engine: string | null) => Effect.gen(function*() {
      const door = chats.current()
      if (door === undefined) return yield* fail("No agent is set up: the chat plugin is off.")
      const token = crypto.randomUUID()
      const taken = new Date(clock.now())
      const time = `${String(taken.getHours()).padStart(2, "0")}:${String(taken.getMinutes()).padStart(2, "0")}`
      const message = messageOf(token, { day: dayNow(), time }, readings, new Set(sent))
      run = { token, at: clock.now(), sources, fingerprint: fingerprintOf(readings), draft: [] }
      lastRun = Date.parse(clock.now())
      failed = null
      paint()
      sent = [...sent, ...message.sent].slice(-SENT_KEPT)
      yield* save
      if (engine !== null) {
        if (!noteHeld) {
          yield* Effect.catch(gate.run({ op: "create-doc", file: NOTE, text: NOTE_TEXT }, "web"), () => Effect.void)
        }
        const opened = yield* Effect.result(door.open({ about: NOTE_ITEM, engine, say: message.text, teach: TEACH, readOnly: { keeps: name } }))
        const refusal = opened._tag === "Success" ? opened.success.refusal : reasonOf(opened.failure)
        if (refusal !== null) return yield* fail(refusal)
        return
      }
      const said = yield* door.say({ about: NOTE_ITEM, text: message.text })
      if (!said) yield* fail("The Now chat could not be reached; open it from the chat link and try again.")
    })

    /** May the timer start a sort now? */
    const mayStart = (): boolean => {
      const ms = everyMillis(every)
      if (ms === null || ms === undefined) return false
      if (tie === null || run !== null || chats.current() === undefined) return false
      if (Date.parse(clock.now()) - Date.parse(opened) > PAUSE_AFTER) return false
      if (Date.parse(clock.now()) - lastRun < ms) return false
      return fingerprintOf(readings) !== (sorted?.fingerprint ?? "")
    }

    const wakes = yield* Queue.sliding<void>(1)
    const wake = Queue.offer(wakes, undefined)
    const tick = Effect.gen(function*() {
      yield* readAll
      if (mayStart()) yield* start(null)
    })
    yield* Effect.forkScoped(Effect.forever(Effect.gen(function*() {
      yield* tick
      const ms = everyMillis(every)
      const timer = ms === null || ms === undefined ? Effect.never : Effect.sleep(ms)
      yield* Effect.raceFirst(timer, Queue.take(wakes))
    })))
    yield* Effect.forkScoped(Stream.runForEach(attention.changes, () => wake))

    /** THE `every` SETTING, followed live; a change re-arms the timer. */
    const follow = (value: Configuration | undefined) => Effect.gen(function*() {
      if (value === undefined) return
      const said = value.rows.get(name)?.config["every"]
      const next = typeof said === "string" && everyMillis(said) !== undefined ? said : DEFAULT_EVERY
      if (next === every) return
      every = next
      paint()
      yield* wake
    })
    yield* follow(configuration.current())
    yield* Effect.forkScoped(Stream.runForEach(configuration.changes, follow))

    /** WHICH AGENT: the note's own tie, read off each revision. */
    yield* vault.revision((revision: { readonly value: Reading }) => Effect.sync(() => {
      const note = markdownIn(revision.value.set).find((one) => one.path === NOTE)
      noteHeld = note !== undefined
      const value = note?.props["chat-agent-session"]
      const next = typeof value === "string" ? sessionIn(value) : null
      if (JSON.stringify(next) === JSON.stringify(tie)) return
      tie = next
      paint()
    }))

    /** THE TURN'S END IS THE VERDICT. */
    yield* Effect.forkScoped(Stream.runForEach(watching.seen, (event) => Effect.gen(function*() {
      if (event.kind !== "turn" || event.status !== "done" || run === null || tie === null) return
      if (event.agent !== tie.engine || (tie.session !== null && event.session !== tie.session)) return
      const finished = run
      if (finished.draft.length === 0) {
        return yield* fail("The agent finished without sending a widget olai could show.")
      }
      sorted = {
        widgets: finished.draft,
        at: clock.now(),
        known: [...itemsOf(finished.sources).keys()],
        count: itemsOf(finished.sources).size,
        fingerprint: finished.fingerprint,
      }
      run = null
      failed = null
      paint()
      yield* save
    })))

    /** THE WIDGET TOOLS — one per widget in the kit's catalogue, each taking the
     *  run's token. Refused calls leave the draft as it was. */
    const tools: ReadonlyArray<Tool> = toolsOf(CATALOGUE).map((tool) => calls(
      tool.name,
      tool.title,
      `${tool.description} Pass the run token from the message as run. Optional width: full (default) or half; two halves sit side by side.`,
      Schema.Struct({ run: Schema.String, ...tool.input.fields }),
      true,
      (_client: unknown, args: { readonly run: string } & Record<string, unknown>) => Effect.suspend(() => {
        if (run === null || args.run !== run.token) {
          return Effect.fail(new UsageFailure({ reason: "This is not the current Now run's token; only the run olai just sent may compose the page." }))
        }
        const { run: _token, ...input } = args
        const answer = accept(CATALOGUE, run.draft, tool.name, input, lookupOf(run.sources, dayNow()))
        if (!answer.ok) return Effect.fail(new UsageFailure({ reason: answer.refused }))
        run.draft = answer.draft
        return Effect.succeed({ accepted: true, widgets: answer.draft.length })
      }),
    ))

    yield* (yield* Surfaces).register({
      surface,
      faces,
      tools,
      deps: {
        cells: { now: { store } },
        procedures: {
          agent: {
            pick: ({ input }) => Effect.gen(function*() {
              if (run !== null) return { refused: "A sort is already running." }
              yield* readAll
              yield* start(input.engine)
              return { refused: failed?.said ?? null }
            }),
            refresh: () => Effect.gen(function*() {
              if (run !== null) return { refused: "A sort is already running." }
              if (tie === null) return { refused: "Pick an agent first." }
              yield* readAll
              yield* start(null)
              return { refused: failed?.said ?? null }
            }),
          },
          page: {
            opened: ({ input }) => Effect.gen(function*() {
              day = /^\d{4}-\d{2}-\d{2}$/.test(input.day) ? input.day : undefined
              opened = clock.now()
              yield* save
              yield* wake
              return {}
            }),
          },
        },
      } satisfies ImplementSurfaceDeps<typeof surface.spec>,
      published: (value) => {
        ctx = value as typeof ctx
        paint()
      },
    })
  }),
})

/** The type a source's full reading carries on the server, bodies included. */
export type { AttentionItem }
