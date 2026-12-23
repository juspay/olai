/**
 * WHAT A RUN LEAVES IN THE FILE — pure functions from a run and how it ended
 * to the write requests that say so.
 *
 * Every row a run leaves is the instruction's first child, so the newest is
 * on top. A failure is a `todo` dated when it failed, and the third failure in
 * a row also removes `standing-on` and ends that row's note saying why, in the
 * same write.
 */
import { stampOf, type WriteRequest } from "@olai/format"

import type { Instruction } from "./instructions.ts"
import { ON_KEY, RAN_KEY, RUN_KEY } from "./kinds.ts"
import { noteOf, PAUSED, type Report, TITLE } from "./message.ts"
import type { Timing } from "./schedule.ts"
import type { Zone } from "./when.ts"

/** A claimed run, as its rows need it. */
export interface Claimed extends Timing {
  /** The instruction. */
  readonly id: string
  /** The run's own row. */
  readonly row: string
  readonly started: number
}

const stamp = (at: number): string => stampOf(new Date(at))

/** One op of an `apply`: what every row here is built as, so a write can be
 *  one op or several in one write. */
type Op = Extract<WriteRequest, { op: "apply" }>["ops"][number]

/** A new row in front of the instruction's others. */
const rowUnder = (one: Pick<Instruction, "id" | "first">, row: string, fields: Omit<Extract<Op, { op: "add" }>, "op" | "parent" | "id" | "before" | "file" | "after">): Op => ({
  op: "add", parent: one.id, id: row, ...(one.first === undefined ? {} : { before: one.first }), ...fields,
})

/** ...and the instruction's cursor moved to the time a run handled. */
const withCursor = (row: Op, one: Pick<Instruction, "id">, due: number | null): ReadonlyArray<Op> =>
  due === null ? [row] : [row, { op: "update", id: one.id, props: { [RAN_KEY]: stamp(due) } }]

/** One op as its own write, several as one `apply`. */
const write = (ops: ReadonlyArray<Op>): WriteRequest => ops.length === 1 ? ops[0]! : { op: "apply", ops }

/** Whether this failure is the third in a row: the two newest runs before it failed. */
const thirdFailure = (one: Pick<Instruction, "runs">, row: string): boolean => {
  const earlier = one.runs.filter((run) => run.id !== row).slice(0, 2)
  return earlier.length === 2 && earlier.every((run) => run.state === "failed")
}

/** The third failure in a row switches the instruction off. */
const switchedOff = (one: Pick<Instruction, "id">): Op => ({ op: "update", id: one.id, props: { [ON_KEY]: null } })

/** THE CLAIM: the run's row, `running`, and the cursor at its due time. */
export const claimed = (one: Pick<Instruction, "id" | "first">, run: Claimed, zone?: Zone): WriteRequest =>
  write(withCursor(rowUnder(one, run.row, { title: TITLE.running(run.started, zone), date: stamp(run.started), props: { [RUN_KEY]: "running" } }), one, run.due))

/** A CLAIM THAT FAILS BEFORE ANYTHING IS SAID: its row is written failed. */
export const claimedFailed = (one: Pick<Instruction, "id" | "first" | "runs">, run: Claimed, why: string, now: number): WriteRequest => {
  const pause = thirdFailure(one, run.row)
  const row = rowUnder(one, run.row, {
    title: TITLE.failed(why), date: stamp(now), mark: "todo", props: { [RUN_KEY]: "failed" }, ...(pause ? { desc: PAUSED } : {}),
  })
  return write([...withCursor(row, one, run.due), ...(pause ? [switchedOff(one)] : [])])
}

/** A RUN THAT FAILED after its row was written. */
export const failed = (one: Pick<Instruction, "id" | "runs"> | undefined, row: string, why: string, now: number): WriteRequest => {
  const pause = one !== undefined && thirdFailure(one, row)
  const update: Op = {
    op: "update", id: row, title: TITLE.failed(why), date: stamp(now), mark: "todo",
    props: { [RUN_KEY]: "failed" }, ...(pause ? { desc: PAUSED } : {}),
  }
  return write(pause ? [update, switchedOff(one)] : [update])
}

/** A RUN THAT REPORTED: its title is what the agent did, its note the report. */
export const done = (run: Claimed, report: Report, ended: number, zone?: Zone): WriteRequest => ({
  op: "update", id: run.row, title: report.did, desc: noteOf(report, run, ended, zone), props: { [RUN_KEY]: "done" },
})

/** A TIME THAT ARRIVED WHILE THE AGENT WORKED: a skipped row, and the cursor past it. */
export const skipped = (one: Pick<Instruction, "id" | "first">, row: string, due: number, since: number, now: number, zone?: Zone): WriteRequest =>
  write(withCursor(rowUnder(one, row, { title: TITLE.skipped(due, since, zone), date: stamp(now), props: { [RUN_KEY]: "skipped" } }), one, due))
