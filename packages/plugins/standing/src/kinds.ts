/**
 * WHAT THE STANDING PLUGIN TEACHES THE VAULT'S VOCABULARY — four words, and
 * what a value of each has to be.
 *
 * | Bare kind | Key a vault writes | Value |
 * | --- | --- | --- |
 * | `when` | `standing-when` | a time rule (`./when.ts`) |
 * | `on` | `standing-on` | the name of the computer that runs it |
 * | `ran` | `standing-ran` | the due instant last handled |
 * | `run` | `standing-run` | how one run stands: `running`, `done`, `failed`, `skipped` |
 *
 * A WRITE IS HELD TO WHAT THE PLUGIN READS: a rule olai does not know, a
 * cursor that is not an instant and a run state that is not one of its four
 * words are refused at the write, in the kind's own sentence, so the agent
 * that wrote `every fortnight` is told so. A file changed outside olai can
 * still hold one, and the chip says `Not a time olai knows`. A computer's name
 * is any text.
 *
 * WHICH KEY MEANS THE SWITCH, THE CURSOR AND A RUN is not a declaration's to
 * say: `./instructions.ts` reads those three under exactly the keys
 * `./policy.ts` reserves, so an alias declared on another key moves nothing.
 */
import { isIsoInstant } from "@olai/format"

import { name } from "./index.ts"
import { parseWhen, WHEN_GRAMMAR } from "./when.ts"

export const WHEN_KIND = "when"
export const ON_KIND = "on"
export const RAN_KIND = "ran"
export const RUN_KIND = "run"

/** ...and the words a vault writes: the plugin's name, a hyphen, the kind. */
export const WHEN_KEY = `${name}-${WHEN_KIND}`
export const ON_KEY = `${name}-${ON_KIND}`
export const RAN_KEY = `${name}-${RAN_KIND}`
export const RUN_KEY = `${name}-${RUN_KIND}`

export const RUN_STATES = ["running", "done", "failed", "skipped"] as const
export type RunState = (typeof RUN_STATES)[number]
export const isRunState = (value: string): value is RunState => (RUN_STATES as ReadonlyArray<string>).includes(value)

/** An instant with a time of day, as `stampOf` writes one. */
export const isCursor = (value: string): boolean => isIsoInstant(value) && /[T ]\d{2}:\d{2}/.test(value)

export const kinds = [
  {
    kind: WHEN_KIND,
    takes: `\`${WHEN_KEY}\` (when a standing instruction runs: ${WHEN_GRAMMAR})`,
    admits: (value: string) => parseWhen(value) !== undefined,
  },
  {
    kind: ON_KIND,
    takes: `\`${ON_KEY}\` (the name of the computer a standing instruction runs on)`,
    admits: () => true,
  },
  {
    kind: RAN_KIND,
    takes: `\`${RAN_KEY}\` (the time a standing instruction last ran, such as \`2026-08-12T08:00:00+02:00\`)`,
    admits: isCursor,
  },
  {
    kind: RUN_KIND,
    takes: `\`${RUN_KEY}\` (\`running\`, \`done\`, \`failed\` or \`skipped\`)`,
    admits: isRunState,
  },
] as const

const OWN = new Map(kinds.map((one) => {
  const word = `${name}-${one.kind}`
  return [word, { ...one, kind: word, claims: word }]
}))
/** The built-in declarations, for a test or a walk reading this plugin's
 *  keys off a vault the way a running serve would. */
export const ownKinds = { built: OWN, enabled: OWN }
