/**
 * EVERY WORD THE STANDING PLUGIN SAYS — to the person (a chip, a refusal) and
 * to the agent (the first message, the teaching, the charter).
 */
import { RAN_KEY, WHEN_KEY } from "./kinds.ts"
import { LATE_AFTER, type Timing } from "./schedule.ts"
import { clockText, LOCAL, printWhen, type When, WHEN_GRAMMAR, type Zone } from "./when.ts"

const WEEKDAY = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const

/** `HH:MM` of an instant on this computer's wall clock. */
export const clockAt = (at: number, zone: Zone = LOCAL): string => clockText(zone.wall(at))

/** `Wkd HH:MM` of an instant on this computer's wall clock. */
export const weekdayAt = (at: number, zone: Zone = LOCAL): string => {
  const wall = zone.wall(at)
  const weekday = (new Date(Date.UTC(wall.year, wall.month - 1, wall.day)).getUTCDay() + 6) % 7
  return `${WEEKDAY[weekday]} ${clockText(wall)}`
}

/** `Wkd YYYY-MM-DD HH:MM` of an instant on this computer's wall clock. */
export const dayAt = (at: number, zone: Zone = LOCAL): string => {
  const wall = zone.wall(at)
  const date = `${wall.year}-${String(wall.month).padStart(2, "0")}-${String(wall.day).padStart(2, "0")}`
  const [weekday, clock] = weekdayAt(at, zone).split(" ")
  return `${weekday} ${date} ${clock}`
}

// ── the chip ──────────────────────────────────────────────────────────

export const CHIP = {
  off: "Off",
  starting: "Starting…",
  running: "Running…",
  invalid: "Not a time olai knows",
  chatOff: "Chat is off",
  next: (at: number, zone?: Zone) => `On · next ${weekdayAt(at, zone)}`,
  elsewhere: (machine: string) => `On ${machine}`,
  failed: " · last run failed",
  waiting: (title: string) => `Waiting for “${title}”`,
  unrecorded: (reason: string) => `Could not record its run: ${reason}`,
} as const

// ── what a press is refused with ──────────────────────────────────────

export const REFUSED = {
  chatOff: "Chat is off, so nothing can run; switch it on in Plugins.",
  foreignChat: (title: string) =>
    `“${title}” already has a chat of its own, which can change your notes; put the instruction on a row of its own.`,
  running: "This instruction is already running.",
  notOn: "Turn it on first.",
  invalid: (title: string) =>
    `“${title}” has no time olai knows; write \`${WHEN_KEY}\` as ${WHEN_GRAMMAR}.`,
  notInstruction: "That row is not a standing instruction.",
} as const

// ── what the agent is told ────────────────────────────────────────────

/** The lines every run ends with, and the chat's standing teaching. */
export const rulesFor = (id: string): ReadonlyArray<string> => [
  "From olai's standing instructions. Nobody is watching this turn.",
  `Read row \`${id}\` with outlines_read and do what its title and note say.`,
  "You can read this directory and change nothing. Ask nothing: nobody is here to answer.",
  "Finish by calling standing_report once: run, did (one sentence), why (one sentence), report (what the person should read).",
]

/** How late, in words: `2 h 5 min`, or `5 min`. */
export const durationOf = (ms: number): string => {
  const minutes = Math.floor(ms / 60_000)
  const hours = Math.floor(minutes / 60)
  return hours === 0 ? `${minutes} min` : `${hours} h ${minutes % 60} min`
}

/** The sentences a late run carries, each with its leading space. */
const lateness = (timing: Timing): string =>
  (timing.lateBy > LATE_AFTER ? ` Late by ${durationOf(timing.lateBy)}.` : "") +
  (timing.missed === 0 ? ""
  : timing.missed === 1 && !timing.capped ? " 1 earlier time was missed."
  : ` ${timing.missed}${timing.capped ? " or more" : ""} earlier times were missed.`)

/** Each run's message, composed when it enters the chat. */
export const runMessageOf = (run: Timing & { readonly id: string; readonly title: string; readonly token: string; readonly started: number }, now: number, zone?: Zone): string => [
  run.due === null
    ? `Standing run of “${run.title}”: asked for by hand at ${dayAt(run.started, zone)}, now ${clockAt(now, zone)}.`
    : `Standing run of “${run.title}”: due ${dayAt(run.due, zone)}, now ${clockAt(now, zone)}.${lateness(run)}`,
  `Standing run: ${run.token}`,
  ...rulesFor(run.id),
].join("\n")

/** What the agent reported, as a run's row keeps it. */
export interface Report {
  readonly did: string
  readonly why: string
  readonly report?: string
}

/** A finished run's note: what it found, why, and when it ran. */
export const noteOf = (report: Report, run: Timing & { readonly started: number }, ended: number, zone?: Zone): string => [
  ...(report.report === undefined || report.report.trim() === "" ? [] : [report.report]),
  `Why: ${report.why}`,
  (run.due === null ? "Asked for by hand" : `Due ${weekdayAt(run.due, zone)}`) +
    `, ran ${clockAt(run.started, zone)} to ${clockAt(ended, zone)}.${lateness(run)}`,
  "Changed nothing: this chat only reads.",
].join("\n\n")

/** The titles a run's row carries. */
export const TITLE = {
  running: (started: number, zone?: Zone) => `Running since ${clockAt(started, zone)}`,
  failed: (why: string) => `Failed: ${why}`,
  skipped: (due: number, since: number, zone?: Zone) =>
    `Skipped ${clockAt(due, zone)}: the run from ${clockAt(since, zone)} was still going`,
} as const

/** Why a run failed, in the words its row's title carries after `Failed: `. */
export const FAILED = {
  noReport: "ended without a report",
  noConversation: "its chat has no conversation on this computer",
  notOwnChat: "its chat is no longer the read-only one olai opened; turn it on again",
  notStarted: "did not start before its next time",
  released: "switched off before it started",
  chatGone: "chat stopped while it ran",
  pluginStopped: "standing instructions stopped while it ran",
  stillRunning: "it was still running when standing instructions started again",
} as const

/** The sentence the third failure in a row ends its note with. */
export const PAUSED = "Paused after 3 failed runs. Turn it on again when it is fixed."

/** The answer a report gets when its run is not the one running. */
export const OVER = "That run is over; nothing was recorded."

/** The chat's first message, when a person turns the instruction on. */
export const armingOf = (title: string, rule: When, machine: string): string =>
  `Standing instruction switched on: “${title}”, ${printWhen(rule)}, on ${machine}. From olai's standing instructions. ` +
  "Tell the person who is here, in two or three sentences, what you will do at each run and anything in the instruction that reading alone cannot do."

/** The paragraph every agent reads: how to write one. */
export const CHARTER =
  `A standing instruction is a row that olai runs at a time: write a row whose title and note say what to do, and set its \`${WHEN_KEY}\` property to one of ${WHEN_GRAMMAR}. ` +
  `Then tell the person to press Turn on in the row's menu: only a person can switch one on, and \`standing-on\`, \`${RAN_KEY}\` and \`standing-run\` are not yours to write.`
