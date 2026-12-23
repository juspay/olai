import type { WriteRequest } from "@olai/format"
import { expect, test } from "bun:test"
import { Effect } from "effect"

import type { Instruction, RunRow } from "./instructions.ts"
import { type Door, makeRunner, STEP } from "./runner.ts"
import { parseWhen } from "./when.ts"

/** A local instant in August 2026, which no zone shifts its clock in. */
const local = (day: number, hour = 0, minute = 0): number => new Date(2026, 7, day, hour, minute).getTime()
const HERE = "kitchen-laptop"

const instruction = (over: Partial<Instruction> = {}): Instruction => ({
  id: "bins", title: "Put the bins out", file: "house.olai", said: "every day at 08:00", rule: parseWhen("every day at 08:00"),
  on: HERE, ran: local(11, 8), chat: { engine: "claude", session: "s1" }, keeps: "standing", first: undefined, runs: [],
  ...over,
})

/** One runner's world: a clock moved by hand, a delivery door that records
 *  each message's thunk, a writer that records each write, and chat on. */
const world = (start: number, instructions: ReadonlyArray<Instruction>, options: { readonly recipients?: boolean } = {}) => {
  let now = start
  let chatOn = true
  let tokens = 0
  let rows = 0
  const writes: Array<WriteRequest> = []
  const sent: Array<{ readonly say: () => string | null; readonly coalesce: string | undefined }> = []
  let wakes = 0
  const door: Door = {
    scopes: () => options.recipients === false ? [] : [{ agent: "claude", session: "s1", pick: null, current: () => true }],
    deliver: (_to, say, how) => Effect.sync(() => { sent.push({ say, coalesce: how?.coalesce }) }),
  }
  const runner = makeRunner({
    machine: HERE,
    keeps: "standing",
    now: () => now,
    chatOn: () => chatOn,
    door: () => chatOn ? door : undefined,
    write: (request) => Effect.sync(() => {
      writes.push(request)
      return true
    }),
    changed: () => {},
    wake: () => { wakes++ },
    token: () => `t${++tokens}`,
    rowId: () => `row${++rows}`,
  })
  runner.revised(instructions)
  const run = <A,>(effect: Effect.Effect<A>): Promise<A> => Effect.runPromise(effect)
  return {
    runner, writes, sent, run,
    wakes: () => wakes,
    at: (ms: number) => { now = ms },
    chat: (on: boolean) => { chatOn = on },
    tick: () => run(runner.tick),
    /** The newest message as it enters the chat, and the event chat tells. */
    deliver: async (which = sent.length - 1) => {
      const body = sent[which]!.say()
      if (body !== null) await run(runner.seen({ kind: "delivered", id: `m${which}`, from: "standing", agent: "claude", session: "s1", body }))
      return body
    },
    turnEnds: () => run(runner.seen({ kind: "turn", agent: "claude", session: "s1", status: "done" })),
  }
}

/** The one update a write made to `id`, or every op of an apply. */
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
  const add = addOf(w.writes[0])
  expect(add).toMatchObject({ parent: "bins", id: "row1", title: "Running since 08:00", props: { "standing-run": "running" } })
  expect(Date.parse(updateOf(w.writes[0], "bins").props!["standing-ran"]!)).toBe(local(12, 8))
  expect(w.sent).toHaveLength(1)
  expect(w.sent[0]!.coalesce).toBe("run:row1")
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
  expect(w.runner.report("t1", { did: "Checked the bin calendar", why: "Tomorrow is recycling day." })).toBeNull()
  w.at(local(12, 8, 4))
  await w.turnEnds()
  expect(w.runner.runOf("bins")).toBeNull()
  expect(w.writes).toHaveLength(2)
  expect(w.writes[1]).toEqual({
    op: "update", id: "row1", title: "Checked the bin calendar",
    desc: "Why: Tomorrow is recycling day.\n\nDue Wed 08:00, ran 08:00 to 08:04.\n\nChanged nothing: this chat only reads.",
    props: { "standing-run": "done" },
  })
})

test("no two runs at once: a second due instruction waits for the first to end, then runs", async () => {
  const w = world(local(12, 8, 0), [instruction(), instruction({ id: "plants", title: "Water the plants" })])
  await w.tick()
  await w.tick()
  expect(w.sent).toHaveLength(1)
  expect(w.runner.runOf("plants")).toBeNull()
  await w.deliver()
  w.runner.report("t1", { did: "Done", why: "Because." })
  await w.turnEnds()
  await w.tick()
  expect(w.sent).toHaveLength(2)
  expect(w.runner.runOf("plants")).toBe("sent")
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

test("the next time arriving while the message waits fails the run, drops its message, and sends the new one", async () => {
  const w = world(local(12, 8, 0), [instruction()])
  await w.tick()
  w.at(local(13, 8, 0))
  await w.tick()
  expect(updateOf(w.writes[1], "row1")).toMatchObject({ title: "Failed: did not start before its next time", mark: "todo" })
  expect(w.sent[0]!.say()).toBeNull()
  expect(w.sent).toHaveLength(2)
  expect(addOf(w.writes[2]).id).toBe("row2")
  expect(Date.parse(updateOf(w.writes[2], "bins").props!["standing-ran"]!)).toBe(local(13, 8))
  expect(await w.deliver(1)).toContain("Standing run: t2")
})

test("the next time arriving while the agent works is a skipped row, and the cursor moves past it", async () => {
  const w = world(local(12, 8, 0), [instruction()])
  await w.tick()
  await w.deliver()
  w.at(local(13, 8, 0))
  await w.tick()
  expect(addOf(w.writes[1])).toMatchObject({ parent: "bins", title: "Skipped 08:00: the run from 08:00 was still going", props: { "standing-run": "skipped" } })
  expect(Date.parse(updateOf(w.writes[1], "bins").props!["standing-ran"]!)).toBe(local(13, 8))
  expect(w.runner.runOf("bins")).toBe("running")
  // The same time is not skipped twice, however often the timer steps.
  await w.tick()
  expect(w.writes).toHaveLength(2)
})

test("chat going while a run is sent or running fails it", async () => {
  for (const delivered of [false, true]) {
    const w = world(local(12, 8, 0), [instruction()])
    await w.tick()
    if (delivered) await w.deliver()
    w.chat(false)
    await w.run(w.runner.conversationsChanged(false))
    expect(updateOf(w.writes[1], "row1").title).toBe("Failed: chat was switched off while it ran")
    expect(w.runner.runOf("bins")).toBeNull()
  }
})

test("with chat off nothing starts and no cursor moves; once it is back the missed time runs once, late", async () => {
  const w = world(local(12, 7, 0), [instruction()])
  w.chat(false)
  w.at(local(12, 9, 30))
  await w.tick()
  expect(w.writes).toEqual([])
  w.chat(true)
  await w.run(w.runner.conversationsChanged(true))
  await w.tick()
  expect(w.sent).toHaveLength(1)
  expect(await w.deliver()).toContain("due Wed 2026-08-12 08:00, now 09:30. Late: olai was not running at the due time.")
})

test("a report with a token that is not the running run's is refused, and a second report replaces the first", async () => {
  const w = world(local(12, 8, 0), [instruction()])
  await w.tick()
  // Sent but not yet landed: not running.
  expect(w.runner.report("t1", { did: "Early", why: "Too soon." })).toBe("That run is over; nothing was recorded.")
  await w.deliver()
  expect(w.runner.report("t0", { did: "Stale", why: "Old token." })).toBe("That run is over; nothing was recorded.")
  expect(w.runner.report("t1", { did: "First", why: "One." })).toBeNull()
  expect(w.runner.report("t1", { did: "Second", why: "Two.", report: "Recycling goes out tonight." })).toBeNull()
  await w.turnEnds()
  expect(w.writes[1]).toMatchObject({ title: "Second", desc: expect.stringContaining("Recycling goes out tonight.\n\nWhy: Two.") })
  expect(w.runner.report("t1", { did: "Late", why: "Over." })).toBe("That run is over; nothing was recorded.")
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

test("on the first reading, a row still running for an instruction on here failed when olai stopped, and nothing reruns", async () => {
  const w = world(local(12, 9, 0), [
    instruction({ ran: local(12, 8), runs: [{ id: "left", state: "running" }], first: "left" }),
    instruction({ id: "elsewhere", on: "study-desktop", runs: [{ id: "theirs", state: "running" }] }),
  ])
  await w.tick()
  expect(w.writes).toHaveLength(1)
  expect(updateOf(w.writes[0], "left")).toMatchObject({ title: "Failed: olai stopped while it ran", mark: "todo", props: { "standing-run": "failed" } })
  expect(w.sent).toEqual([])
  await w.tick()
  expect(w.writes).toHaveLength(1)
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

test("a late run says how late and how many times it missed, and its row says so too", async () => {
  const w = world(local(12, 10, 0), [instruction({ ran: local(9, 8) })])
  await w.tick()
  expect(await w.deliver()).toContain("due Wed 2026-08-12 08:00, now 10:00. Late: olai was not running at the due time. 2 earlier times were missed.")
  w.runner.report("t1", { did: "Done", why: "Because." })
  w.at(local(12, 10, 5))
  await w.turnEnds()
  expect(updateOf(w.writes[1], "row1").desc).toContain("Due Wed 08:00, ran 10:00 to 10:05. Late: olai was not running at the due time. 2 earlier times were missed.")
})

test("an instruction whose chat has no conversation here fails at once", async () => {
  const w = world(local(12, 8, 0), [instruction()], { recipients: false })
  await w.tick()
  expect(updateOf(w.writes[1], "row1").title).toBe("Failed: its chat has no conversation on this computer")
  expect(w.sent).toEqual([])
})

test("the timer sleeps until the next due instant, never more than a minute", () => {
  const w = world(local(12, 7, 59), [instruction()])
  w.at(local(12, 7, 59) + 30_000)
  expect(w.runner.nextWake()).toBe(30_000)
  w.at(local(12, 6, 0))
  expect(w.runner.nextWake()).toBe(STEP)
})
