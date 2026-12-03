/**
 * WHO THIS ENGINE IS, AND HOW A PERSON GETS IT — spelled once, spent once.
 *
 * THE SERVER HALF IS THE ONE THAT SPENDS IT: {@link ./server.ts}'s probe hands
 * one of these values back as the `NotHere` arm of its answer, so the roster
 * publishes a row for a machine that has not got this engine with the sentence
 * attached — the picker draws it greyed, the plugins panel files it under Needs
 * you, and the detection log names it. The browser contributes its mark and its
 * own inspector row; both read the published standing rather than a second
 * sentence.
 *
 * A MODULE OF ITS OWN rather than lines inside `./server.ts`, because that
 * bench must not open the server door: `packages/tests` runs under a process
 * with no browser in it, and a claim about two strings would drag the plugin
 * runtime onto its graph.
 *
 * IT IS A WHOLE SENTENCE and core composes no clause of it. **Core displays a
 * sentence and never composes one** — the same rule an absent MCP server's
 * `why` is carried under, and the reason there is no template here with a noun
 * dropped into it: what an engine is and how you get it are facts only its own
 * package knows.
 *
 * THREE ABSENCES, because starting needs both halves: the pinned adapter
 * (`KOLU_ACP_AGENT`, olai's to ship) and a `claude` it drives (agent-distro's,
 * fetched on first use, or the one `OLAI_CLAUDE` names), which can also be
 * switched off.
 */

import { NAME } from "@kolu/acp-claude"
import type { NotHere } from "@kolu/acp/engine"

/** WHAT A PERSON READS: kolu's display name for this agent, the one both
 *  products show. Re-exported here because every engine's `install.ts` is
 *  where the words about it live, and the panel's switch label needs it. */
export { NAME }

/** The adapter is missing. It comes from olai's wrapper, not a product
 *  download page, so this reason has no installation link. */
export const ADAPTER_GONE: NotHere = {
  name: NAME,
  where: null,
  why: "not found — olai was started without the wrapper that carries the pinned adapter",
}

/** The adapter is there and no `claude` is held, and `OLAI_CLAUDE` names none.
 *  Chat says something more exact in both cases it can tell apart (a row to
 *  fetch, or the fetcher switched off). */
export const INSTALL: NotHere = {
  name: NAME,
  where: "https://claude.com/product/claude-code",
  why: "olai downloads `claude` the first time it is used, or runs the one `OLAI_CLAUDE` names — the adapter for it comes with olai",
}

/** An empty `OLAI_CLAUDE`: the person switched Claude Code off. */
export const OFF: NotHere = {
  name: NAME,
  where: null,
  why: "`OLAI_CLAUDE` is set empty, which switches Claude Code off",
}
