/**
 * WHAT THE PLUGINS PANEL READS, composed from what the policy holds — the one
 * mapping between `./harnesses.ts`'s status and `./wire.ts`'s cell.
 *
 * It is a PURE function of the status, in a module of its own, for the reason
 * every sentence a person reads in this tree is: the look outcomes are
 * different sentences with a reason quoted in most of them, and a table of
 * cases in a unit test (`./lines.test.ts`) is how they are checked rather than
 * by downloading an agent once per outcome.
 *
 * WHY THE SENTENCE IS THE SERVER'S. Most outcomes carry words that belong to
 * somebody else — Nix's refusal, the index's failure, the engine's own
 * complaint — and the row draws them verbatim. A renderer that assembled the
 * sentence from a kind and a reason would be a second place deciding what a
 * refusal says, and the first place is here.
 */

import type { HarnessStatus, LookOutcome } from "./harnesses.ts"
import type { Harness, Harnesses } from "./wire.ts"

/** HOW THE LAST LOOK ENDED, in the words the row draws. */
export const lookSaid = (outcome: LookOutcome): string => {
  switch (outcome.kind) {
    case "same":
      return "up to date"
    case "newer":
      // WHAT THE PERSON STILL HAS TO DO, which is nothing: the copy is on disk
      // and the check that lets a conversation run it happens when one starts
      // (`./harnesses.ts`'s `settle`). Saying only "newer copy downloaded"
      // would leave a person waiting for an agent that already arrived.
      return "newer copy downloaded, checked at the next start"
    case "failed":
      return `could not look: ${outcome.why}`
    case "refused":
      return `newer copy did not answer: ${outcome.why}`
    case "replaced":
      return `${outcome.why} Replaced by ${outcome.version}, which answers.`
    case "broken":
      return outcome.why
  }
}

/** One agent's line, as the cell carries it. */
export const lineOf = (status: HarnessStatus): Harness => ({
  name: status.name,
  version: status.held?.version ?? null,
  fetchedAt: status.held?.fetchedAt ?? null,
  look: status.look === null ? null : {
    at: status.look.at,
    kind: status.look.outcome.kind,
    says: lookSaid(status.look.outcome),
  },
  busy: status.busy,
})

/** ...and the whole list, in the order the policy already sorted it into. */
export const linesOf = (status: ReadonlyArray<HarnessStatus>): Harnesses => status.map(lineOf)
