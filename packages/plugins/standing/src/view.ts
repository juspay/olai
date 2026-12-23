/**
 * WHAT EVERY TAB IS HANDED — each instruction's state and its chip's words,
 * composed from the reading, this computer, the clock and the run in hand.
 *
 * Pure. The order of the chip's states is the order a person needs them: a
 * rule olai does not know says so first; a write the directory refused says
 * so until one lands; a run in hand says it is starting or running; one held
 * behind another's run names it; another computer's instruction names that
 * computer; chat being off says so; and only then off, or on with its next
 * time. ` · last run failed` follows while the newest run row is `failed`.
 */
import type { Instruction } from "./instructions.ts"
import { CHIP } from "./message.ts"
import { scheduleOf } from "./schedule.ts"
import type { Zone } from "./when.ts"
import type { Entry, State, Switched } from "./wire.ts"

export interface ViewOf {
  readonly machine: string
  readonly now: number
  /** "From now", for a cursor that is absent or unreadable. */
  readonly since: (id: string) => number
  readonly chatOn: boolean
  /** The run in hand for this instruction, if any. */
  readonly run: (id: string) => "sent" | "running" | null
  /** The title of the instruction whose run this one waits behind. */
  readonly waitingFor: (id: string) => string | null
  /** The directory's refusal of this instruction's last write. */
  readonly unrecorded: (id: string) => string | null
  readonly zone?: Zone
}

export const entryOf = (instruction: Instruction, at: ViewOf): Entry => {
  const switched: Switched = instruction.on === undefined ? "off" : instruction.on === at.machine ? "here" : "elsewhere"
  const run = at.run(instruction.id)
  const behind = at.waitingFor(instruction.id)
  const refused = at.unrecorded(instruction.id)
  const schedule = scheduleOf(instruction, at.machine, at.now, at.since(instruction.id), at.zone)
  const [state, said]: readonly [State, string] =
    schedule.state === "invalid" ? ["invalid", CHIP.invalid]
    : refused !== null ? ["unrecorded", CHIP.unrecorded(refused)]
    : run === "sent" ? ["starting", CHIP.starting]
    : run === "running" ? ["running", CHIP.running]
    : behind !== null ? ["waiting", CHIP.waiting(behind)]
    : schedule.state === "elsewhere" ? ["elsewhere", CHIP.elsewhere(schedule.on)]
    : !at.chatOn ? ["chat-off", CHIP.chatOff]
    : schedule.state === "off" ? ["off", CHIP.off]
    : ["on", CHIP.next(schedule.next, at.zone)]
  const failed = instruction.runs[0]?.state === "failed"
  return { id: instruction.id, state, switched, said: failed ? `${said}${CHIP.failed}` : said }
}
