/**
 * AGENT-DISTRO'S OWN SURFACE — one cell and one procedure, and that is the
 * whole of what a downloaded agent looks like from a tab.
 *
 * The cell is THE LIST: every coding agent this machine has been given a copy
 * of, with the version that copy answered `--version` with, when it arrived,
 * and how the last look for a newer one ended. A list rather than a count,
 * because the only question a person brings to this row is about one agent —
 * *have I got opencode, and is it the copy published this morning* — and a
 * number answers neither half.
 *
 * The procedure is the only WRITE here, and it is browser-only (see
 * {@link faces}): **Look now** is a person at a panel deciding not to wait for
 * upstream's schedule. An agent asking for a newer copy of its own program is
 * not a thing this product has a use for, and a conversation that could start
 * a download of the program it is running would be one asking for the check at
 * the next start to be about a copy nobody chose.
 *
 * ## THE LOOK'S OUTCOME IS A KIND AND A SENTENCE, both on the wire
 *
 * The kinds are a closed set the row branches on — a failed look is what
 * files this row under **Needs attention** — and the sentence is what a person
 * reads. Composed on the SERVER (`./lines.ts`), because most of the kinds
 * carry a reason that is Nix's own words or the engine's, and a renderer that
 * assembled the sentence would be a second place deciding what a refusal says.
 *
 * ## THIS ENTRY'S OWN FENCE, inherited whole
 *
 * The composed group is on the static graph of everything that reads this
 * surface, so this module may import the framework, `effect` and nothing else
 * — no `solid-js`, no `node:` builtin, and nothing of this plugin's own
 * machinery (`./harnesses.ts` reaches Nix and the disk through `./steps.ts`).
 * `@olai/plugin-api`'s `fence.test.ts` walks the whole closure of the door
 * this module is reached through.
 */

import { defineSurface } from "@kolu/surface/define"
import { Schema } from "effect"

export { name } from "./index.ts"

/** How the last look ended, as a word the row branches on. The arms are
 *  `./harnesses.ts`'s `LookOutcome` with its payloads spent: what each arm
 *  SAYS travels beside it, so a reader never composes a sentence. */
export const LookKind = Schema.Literals(["same", "newer", "failed", "refused", "replaced", "broken"])
export type LookKind = typeof LookKind.Type

/** The last look for one agent: when it happened and how it ended. */
export const HarnessLook = Schema.Struct({
  /** Epoch seconds, as this plugin's records are stamped. */
  at: Schema.Number,
  kind: LookKind,
  /** The whole sentence, ready to draw (`./lines.ts`'s `lookSaid`). */
  says: Schema.String,
})
export type HarnessLook = typeof HarnessLook.Type

/**
 * ONE AGENT ON THE LIST.
 *
 * `version` and `fetchedAt` are both `null` for the same one case — an agent
 * this process knows of and holds no copy of, which is a first download still
 * running or one that failed — and they are nullable rather than absent so a
 * reader checks a value rather than a key.
 */
export const Harness = Schema.Struct({
  /** agent-distro's name for the program, which is also the engine's word. */
  name: Schema.String,
  /** What the held copy answered `--version` with, verbatim. */
  version: Schema.NullOr(Schema.String),
  /** When the held copy arrived, in epoch seconds. */
  fetchedAt: Schema.NullOr(Schema.Number),
  look: Schema.NullOr(HarnessLook),
  /** Whether a download or a look is running for this agent right now. The
   *  row's **Look now** is disabled while it is, because a second look would
   *  be dropped by the policy anyway (`./harnesses.ts`). */
  busy: Schema.Boolean,
})
export type Harness = typeof Harness.Type

export const Harnesses = Schema.Array(Harness)
export type Harnesses = typeof Harnesses.Type

/** The seed: a serve that has downloaded nothing, which is also what a serve
 *  with no index can only ever be. */
export const NOTHING_HELD: Harnesses = []

export const sameHarnesses: (a: Harnesses, b: Harnesses) => boolean = Schema.toEquivalence(Harnesses)

/**
 * WHETHER THIS ROW IS WAITING ON A PERSON — the reading the plugins panel
 * files the row under **Needs attention** by, per outcome.
 *
 * A person can act on three: a look that FAILED (this machine not reaching
 * the index, or a Nix that will not take the copy), a newer copy REFUSED, and
 * a held copy that stopped answering this olai with nothing newer that does.
 * The first two leave the agent a person already has working, which is why
 * this row asks rather than alarms. An agent being downloaded right now asks
 * nothing, and neither does one that is up to date.
 */
export const ASKS: Record<LookKind, boolean> = {
  same: false,
  newer: false,
  failed: true,
  refused: true,
  replaced: false,
  broken: true,
}

/** The few words the plugins panel draws beside this row when one of the
 *  looks above asks: a look that failed, a copy refused and a held copy
 *  nothing replaced all leave a person the same job — go and look at what this
 *  machine holds — and the row's own body names the agent and says why. */
export const DISTRO_NEEDS = "Needs a look"

export const distroNeedsYou = (harnesses: Harnesses): string | null =>
  harnesses.some((one) => one.look !== null && ASKS[one.look.kind]) ? DISTRO_NEEDS : null

export const surface = defineSurface({
  cells: {
    /** Keyed by `name`, so a look that moved one agent's line is one entry on
     *  the wire rather than the whole list again. */
    harnesses: {
      schema: Harnesses,
      default: NOTHING_HELD,
      verbs: ["get"],
      equals: sameHarnesses,
      arrayKey: "name",
    },
  },
  procedures: {
    look: {
      /** Look for a newer copy of `name` now, whatever upstream's schedule
       *  says. Answers as soon as the look has STARTED: what it finds lands on
       *  the cell, which is where the row reads it (`./harnesses.ts`'s
       *  `lookNow` argues why a look is never waited on). */
      now: {
        input: Schema.Struct({ name: Schema.String }),
        /** `refused` is the sentence the row shows when this machine holds
         *  no copy of `name`, so there is nothing newer to look for. */
        output: Schema.Struct({ refused: Schema.NullOr(Schema.String) }),
      },
    },
  },
})

/**
 * THE BROWSER'S ALONE, both members.
 *
 * The cell is a reading of what this machine has on disk and of how its last
 * look went, which is a panel's business. The procedure is a person's press:
 * `mutates: true`, because a look downloads a copy and arms the check the next
 * conversation makes.
 */
export const faces = {
  browser: {
    harnesses: "resource",
    "look.now": { tool: { mutates: true } },
  },
} as const
