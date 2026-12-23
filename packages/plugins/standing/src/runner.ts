/**
 * THE RUNNER — the standing instructions' runs, as one value a test can hold.
 *
 * It owns no fiber and reads no service: the server half hands it a clock,
 * the instructions as each revision has them, the delivery door (per call,
 * `undefined` while chat is off), a writer, and calls it from its own fibers
 * (`./server.ts`). Everything here is one activation's state, gone with it.
 *
 * ONE RUN AT A TIME on this computer, in due order. A run is CLAIMED with a
 * look and a claim and nothing suspended between, by the timer's step alone,
 * so two cannot start. Then, in order:
 *
 *   1. one write adds the run's row as the instruction's first child
 *      (`Running since HH:MM`, `standing-run: running`) and moves its cursor
 *      to the due instant (a run asked for by hand leaves the cursor);
 *   2. the row's conversation is found among the delivery door's recipients,
 *      or the run fails;
 *   3. the message is delivered, composed when it enters the chat and dropped
 *      if this run is no longer the one in hand: the run is SENT;
 *   4. the delivered message carrying its token makes it RUNNING, and the
 *      next finished turn of that conversation ends it, with the report the
 *      agent gave or as a failure.
 *
 * Every other ending is a row too: the next due time arriving while SENT
 * fails the run and starts the new one; arriving while RUNNING writes a
 * skipped row and moves the cursor; chat going while either fails it; a row
 * still `running` when this activation first reads the directory failed when
 * olai stopped. Each failed row is a `todo`, and the third failure in a row
 * switches the instruction off.
 */
import { stampOf, type WriteRequest } from "@olai/format"
import type { ConversationSeen, Deliveries } from "@olai/plugin-api/services"
import { Effect } from "effect"

import type { Instruction } from "./instructions.ts"
import { ON_KEY, RAN_KEY, RUN_KEY } from "./kinds.ts"
import { FAILED, noteOf, OVER, PAUSED, REFUSED, type Report, runMessageOf, TITLE } from "./message.ts"
import { scheduleOf } from "./schedule.ts"
import type { Zone } from "./when.ts"

/** The longest the timer sleeps: one long sleep fires late after the computer
 *  was suspended, and each step reads the wall clock. */
export const STEP = 60_000

export type Door = Pick<Deliveries, "scopes" | "deliver">

export interface RunnerDeps {
  readonly machine: string
  /** The plugin whose message and tools these are: this one. */
  readonly keeps: string
  readonly now: () => number
  readonly zone?: Zone
  /** Whether a conversations provider stands now. */
  readonly chatOn: () => boolean
  /** The delivery door while chat is on. */
  readonly door: () => Door | undefined
  /** One write, as this plugin: `true` when it landed. */
  readonly write: (request: WriteRequest) => Effect.Effect<boolean>
  /** Called after every change a reader would see. */
  readonly changed: () => void
  /** Called when the timer should step again: a run ended, or one was asked for. */
  readonly wake: () => void
  readonly token?: () => string
  readonly rowId?: () => string
}

interface Run {
  readonly token: string
  readonly id: string
  readonly title: string
  /** The run's own row. */
  readonly row: string
  readonly due: number | null
  readonly late: boolean
  readonly missed: number
  readonly started: number
  readonly engine: string
  readonly session: string
  state: "claimed" | "sent" | "running"
  report: Report | null
}

export interface Runner {
  /** The instructions as the latest revision has them. */
  readonly revised: (instructions: ReadonlyArray<Instruction>) => void
  readonly instructions: () => ReadonlyArray<Instruction>
  /** The run in hand for this instruction, as its chip says it. */
  readonly runOf: (id: string) => "sent" | "running" | null
  /** "From now" for an instruction whose cursor is absent or unreadable:
   *  when this activation first saw it. */
  readonly since: (id: string) => number
  /** THE TIMER'S STEP: repair what a stopped olai left, end what the clock
   *  ended, and start the next run that is due. */
  readonly tick: Effect.Effect<void>
  /** How long the timer may sleep, unless woken: until the next due instant,
   *  never longer than {@link STEP}. */
  readonly nextWake: () => number
  /** A person's Run now: refused in words, or asked for. */
  readonly runNow: (id: string) => string | null
  /** A conversation event: the message landing, and a turn ending. */
  readonly seen: (event: ConversationSeen) => Effect.Effect<void>
  /** The conversations provider went (`false`) or arrived (`true`); a run
   *  said to a provider that went or was replaced fails. */
  readonly conversationsChanged: (present: boolean) => Effect.Effect<void>
  /** The agent's report: accepted for the running run's token, else refused. */
  readonly report: (token: string, report: Report) => string | null
}

const randomId = (): string => `run-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`

export const makeRunner = (deps: RunnerDeps): Runner => {
  let instructions: ReadonlyArray<Instruction> = []
  /** Nothing read yet: the first revision is when a stopped olai's rows are
   *  repaired. */
  let repaired = false
  let run: Run | null = null
  /** Runs a person asked for, in the order they asked. */
  const wanted: Array<{ readonly id: string; readonly at: number }> = []
  const firstSeen = new Map<string, number>()
  /** THE CURSOR THIS ACTIVATION LAST WROTE, per instruction: a revision
   *  arrives after the write that moved it, and until then this is the
   *  cursor, so the same time is never handled twice. */
  const handled = new Map<string, number>()
  /** A due instant whose claim could not be written: not claimed again. */
  const unwritten = new Map<string, number>()
  let providerThere = deps.chatOn()

  const since = (id: string): number => {
    const seen = firstSeen.get(id)
    if (seen !== undefined) return seen
    const at = deps.now()
    firstSeen.set(id, at)
    return at
  }
  const find = (id: string): Instruction | undefined => instructions.find((one) => one.id === id)
  /** The instruction with the cursor this activation knows. */
  const current = (one: Instruction): Instruction => {
    const wrote = handled.get(one.id)
    return wrote !== undefined && (one.ran === undefined || wrote > one.ran) ? { ...one, ran: wrote } : one
  }
  const scheduleFor = (one: Instruction) => scheduleOf(current(one), deps.machine, deps.now(), since(one.id), deps.zone)
  const stamp = (at: number): string => stampOf(new Date(at))

  /** THE ONE PLACE A RUN FAILS: its row says why, is a `todo` dated now, and
   *  the third failure in a row switches the instruction off. */
  const failRow = (instruction: Instruction | undefined, row: string, why: string): Effect.Effect<void> => {
    const earlier = (instruction?.runs ?? []).filter((one) => one.id !== row).slice(0, 2)
    const pause = instruction !== undefined && earlier.length === 2 && earlier.every((one) => one.state === "failed")
    const failed: WriteRequest = {
      op: "update", id: row, title: TITLE.failed(why), date: stamp(deps.now()), mark: "todo",
      props: { [RUN_KEY]: "failed" }, ...(pause ? { desc: PAUSED } : {}),
    }
    return Effect.asVoid(deps.write(pause
      ? { op: "apply", ops: [failed, { op: "update", id: instruction.id, props: { [ON_KEY]: null } }] }
      : failed))
  }
  /** ...and ends the run in hand with it. */
  const fail = (mine: Run, why: string): Effect.Effect<void> => Effect.suspend(() => {
    if (run !== mine) return Effect.void
    run = null
    deps.changed()
    deps.wake()
    return failRow(find(mine.id), mine.row, why)
  })

  /** THE TURN ENDED: the report becomes the row, or the run failed. */
  const settle = (mine: Run): Effect.Effect<void> => Effect.suspend(() => {
    if (run !== mine) return Effect.void
    const report = mine.report
    if (report === null) return fail(mine, FAILED.noReport)
    run = null
    deps.changed()
    deps.wake()
    return Effect.asVoid(deps.write({
      op: "update", id: mine.row, title: report.did, desc: noteOf(report, mine, deps.now(), deps.zone),
      props: { [RUN_KEY]: "done" },
    }))
  })

  /** A STOPPED OLAI'S ROWS: each `running` row of an instruction on here,
   *  with no run in hand, failed when olai stopped. */
  const repair = Effect.suspend(() => {
    repaired = true
    const stale = instructions
      .filter((one) => one.on === deps.machine)
      .flatMap((one) => one.runs.filter((row) => row.state === "running" && row.id !== run?.row).map((row) => ({ one, row: row.id })))
    return Effect.forEach(stale, ({ one, row }) => failRow(one, row, FAILED.stopped), { discard: true })
  })

  /** THE NEXT DUE TIME OF THE RUN IN HAND'S INSTRUCTION ARRIVED. */
  const overtaken = Effect.suspend(() => {
    const mine = run
    if (mine === null || mine.state === "claimed") return Effect.void
    const one = find(mine.id)
    if (one === undefined) return Effect.void
    const schedule = scheduleFor(one)
    if (schedule.state !== "due") return Effect.void
    if (mine.state === "sent") return fail(mine, FAILED.notStarted)
    // RUNNING: this time is skipped, said in a row, and the cursor moves past it.
    handled.set(one.id, schedule.at)
    deps.changed()
    return Effect.asVoid(deps.write({
      op: "apply",
      ops: [
        {
          op: "add", parent: one.id, id: deps.rowId?.() ?? randomId(), ...(one.first === undefined ? {} : { before: one.first }),
          title: TITLE.skipped(schedule.at, mine.started, deps.zone), date: stamp(deps.now()), props: { [RUN_KEY]: "skipped" },
        },
        { op: "update", id: one.id, props: { [RAN_KEY]: stamp(schedule.at) } },
      ],
    }))
  })

  /** WHAT RUNS NEXT, if anything may: the earliest due instruction on here,
   *  or the earliest a person asked for. */
  const nextUp = (): { readonly one: Instruction; readonly due: number | null; readonly late: boolean; readonly missed: number } | null => {
    if (run !== null || !deps.chatOn()) return null
    let best: { readonly one: Instruction; readonly due: number | null; readonly late: boolean; readonly missed: number; readonly at: number } | null = null
    for (const one of instructions) {
      const schedule = scheduleFor(one)
      if (schedule.state !== "due" || unwritten.get(one.id) === schedule.at) continue
      if (best === null || schedule.at < best.at) best = { one, due: schedule.at, late: schedule.late, missed: schedule.missed, at: schedule.at }
    }
    for (const ask of wanted) {
      const one = find(ask.id)
      if (one === undefined || one.on !== deps.machine) continue
      if (best === null || ask.at < best.at) best = { one, due: null, late: false, missed: 0, at: ask.at }
    }
    return best
  }

  /** THE ONE PLACE A RUN BEGINS: the claim, its row, the recipient, the message. */
  const begin = Effect.gen(function*() {
    const next = nextUp()
    if (next === null) return
    const { one } = next
    if (next.due === null) wanted.splice(wanted.findIndex((ask) => ask.id === one.id), 1)
    const chat = one.chat
    const started = deps.now()
    const mine: Run = {
      token: deps.token?.() ?? crypto.randomUUID(),
      id: one.id, title: one.title, row: deps.rowId?.() ?? randomId(),
      due: next.due, late: next.late, missed: next.missed, started,
      engine: chat?.engine ?? "", session: chat?.session ?? "",
      state: "claimed", report: null,
    }
    run = mine
    if (next.due !== null) handled.set(one.id, next.due)
    deps.changed()
    const added: WriteRequest = {
      op: "add", parent: one.id, id: mine.row, ...(one.first === undefined ? {} : { before: one.first }),
      title: TITLE.running(started, deps.zone), date: stamp(started), props: { [RUN_KEY]: "running" },
    }
    const landed = yield* deps.write(next.due === null
      ? added
      : { op: "apply", ops: [added, { op: "update", id: one.id, props: { [RAN_KEY]: stamp(next.due) } }] })
    if (!landed) {
      // NOTHING WAS WRITTEN, so there is no row to say so in: the time is
      // not claimed again by this activation, and the write's refusal is
      // in the log.
      if (next.due !== null) {
        handled.delete(one.id)
        unwritten.set(one.id, next.due)
      }
      if (run === mine) run = null
      deps.changed()
      return
    }
    if (run !== mine) return
    const door = deps.door()
    const recipient = chat === null || chat.session === null
      ? undefined
      : door?.scopes().find((one) => one.agent === chat.engine && one.session === chat.session)
    if (door === undefined || recipient === undefined) return yield* fail(mine, FAILED.noConversation)
    mine.state = "sent"
    deps.changed()
    yield* door.deliver(
      recipient,
      () => run === mine ? runMessageOf({ ...mine, title: find(mine.id)?.title ?? mine.title }, deps.now(), deps.zone) : null,
      { coalesce: `run:${mine.row}` },
    )
  })

  return {
    revised: (next) => {
      instructions = next
      // A CURSOR THE FILE NOW HOLDS is the file's again: a person who moves it
      // back afterwards is read.
      for (const one of next) {
        const wrote = handled.get(one.id)
        if (wrote !== undefined && one.ran !== undefined && one.ran >= wrote) handled.delete(one.id)
      }
      deps.changed()
    },
    instructions: () => instructions,
    runOf: (id) => run !== null && run.id === id ? (run.state === "running" ? "running" : "sent") : null,
    since,
    tick: Effect.gen(function*() {
      if (!repaired && instructions.length > 0) yield* repair
      yield* overtaken
      yield* begin
      deps.changed()
    }),
    nextWake: () => {
      const now = deps.now()
      let soonest = STEP
      for (const one of instructions) {
        const schedule = scheduleFor(one)
        if (schedule.state === "waiting" || schedule.state === "due") soonest = Math.min(soonest, schedule.next - now)
      }
      return Math.max(1, soonest)
    },
    runNow: (id) => {
      const one = find(id)
      if (one === undefined) return REFUSED.notInstruction
      if (!deps.chatOn()) return REFUSED.chatOff
      if (one.on !== deps.machine) return REFUSED.notOn
      if (run?.id === id || wanted.some((ask) => ask.id === id)) return REFUSED.running
      wanted.push({ id, at: deps.now() })
      deps.wake()
      return null
    },
    seen: (event) => Effect.suspend(() => {
      const mine = run
      if (mine === null) return Effect.void
      if (event.kind === "delivered") {
        if (
          mine.state === "sent" && event.from === deps.keeps && event.agent === mine.engine && event.session === mine.session
          && event.body.split("\n").some((line) => line.trim() === `Standing run: ${mine.token}`)
        ) {
          mine.state = "running"
          deps.changed()
        }
        return Effect.void
      }
      if (event.kind !== "turn" || event.status !== "done") return Effect.void
      return mine.state === "running" && event.agent === mine.engine && event.session === mine.session ? settle(mine) : Effect.void
    }),
    conversationsChanged: (present) => Effect.suspend(() => {
      // GONE OR REPLACED: nothing the old provider promised survives it. A
      // provider arriving after an absence ends nothing, and steps the timer.
      const lost = !present || providerThere
      providerThere = present
      deps.changed()
      deps.wake()
      const mine = run
      return lost && mine !== null && mine.state !== "claimed" ? fail(mine, FAILED.chatGone) : Effect.void
    }),
    report: (token, report) => {
      if (run === null || run.token !== token || run.state !== "running") return OVER
      run.report = report
      return null
    },
  }
}
