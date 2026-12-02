/**
 * WHO THIS ENGINE IS, AND HOW A PERSON GETS IT — spelled once, spent once.
 *
 * THE SERVER HALF IS THE ONE THAT SPENDS IT: {@link ./server.ts}'s probe hands
 * this value back as the `NotHere` arm of its answer, so the roster publishes
 * a row for a machine that has not got this engine with the sentence attached —
 * the picker draws it greyed, the plugins panel files it under Needs you, and
 * the detection log names it. The browser contributes its mark and its own
 * inspector row; both read the published standing rather than a second sentence.
 *
 * A MODULE OF ITS OWN rather than lines inside `./server.ts`, because that
 * bench must not open the server door: `packages/tests` runs under a process
 * with no browser in it, and a claim about two strings would drag the plugin
 * runtime onto its graph.
 *
 * IT IS A WHOLE SENTENCE and core composes no clause of it. **Core displays a
 * sentence and never composes one** — the reason there is no template with a
 * noun dropped into it: what an engine is and how you get it are facts only its
 * own package knows.
 */

import type { NotHere } from "@kolu/acp/engine"

/** WHAT A PERSON READS. The same word as the plugin's id here, which is a fact
 *  about this agent's own name rather than a rule: the two exist apart because
 *  "Claude Code" is not `claude`, and an engine whose name IS its word simply
 *  says so twice. */
export const NAME = "OpenCode"

/** ...AND WHAT A MACHINE WITHOUT ONE IS TOLD, when nothing held a copy and
 *  this engine's own variable named none. Chat says something more exact in
 *  both cases it can tell apart (a row to fetch, or the fetcher switched off),
 *  so this is the sentence for an engine asked with no fetcher behind it. */
export const INSTALL: NotHere = {
  name: NAME,
  where: "https://opencode.ai",
  why: "olai downloads `opencode` the first time it is used, or runs the one `OLAI_OPENCODE` names",
}

/** ...AND WHAT AN EMPTY `OLAI_OPENCODE` SAYS: the person switched it off. */
export const OFF: NotHere = {
  name: NAME,
  where: null,
  why: "`OLAI_OPENCODE` is set empty, which switches OpenCode off",
}
