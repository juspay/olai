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
 * THREE OF THEM ADMIT ANY TEXT, on purpose: a rule olai does not know, a
 * cursor somebody mistyped and a computer's name are each a row the plugin
 * reads and says something about (`Not a time olai knows`, "from now"), never
 * a file the validator refuses. Only `standing-run`, which olai alone writes,
 * is held to its four words.
 */
import { name } from "./index.ts"
import { WHEN_GRAMMAR } from "./when.ts"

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

export const kinds = [
  {
    kind: WHEN_KIND,
    takes: `\`${WHEN_KEY}\` (when a standing instruction runs: ${WHEN_GRAMMAR})`,
    admits: () => true,
  },
  {
    kind: ON_KIND,
    takes: `\`${ON_KEY}\` (the name of the computer a standing instruction runs on)`,
    admits: () => true,
  },
  {
    kind: RAN_KIND,
    takes: `\`${RAN_KEY}\` (the time a standing instruction last ran)`,
    admits: () => true,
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
