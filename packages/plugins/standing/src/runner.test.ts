import type { AgentItem, WriteRequest } from "@olai/format"
import { expect, test } from "bun:test"
import { Effect } from "effect"

import type { Instruction, RunRow } from "./instructions.ts"
import { makeRunner, STEP } from "./runner.ts"
import { type Door, makeTurn } from "./turn.ts"
import { parseWhen } from "./when.ts"

/** A local instant in August 2026, which no zone shifts its clock in. */
const local = (day: number, hour = 0, minute = 0): number => new Date(2026, 7, day, hour, minute).getTime()
const HERE = "kitchen-laptop"
const ROW: AgentItem = { kind: "node", id: "bins" }

const instruction = (over: Partial<Instruction> = {}): Instruction => ({
  id: "bins", title: "Put the bins out", file: "house.olai", said: "every day at 08:00", rule: parseWhen("every day at 08:00"),
  on: HERE, ran: local(11, 8), chat: { engine: "claude", session: "s1" }, keeps: "standing", first: undefined, runs: [],
  ...over,
})
const plants = (over: Partial<Instruction> = {}): Instruction =>
  instruction({ id: "plants", title: "Water the plants", chat: { engine: "claude", session: "s2" }, ...over })

/** One runner's world: a clock moved by hand, a delivery door that records
 *  each message's thunk and key, a writer that records each write (and
 *  refuses the ones `refuse` names), and chat on. */
const world = (start: number, instructions: ReadonlyArray<Instruction>, options: { readonly recipients?: boolean; readonly refuse?: (request: WriteRequest) => string | null } = {}) => {
  let now = start
  let chatOn = true
  let tokens = 0
  let rows = 0
  let refuse = options.refuse ?? (() => null)
  const writes: Array<WriteRequest> = []
  const refused: Array<WriteRequest> = []
  const sent: Array<{ readonly say: () => string | null; readonly coalesce: string | undefined; readonly session: string }> = []
  let wakes = 0
  const door: Door = {
    scopes: () => options.recipients === false ? [] : [
      { agent: "claude", session: "s1", pick: null, current: () => true },
      { agent: "claude", session: "s2", pick: null, current: () => true },
    ],
    deliver: (to, say, how) => Effect.sync(() => { sent.push({ say, coalesce: how?.coalesce, session: to.session }) }),
  }
  const turn = makeTurn({ keeps: "standing", door: () => chatOn ? door : undefined, chatOn: () => chatOn, changed: () => {}, ended: (ended) => runner.ended(ended) })
  const runner = makeRunner({
    machine: HERE,
    keeps: "standing",
    now: () => now,
    chatOn: () => chatOn,
    write: (request) => Effect.sync(() => {
      const no = refuse(request)
      if (no === null) writes.push(request)
      else refused.push(request)
      return no
    }),
    changed: () => {},
    wake: () => { wakes++ },
    token: () => `t${++tokens}`,
    rowId: () => `row${++rows}`,
  }, turn)
  runner.revised(instructions)
  const run = <A,>(effect: Effect.Effect<A>): Promise<A> => Effect.runPromise(effect)
  return {
    runner, turn, writes, refused, sent, run,
    wakes: () => wakes,
    at: (ms: number) => { now = ms },
    chat: (on: boolean) => { chatOn = on },
    refusing: (next: (request: WriteRequest) => string | null) => { refuse = next },
    tick: () => run(runner.tick),
    /** The newest message as it enters the chat, and the event chat tells. */
    deliver: async (which = sent.length - 1) => {
      const one = sent[which]!
      const body = one.say()
      if (body !== null) await run(turn.seen({ kind: "delivered", id: `m${which}`, from: "standing", agent: "claude", session: one.session, body }))
      return body
    },
    turnEnds: (session = "s1") => run(turn.seen({ kind: "turn", agent: "claude", session, status: "done" })),
  }
}

/** The ops of a write: one, or each of an apply's. */
const opsOf = (request: WriteRequest | undefined): ReadonlyArray<WriteRequest> =>
  request === undefined ? [] : request.op === "apply" ? request.ops as ReadonlyArray<WriteRequest> : [request]
const updateOf = (request: WriteRequest | undefined, id: string) => {
  const found = opsOf(request).find((one) => one.op === "update" && one.id === id)
  if (found?.op !== "update") throw new Error(`no update of ${id} in ${JSON.stringify(request)}`)
  return found
}
const addOf = (request: WriteRequest | undefined) => {
  const found = opsOf(request).find((one) => one.op === "add")
  if (found?.op !== "add") throw new Error(`no add in ${JSON.stringify(request)}`)
  return found
}

test("a due time is claimed with its row and cursor in one write, then sent, then running, then done with the report", async () => {
  const w = world(local(12, 8, 0), [instruction()])
  await w.tick()
  expect(w.writes).toHaveLength(1)
  expect(addOf(w.writes[0])).toMatchObject({ parent: "bins", id: "row1", title: "Running since 08:00", props: { "standing-run": "running" } })
  expect(Date.parse(updateOf(w.writes[0], "bins").props!["standing-ran"]!)).toBe(local(12, 8))
  expect(w.sent).toHaveLength(1)
  expect(w.runner.runOf("bins")).toBe("sent")
  w.at(local(12, 8, 1))
  expect(await w.deliver()).toBe([
    "Standing run of “Put the bins out”: due Wed 2026-08-12 08:00, now 08:01.",
    "Standing run: t1",
    "From olai's standing instructions. Nobody is watching this turn.",
    "Read row `bins` with outlines_read and do what its title and note say.",
    "You can read this directory and change nothing. Ask nothing: nobody is here to answer.",
    "Finish by calling standing_report once: run, did (one sentence), why (one sentence), report (what the person should read).",
  ].join("\n"))
  expect(w.runner.runOf("bins")).toBe("running")
  expect(w.turn.report("t1", ROW, { did: "Checked the bin calendar", why: "Tomorrow is recycling day." })).toBeNull()
  w.at(local(12, 8, 4))
  await w.turnEnds()
  expect(w.runner.runOf("bins")).toBeNull()
  expect(w.writes[1]).toEqual({
    op: "update", id: "row1", title: "Checked the bin calendar",
    desc: "Why: Tomorrow is recycling day.\n\nDue Wed 08:00, ran 08:00 to 08:04.\n\nChanged nothing: this chat only reads.",
    props: { "standing-run": "done" },
  })
})

test("no two runs at once: a second due instruction says whose run it waits for, then runs when that ends", async () => {
  const w = world(local(12, 8, 0), [instruction(), plants()])
  await w.tick()
  await w.tick()
  expect(w.sent).toHaveLength(1)
  expect(w.runner.runOf("plants")).toBeNull()
  expect(w.runner.waitingFor("plants")).toBe("Put the bins out")
  expect(w.runner.waitingFor("bins")).toBeNull()
  await w.deliver()
  w.turn.report("t1", ROW, { did: "Done", why: "Because." })
  await w.turnEnds()
  expect(w.runner.waitingFor("plants")).toBeNull()
  await w.tick()
  expect(w.runner.runOf("plants")).toBe("sent")
})

test("a Run now held behind another run says so, and is dropped when its instruction is switched off", async () => {
  const w = world(local(12, 9, 0), [instruction({ ran: local(12, 8) }), plants({ ran: local(12, 8) })])
  expect(w.runner.runNow("bins")).toBeNull()
  await w.tick()
  expect(w.runner.runNow("plants")).toBeNull()
  expect(w.runner.waitingFor("plants")).toBe("Put the bins out")
  // PAUSED while it waits: the ask goes, and a press after it is not refused
  // as already running.
  w.runner.revised([instruction({ ran: local(12, 8) }), plants({ ran: local(12, 8), on: undefined })])
  await w.tick()
  expect(w.runner.waitingFor("plants")).toBeNull()
  w.runner.revised([instruction({ ran: local(12, 8) }), plants({ ran: local(12, 8) })])
  await w.deliver()
  w.turn.report("t1", ROW, { did: "Done", why: "Because." })
  await w.turnEnds()
  await w.tick()
  expect(w.runner.runOf("plants")).toBeNull()
  expect(w.runner.runNow("plants")).toBeNull()
})

test("a turn that ends with no report is a failed row: a todo dated now", async () => {
  const w = world(local(12, 8, 0), [instruction()])
  await w.tick()
  await w.deliver()
  w.at(local(12, 8, 3))
  await w.turnEnds()
  const failed = updateOf(w.writes[1], "row1")
  expect(failed).toMatchObject({ title: "Failed: ended without a report", mark: "todo", props: { "standing-run": "failed" } })
  expect(Date.parse(failed.date!)).toBe(local(12, 8, 3))
})

test("a turn that ends before the message landed is somebody else's, and ends nothing", async () => {
  const w = world(local(12, 8, 0), [instruction()])
  await w.tick()
  await w.turnEnds()
  expect(w.runner.runOf("bins")).toBe("sent")
  expect(w.writes).toHaveLength(1)
})

test("the next time arriving while the message waits fails the run and replaces its waiting message with the new one's", async () => {
  const w = world(local(12, 8, 0), [instruction()])
  await w.tick()
  w.at(local(13, 8, 0))
  await w.tick()
  expect(updateOf(w.writes[1], "row1")).toMatchObject({ title: "Failed: did not start before its next time", mark: "todo" })
  expect(w.sent[0]!.say()).toBeNull()
  expect(w.sent.map((one) => one.coalesce)).toEqual(["run:bins", "run:bins"])
  expect(addOf(w.writes[2]).id).toBe("row2")
  expect(await w.deliver(1)).toContain("Standing run: t2")
})

test("the next time arriving while the agent works is a skipped row, and the cursor moves past it once", async () => {
  const w = world(local(12, 8, 0), [instruction()])
  await w.tick()
  await w.deliver()
  w.at(local(13, 8, 0))
  await w.tick()
  expect(addOf(w.writes[1])).toMatchObject({ parent: "bins", title: "Skipped 08:00: the run from 08:00 was still going", props: { "standing-run": "skipped" } })
  expect(Date.parse(updateOf(w.writes[1], "bins").props!["standing-ran"]!)).toBe(local(13, 8))
  expect(w.runner.runOf("bins")).toBe("running")
  await w.tick()
  expect(w.writes).toHaveLength(2)
})

test("chat stopping or being replaced while a run is sent or running fails it", async () => {
  for (const delivered of [false, true]) {
    const w = world(local(12, 8, 0), [instruction()])
    await w.tick()
    if (delivered) await w.deliver()
    w.chat(false)
    await w.run(w.turn.conversationsChanged(false))
    expect(updateOf(w.writes[1], "row1").title).toBe("Failed: chat stopped while it ran")
    expect(w.runner.runOf("bins")).toBeNull()
  }
  const replaced = world(local(12, 8, 0), [instruction()])
  await replaced.tick()
  await replaced.run(replaced.turn.conversationsChanged(true))
  expect(updateOf(replaced.writes[1], "row1").title).toBe("Failed: chat stopped while it ran")
})

test("with chat off nothing starts and no cursor moves; once it is back the missed time runs once, saying how late", async () => {
  const w = world(local(12, 7, 0), [instruction()])
  w.chat(false)
  w.at(local(12, 9, 30))
  await w.tick()
  expect(w.writes).toEqual([])
  w.chat(true)
  await w.run(w.turn.conversationsChanged(true))
  await w.tick()
  expect(await w.deliver()).toContain("due Wed 2026-08-12 08:00, now 09:30. Late by 1 h 30 min.")
})

test("a report is accepted only for the running run's token, from the instruction's own chat; a second replaces the first", async () => {
  const w = world(local(12, 8, 0), [instruction()])
  await w.tick()
  expect(w.turn.report("t1", ROW, { did: "Early", why: "Too soon." })).toBe("That run is over; nothing was recorded.")
  await w.deliver()
  expect(w.turn.report("t0", ROW, { did: "Stale", why: "Old token." })).toBe("That run is over; nothing was recorded.")
  // THE TOKEN READ ELSEWHERE: another row's chat, a note's, and no chat at all.
  expect(w.turn.report("t1", { kind: "node", id: "plants" }, { did: "Forged", why: "Read it." })).toBe("That run is over; nothing was recorded.")
  expect(w.turn.report("t1", { kind: "note", path: "pantry.md" }, { did: "Forged", why: "Read it." })).toBe("That run is over; nothing was recorded.")
  expect(w.turn.report("t1", null, { did: "Forged", why: "Read it." })).toBe("That run is over; nothing was recorded.")
  expect(w.turn.report("t1", ROW, { did: "First", why: "One." })).toBeNull()
  expect(w.turn.report("t1", ROW, { did: "Second", why: "Two.", report: "Recycling goes out tonight." })).toBeNull()
  await w.turnEnds()
  expect(w.writes[1]).toMatchObject({ title: "Second", desc: expect.stringContaining("Recycling goes out tonight.\n\nWhy: Two.") })
  expect(w.turn.report("t1", ROW, { did: "Late", why: "Over." })).toBe("That run is over; nothing was recorded.")
})

test("the third failed run in a row switches the instruction off and says so on its row", async () => {
  const failed: ReadonlyArray<RunRow> = [{ id: "old2", state: "failed" }, { id: "old1", state: "failed" }]
  const w = world(local(12, 8, 0), [instruction({ runs: failed, first: "old2" })])
  await w.tick()
  expect(addOf(w.writes[0]).before).toBe("old2")
  await w.deliver()
  await w.turnEnds()
  expect(updateOf(w.writes[1], "row1")).toMatchObject({ title: "Failed: ended without a report", desc: "Paused after 3 failed runs. Turn it on again when it is fixed." })
  expect(updateOf(w.writes[1], "bins").props).toEqual({ "standing-on": null })
})

test("two failures with a done run between them do not pause it", async () => {
  const w = world(local(12, 8, 0), [instruction({ runs: [{ id: "a", state: "failed" }, { id: "b", state: "done" }, { id: "c", state: "failed" }], first: "a" })])
  await w.tick()
  await w.deliver()
  await w.turnEnds()
  expect(w.writes[1]).toMatchObject({ op: "update", id: "row1" })
})

test("on the first reading, a row still running for an instruction on here or switched off meanwhile is failed, and nothing reruns", async () => {
  const w = world(local(12, 9, 0), [
    instruction({ ran: local(12, 8), runs: [{ id: "left", state: "running" }], first: "left" }),
    plants({ on: undefined, runs: [{ id: "paused", state: "running" }] }),
    instruction({ id: "elsewhere", on: "study-desktop", runs: [{ id: "theirs", state: "running" }] }),
  ])
  await w.tick()
  expect(w.writes).toHaveLength(2)
  expect(updateOf(w.writes[0], "left")).toMatchObject({ title: "Failed: it was still running when standing instructions started again", mark: "todo", props: { "standing-run": "failed" } })
  expect(updateOf(w.writes[1], "paused").title).toBe("Failed: it was still running when standing instructions started again")
  expect(w.sent).toEqual([])
  await w.tick()
  expect(w.writes).toHaveLength(2)
})

test("a run asked for by hand leaves the cursor, and is refused while off, while it runs, or with chat off", async () => {
  const w = world(local(12, 9, 0), [instruction({ ran: local(12, 8) }), instruction({ id: "off", on: undefined })])
  expect(w.runner.runNow("off")).toBe("Turn it on first.")
  expect(w.runner.runNow("bins")).toBeNull()
  expect(w.wakes()).toBe(1)
  expect(w.runner.runNow("bins")).toBe("This instruction is already running.")
  await w.tick()
  expect(w.writes).toHaveLength(1)
  expect(w.writes[0]!.op).toBe("add")
  expect(await w.deliver()).toContain("Standing run of “Put the bins out”: asked for by hand at Wed 2026-08-12 09:00, now 09:00.")
  expect(w.runner.runNow("bins")).toBe("This instruction is already running.")
  w.chat(false)
  expect(w.runner.runNow("bins")).toBe("Chat is off, so nothing can run; switch it on in Plugins.")
})

test("a late run's row says how late it was and how many times it missed", async () => {
  const w = world(local(12, 10, 0), [instruction({ ran: local(9, 8) })])
  await w.tick()
  await w.deliver()
  w.turn.report("t1", ROW, { did: "Done", why: "Because." })
  w.at(local(12, 10, 5))
  await w.turnEnds()
  expect(updateOf(w.writes[1], "row1").desc).toContain("Due Wed 08:00, ran 10:00 to 10:05. Late by 2 h 0 min. 2 earlier times were missed.")
})

test("an instruction whose chat has no conversation here, or is not standing's own, is a failed row written at the claim, and nothing is said", async () => {
  const none = world(local(12, 8, 0), [instruction()], { recipients: false })
  await none.tick()
  expect(none.writes).toHaveLength(1)
  expect(addOf(none.writes[0])).toMatchObject({ title: "Failed: its chat has no conversation on this computer", mark: "todo", props: { "standing-run": "failed" } })
  expect(Date.parse(updateOf(none.writes[0], "bins").props!["standing-ran"]!)).toBe(local(12, 8))
  for (const keeps of [undefined, "now reads lists"]) {
    const ordinary = world(local(12, 8, 0), [instruction({ keeps })])
    await ordinary.tick()
    expect(addOf(ordinary.writes[0]).title).toBe("Failed: its chat is no longer the read-only one olai opened; turn it on again")
    expect(ordinary.sent).toEqual([])
  }
})

test("a message that waited is dropped once its row's chat stops being standing's own, and the run is released in those words", async () => {
  const w = world(local(12, 8, 0), [instruction()])
  await w.tick()
  w.runner.revised([instruction({ keeps: undefined })])
  expect(w.sent[0]!.say()).toBeNull()
  await w.tick()
  expect(updateOf(w.writes[1], "row1").title).toBe("Failed: its chat is no longer the read-only one olai opened; turn it on again")
  expect(w.runner.runOf("bins")).toBeNull()
})

test("a run not yet started is released when its instruction is paused, moved, trashed or loses its rule; a running one ends with its turn", async () => {
  for (const changed of [[instruction({ on: undefined })], [instruction({ on: "study-desktop" })], [], [instruction({ rule: undefined, said: "every fortnight" })]]) {
    const w = world(local(12, 8, 0), [instruction(), plants({ ran: local(12, 8) })])
    await w.tick()
    w.runner.revised([...changed, plants({ ran: local(12, 8) })])
    expect(w.sent[0]!.say()).toBeNull()
    await w.tick()
    expect(updateOf(w.writes[1], "row1")).toMatchObject({ title: "Failed: switched off before it started", mark: "todo" })
    expect(w.runner.runOf("bins")).toBeNull()
  }
  const running = world(local(12, 8, 0), [instruction()])
  await running.tick()
  await running.deliver()
  running.runner.revised([instruction({ on: undefined })])
  await running.tick()
  expect(running.runner.runOf("bins")).toBe("running")
  running.turn.report("t1", ROW, { did: "Done", why: "Because." })
  await running.turnEnds()
  expect(running.writes[1]).toMatchObject({ id: "row1", props: { "standing-run": "done" } })
})

test("a claim the directory refuses is said on the chip, not claimed again until the directory changes, and cleared when a write lands", async () => {
  const w = world(local(12, 8, 0), [instruction()], { refuse: () => "house.olai is not a valid outline" })
  await w.tick()
  expect(w.runner.unrecorded("bins")).toBe("house.olai is not a valid outline")
  expect(w.runner.runOf("bins")).toBeNull()
  await w.tick()
  expect(w.refused).toHaveLength(1)
  w.refusing(() => null)
  await w.tick()
  expect(w.refused).toHaveLength(1)
  expect(w.writes).toEqual([])
  w.runner.revised([instruction()])
  await w.tick()
  expect(w.writes).toHaveLength(1)
  expect(w.runner.unrecorded("bins")).toBeNull()
})

test("an ending the directory refuses is said on the chip", async () => {
  const w = world(local(12, 8, 0), [instruction()])
  await w.tick()
  await w.deliver()
  w.refusing(() => "row1 is not a node in the loaded set")
  await w.turnEnds()
  expect(w.runner.unrecorded("bins")).toBe("row1 is not a node in the loaded set")
})

test("the activation ending releases the run in hand with a row, and its waiting message says nothing", async () => {
  const w = world(local(12, 8, 0), [instruction()])
  await w.tick()
  await w.run(w.runner.stop)
  expect(updateOf(w.writes[1], "row1")).toMatchObject({ title: "Failed: standing instructions stopped while it ran", mark: "todo" })
  expect(w.sent[0]!.say()).toBeNull()
  const idle = world(local(12, 9, 0), [instruction({ ran: local(12, 8) })])
  await idle.run(idle.runner.stop)
  expect(idle.writes).toEqual([])
})

test("the timer sleeps until the next due instant, never more than a minute", () => {
  const w = world(local(12, 7, 59), [instruction()])
  w.at(local(12, 7, 59) + 30_000)
  expect(w.runner.nextWake()).toBe(30_000)
  w.at(local(12, 6, 0))
  expect(w.runner.nextWake()).toBe(STEP)
})
