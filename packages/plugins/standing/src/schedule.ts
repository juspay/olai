/**
 * THE DUE RULE — whether an instruction has a time to run now, as a pure
 * function of the instruction, this computer, and the clock.
 *
 * With the cursor (`standing-ran`, the due instant last handled), the next
 * time is the rule's first occurrence after it. If that is not after now, the
 * LATEST occurrence at or before now runs once: it is late when more than a
 * minute past due, and the occurrences between the cursor and it were missed.
 * A cursor that is absent or unreadable is "from now" — the caller says from
 * when (`since`) — so nothing is due until the next time.
 *
 * Only an instruction on this computer, with a rule olai knows, is ever due;
 * whether chat is on is the caller's to ask, and while it is off the cursor
 * does not move, so this same rule catches up afterwards.
 */
import type { Instruction } from "./instructions.ts"
import { countBetween, latestAtOrBefore, nextAfter, type Zone } from "./when.ts"

/** More than this past its time, a run is late. */
export const LATE_AFTER = 60_000

export type Schedule =
  | { readonly state: "invalid" }
  | { readonly state: "off" }
  | { readonly state: "elsewhere"; readonly on: string }
  | { readonly state: "waiting"; readonly next: number }
  | {
    readonly state: "due"
    /** The occurrence that runs. */
    readonly at: number
    readonly late: boolean
    /** Occurrences after the cursor and before `at`. */
    readonly missed: number
    /** The first occurrence after now. */
    readonly next: number
  }

export const scheduleOf = (
  instruction: Pick<Instruction, "rule" | "on" | "ran">,
  machine: string,
  now: number,
  since: number,
  zone?: Zone,
): Schedule => {
  const rule = instruction.rule
  if (rule === undefined) return { state: "invalid" }
  if (instruction.on === undefined) return { state: "off" }
  if (instruction.on !== machine) return { state: "elsewhere", on: instruction.on }
  const cursor = instruction.ran ?? since
  const next = nextAfter(rule, cursor, zone)
  if (next > now) return { state: "waiting", next }
  const at = latestAtOrBefore(rule, now, zone)
  return {
    state: "due",
    at,
    late: now - at > LATE_AFTER,
    missed: countBetween(rule, cursor, at, zone),
    next: nextAfter(rule, now, zone),
  }
}
