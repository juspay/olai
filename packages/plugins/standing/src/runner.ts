/**
 * THE RUNNER — which standing instruction runs next, and what each run
 * leaves, as one value a test can hold.
 *
 * It owns no fiber and reads no service: the server half hands it a clock,
 * the instructions as each revision has them, the turn it drives
 * (`./turn.ts`), a writer, and calls it from its own fibers (`./server.ts`).
 * What a run writes is `./rows.ts`'s, as pure functions of how it ended.
 * Everything here is one activation's state, gone with it.
 *
 * ONE RUN AT A TIME on this computer, in due order. A run is CLAIMED with a
 * look and a claim and nothing suspended between, by the timer's step alone,
 * so two cannot start. A claim whose row's chat is not this plugin's own
 * read-only one, or has no conversation here, writes its row failed and says
 * nothing; otherwise one write adds its row and moves the cursor, and the turn
 * is started. The turn says how it ended, and the row says so.
 *
 * Every other ending is a row too: a run not yet started whose instruction
 * left this computer, lost its rule or its own chat, or went, is released; the
 * next due time arriving fails a run that has not started, and is skipped
 * while one runs; chat going fails it; the activation ending releases it; and
 * a row still `running` when this activation first reads the directory is
 * failed. Each failed row is a `todo`, and the third failure in a row
 * switches the instruction off. A write the directory refuses is said on the
 * instruction's chip until one of its writes lands.
 */
import type { WriteRequest } from "@olai/format"
import { Effect } from "effect"

import { type Instruction, ownChat } from "./instructions.ts"
import { FAILED, REFUSED, runMessageOf } from "./message.ts"
import * as rows from "./rows.ts"
import { BY_HAND, cursorOf, scheduleOf, timingOf } from "./schedule.ts"
import type { Ended, Turn } from "./turn.ts"
import type { Zone } from "./when.ts"

/** The longest the timer sleeps: one long sleep fires late after the computer
 *  was suspended, and each step reads the wall clock. */
export const STEP = 60_000

export interface RunnerDeps {
  readonly machine: string
  readonly now: () => number
  readonly zone?: Zone
  /** Whether a run's chat can be reached now: a delivery door is handed out. */
  readonly chatOn: () => boolean
  /** One write, as this plugin: the directory's refusal in words, or `null`. */
  readonly write: (request: WriteRequest) => Effect.Effect<string | null>
  /** Called after every change a reader would see. */
  readonly changed: () => void
  /** Called when the timer should step again: a run ended, or one was asked for. */
  readonly wake: () => void
  readonly token?: () => string
  readonly rowId?: () => string
}

/** The run in hand. */
interface Claim extends rows.Claimed {
  readonly title: string
  readonly engine: string
  readonly session: string
  readonly token: string
}

/** What this activation remembers of one instruction. */
interface Memory {
  /** When it was first seen: "from now", for a cursor it cannot read. */
  firstSeen?: number
  /** The cursor this activation last wrote, until a revision holds it. */
  wrote?: number
  /** A due time whose claim the directory refused: not claimed again until
   *  the directory changes. */
  blocked?: number
  /** The directory's refusal of this instruction's last write. */
  refused?: string
}

export interface Runner {
  /** The instructions as the latest revision has them; the directory
   *  changed, so a claim it refused may be tried again. */
  readonly revised: (instructions: ReadonlyArray<Instruction>) => void
  readonly instructions: () => ReadonlyArray<Instruction>
  /** The run in hand for this instruction, as its chip says it. */
  readonly runOf: (id: string) => "sent" | "running" | null
  /** The title of the instruction whose run this one waits behind, or `null`. */
  readonly waitingFor: (id: string) => string | null
  /** The directory's refusal of this instruction's last write, or `null`. */
  readonly unrecorded: (id: string) => string | null
  readonly since: (id: string) => number
  /** THE TIMER'S STEP. */
  readonly tick: Effect.Effect<void>
  /** How long the timer may sleep, unless woken: until the next due instant,
   *  never longer than {@link STEP}. */
  readonly nextWake: () => number
  /** A person's Run now: refused in words, or asked for. */
  readonly runNow: (id: string) => string | null
  /** How the turn in hand ended (`./turn.ts`). */
  readonly ended: (ended: Ended) => Effect.Effect<void>
  /** The activation is ending: the run in hand is released with a row. */
  readonly stop: Effect.Effect<void>
}

const randomId = (): string => `run-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`

export const makeRunner = (deps: RunnerDeps, turn: Pick<Turn, "state" | "start" | "reachable" | "drop">): Runner => {
  let instructions: ReadonlyArray<Instruction> = []
  /** The first revision is when a stopped olai's rows are repaired. */
  let repaired = false
  let claim: Claim | null = null
  /** Runs a person asked for, in the order they asked. */
  const wanted: Array<{ readonly id: string; readonly at: number }> = []
  const memory = new Map<string, Memory>()

  const remembered = (id: string): Memory => {
    let held = memory.get(id)
    if (held === undefined) memory.set(id, held = {})
    return held
  }
  const since = (id: string): number => remembered(id).firstSeen ??= deps.now()
  const find = (id: string): Instruction | undefined => instructions.find((one) => one.id === id)
  /** The instruction with the cursor this activation knows. */
  const current = (one: Instruction): Instruction => {
    const wrote = memory.get(one.id)?.wrote
    return wrote !== undefined && (one.ran === undefined || wrote > one.ran) ? { ...one, ran: wrote } : one
  }
  const scheduleFor = (one: Instruction) => scheduleOf(current(one), deps.machine, deps.now(), since(one.id), deps.zone)
  /** On this computer. */
  const onHere = (one: Instruction | undefined): one is Instruction => one !== undefined && one.on === deps.machine
  /** Due now, and not a time whose claim the directory refused. */
  const dueAt = (one: Instruction): number | null => {
    const schedule = scheduleFor(one)
    return schedule.state === "due" && memory.get(one.id)?.blocked !== schedule.at ? schedule.at : null
  }

  /** ONE WRITE OF ONE INSTRUCTION'S: a refusal is kept for its chip, and a
   *  write that lands clears it. */
  const record = (id: string, request: WriteRequest): Effect.Effect<boolean> =>
    Effect.map(deps.write(request), (refused) => {
      const held = remembered(id)
      if (refused === null) delete held.refused
      else held.refused = refused
      deps.changed()
      return refused === null
    })

  /** A WRITE THAT CARRIED THE CURSOR TO `due`: once it lands this activation
   *  holds `due` as the cursor; refused, `due` is not claimed again until the
   *  directory changes. */
  const cursorWritten = (id: string, due: number, landed: boolean): void => {
    if (landed) remembered(id).wrote = due
    else remembered(id).blocked = due
  }

  /** THE ONE PLACE A RUN IN HAND ENDS WITH A FAILURE. */
  const fail = (mine: Claim, why: string): Effect.Effect<void> => Effect.suspend(() => {
    if (claim !== mine) return Effect.void
    claim = null
    turn.drop()
    deps.changed()
    deps.wake()
    return Effect.asVoid(record(mine.id, rows.failed(find(mine.id), mine.row, why, deps.now())))
  })

  /** A STOPPED OLAI'S ROWS: each `running` row of an instruction on here or
   *  switched off meanwhile, with no run in hand, is failed. */
  const repair = Effect.suspend(() => {
    repaired = true
    const stale = instructions
      .filter((one) => one.on === deps.machine || one.on === undefined)
      .flatMap((one) => one.runs.filter((row) => row.state === "running" && row.id !== claim?.row).map((row) => ({ one, row: row.id })))
    return Effect.forEach(stale, ({ one, row }) => record(one.id, rows.failed(one, row, FAILED.stillRunning, deps.now())), { discard: true })
  })

  /** A RUN NOT YET STARTED WHOSE INSTRUCTION NO LONGER WANTS IT — switched
   *  off, moved, gone, its rule broken, or its chat no longer its own — is
   *  released with a row. One already running ends with its turn. */
  const released = Effect.suspend(() => {
    const mine = claim
    if (mine === null || turn.state() !== "sent") return Effect.void
    const one = find(mine.id)
    if (!onHere(one)) return fail(mine, FAILED.released)
    if (!ownChat(one)) return fail(mine, FAILED.notOwnChat)
    return Effect.void
  })

  /** THE NEXT DUE TIME OF THE RUN IN HAND'S INSTRUCTION ARRIVED. */
  const overtaken = Effect.suspend(() => {
    const mine = claim
    const state = turn.state()
    if (mine === null || state === null) return Effect.void
    const one = find(mine.id)
    if (one === undefined) return Effect.void
    const at = dueAt(one)
    if (at === null) return Effect.void
    if (state === "sent") return fail(mine, FAILED.notStarted)
    // RUNNING: this time is skipped, said in a row, and the cursor moves past it.
    return Effect.map(record(one.id, rows.skipped(one, deps.rowId?.() ?? randomId(), at, mine.started, deps.now(), deps.zone)), (landed) =>
      cursorWritten(one.id, at, landed))
  })

  /** WHAT RUNS NEXT, if anything may: the earliest due instruction on here,
   *  or the earliest a person asked for. */
  const nextUp = (): { readonly one: Instruction; readonly due: number | null } | null => {
    if (claim !== null || !deps.chatOn()) return null
    let best: { readonly one: Instruction; readonly due: number | null; readonly at: number } | null = null
    for (const one of instructions) {
      const at = dueAt(one)
      if (at !== null && (best === null || at < best.at)) best = { one, due: at, at }
    }
    for (const ask of wanted) {
      const one = find(ask.id)
      if (onHere(one) && (best === null || ask.at < best.at)) best = { one, due: null, at: ask.at }
    }
    return best
  }

  /** THE ONE PLACE A RUN BEGINS. */
  const begin = Effect.gen(function*() {
    const next = nextUp()
    if (next === null) return
    const { one, due } = next
    if (due === null) wanted.splice(wanted.findIndex((ask) => ask.id === one.id), 1)
    const started = deps.now()
    const timing = due === null ? BY_HAND : timingOf(one.rule, cursorOf(current(one), since(one.id)), due, started, deps.zone)
    const mine: Claim = {
      ...timing, id: one.id, title: one.title, row: deps.rowId?.() ?? randomId(), started,
      engine: one.chat?.engine ?? "", session: one.chat?.session ?? "", token: deps.token?.() ?? crypto.randomUUID(),
    }
    claim = mine
    deps.changed()
    // THE ROW'S CHAT IS CHECKED AT THE CLAIM: a run is said only into this
    // plugin's own read-only chat, and only one this computer can reach.
    const why = !ownChat(one) ? FAILED.notOwnChat
      : one.chat?.session == null || !turn.reachable(mine.engine, mine.session) ? FAILED.noConversation
      : null
    const landed = yield* record(one.id, why === null ? rows.claimed(one, mine, deps.zone) : rows.claimedFailed(one, mine, why, started))
    if (due !== null) cursorWritten(one.id, due, landed)
    if (why !== null || !landed) {
      if (claim === mine) claim = null
      deps.changed()
      if (why !== null) deps.wake()
      return
    }
    if (claim !== mine) return
    const sent = yield* turn.start({
      id: mine.id, token: mine.token, engine: mine.engine, session: mine.session,
      message: () => runMessageOf({ ...mine, title: find(mine.id)?.title ?? mine.title }, deps.now(), deps.zone),
      wanted: () => {
        const now = find(mine.id)
        return claim === mine && onHere(now) && ownChat(now)
      },
    })
    if (!sent) yield* fail(mine, FAILED.noConversation)
  })

  return {
    revised: (next) => {
      instructions = next
      for (const one of next) {
        const held = memory.get(one.id)
        if (held === undefined) continue
        // THE DIRECTORY CHANGED: a refused claim may land now.
        delete held.blocked
        // A CURSOR THE FILE NOW HOLDS is the file's again.
        if (held.wrote !== undefined && one.ran !== undefined && one.ran >= held.wrote) delete held.wrote
      }
      deps.changed()
    },
    instructions: () => instructions,
    runOf: (id) => claim !== null && claim.id === id ? turn.state() ?? "sent" : null,
    waitingFor: (id) => {
      if (claim === null || claim.id === id) return null
      const one = find(id)
      if (one === undefined) return null
      return dueAt(one) !== null || wanted.some((ask) => ask.id === id) ? claim.title : null
    },
    unrecorded: (id) => memory.get(id)?.refused ?? null,
    since,
    tick: Effect.gen(function*() {
      if (!repaired && instructions.length > 0) yield* repair
      yield* released
      yield* overtaken
      // AN ASK WHOSE INSTRUCTION LEFT THIS COMPUTER is dropped, not kept for
      // the next time it is switched on.
      for (let at = wanted.length - 1; at >= 0; at--) if (!onHere(find(wanted[at]!.id))) wanted.splice(at, 1)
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
      if (claim?.id === id || wanted.some((ask) => ask.id === id)) return REFUSED.running
      wanted.push({ id, at: deps.now() })
      deps.changed()
      deps.wake()
      return null
    },
    ended: (ended) => Effect.suspend(() => {
      const mine = claim
      if (mine === null) return Effect.void
      if (ended.kind === "chat-gone") return fail(mine, FAILED.chatGone)
      if (ended.kind === "unreported") return fail(mine, FAILED.noReport)
      claim = null
      deps.changed()
      deps.wake()
      return Effect.asVoid(record(mine.id, rows.done(mine, ended.report, deps.now(), deps.zone)))
    }),
    stop: Effect.suspend(() => {
      const mine = claim
      return mine === null ? Effect.void : fail(mine, FAILED.pluginStopped)
    }),
  }
}
