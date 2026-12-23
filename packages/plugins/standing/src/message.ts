/**
 * EVERY WORD THE STANDING PLUGIN SAYS — to the person (a chip, a refusal) and
 * to the agent (the first message, the teaching, the charter).
 */
import { RAN_KEY, WHEN_KEY } from "./kinds.ts"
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

/** The chat's first message, when a person turns the instruction on. */
export const armingOf = (title: string, rule: When, machine: string): string =>
  `Standing instruction switched on: “${title}”, ${printWhen(rule)}, on ${machine}. From olai's standing instructions. ` +
  "Tell the person who is here, in two or three sentences, what you will do at each run and anything in the instruction that reading alone cannot do."

/** The paragraph every agent reads: how to write one. */
export const CHARTER =
  `A standing instruction is a row that olai runs at a time: write a row whose title and note say what to do, and set its \`${WHEN_KEY}\` property to one of ${WHEN_GRAMMAR}. ` +
  `Then tell the person to press Turn on in the row's menu: only a person can switch one on, and \`standing-on\`, \`${RAN_KEY}\` and \`standing-run\` are not yours to write.`
