/**
 * THE DUE RULE — whether an instruction has a time to run now, as a pure
 * function of the instruction, this computer, and the clock.
 *
 * With the cursor (`standing-ran`, the due instant last handled), the next
 * time is the rule's first occurrence after it. If that is not after now, the
 * LATEST occurrence at or before now runs once. A cursor that is absent or
 * unreadable is "from now" — the caller says from when (`since`) — so nothing
 * is due until the next time.
 *
 * How late a run is, and how many times it missed, are counted once, when the
 * run is claimed ({@link timingOf}), not on every step and paint.
 *
 * Only an instruction on this computer, with a rule olai knows, is ever due;
 * whether chat is on is the caller's to ask, and while it is off the cursor
 * does not move, so this same rule catches up afterwards.
 */
import type { Instruction } from "./instructions.ts"
import { countBetween, latestAtOrBefore, nextAfter, type When, type Zone } from "./when.ts"

/** More than this past its time, a run is late. */
export const LATE_AFTER = 60_000
/** The most missed times a run counts; beyond it, it says "or more". */
export const MISSED_CAP = 1000

export type Schedule =
  | { readonly state: "invalid" }
  | { readonly state: "off" }
  | { readonly state: "elsewhere"; readonly on: string }
  | { readonly state: "waiting"; readonly next: number }
  | {
    readonly state: "due"
    /** The occurrence that runs. */
    readonly at: number
    /** The first occurrence after now. */
    readonly next: number
  }

/** The cursor a schedule counts from: the file's, or "from now". */
export const cursorOf = (instruction: Pick<Instruction, "ran">, since: number): number => instruction.ran ?? since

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
  const next = nextAfter(rule, cursorOf(instruction, since), zone)
  if (next > now) return { state: "waiting", next }
  return { state: "due", at: latestAtOrBefore(rule, now, zone), next: nextAfter(rule, now, zone) }
}

/** How late a claimed run is, and the times between its cursor and it. */
export interface Timing {
  /** The occurrence it runs for, or `null` for a run a person asked for. */
  readonly due: number | null
  /** How far past `due` it started (ms); 0 for a run a person asked for. */
  readonly lateBy: number
  readonly missed: number
  /** `missed` stopped at {@link MISSED_CAP}. */
  readonly capped: boolean
}

export const timingOf = (rule: When, cursor: number, due: number, started: number, zone?: Zone): Timing => {
  const missed = countBetween(rule, cursor, due, zone, MISSED_CAP)
  return { due, lateBy: started - due, missed, capped: missed >= MISSED_CAP }
}

export const BY_HAND: Timing = { due: null, lateBy: 0, missed: 0, capped: false }
