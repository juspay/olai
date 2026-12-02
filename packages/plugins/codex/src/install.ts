/**
 * WHO THIS ENGINE IS, AND HOW A PERSON GETS IT — spelled once, spent once.
 *
 * THE SERVER HALF IS THE ONE THAT SPENDS IT: {@link ./server.ts}'s probe hands
 * this value back as the `NotHere` arm of its answer, so the roster publishes
 * a row for a machine that has not got this engine with the sentence attached.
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
 *
 * THREE ABSENCES, because starting needs both halves: the pinned adapter
 * (`OLAI_ACP_CODEX`, olai's to ship) and a `codex` it drives (agent-distro's,
 * fetched on first use, or the one `OLAI_CODEX` names), which can also be
 * switched off.
 */
import type { NotHere } from "@kolu/acp/engine"

export const NAME = "Codex"

/** The adapter is missing. It comes from olai's wrapper, not a product
 *  download page, so this reason has no installation link. */
export const ADAPTER_GONE: NotHere = {
  name: NAME,
  where: null,
  why: "not found — olai was started without the wrapper that carries the pinned adapter",
}

/** The adapter is there and no `codex` is held, and `OLAI_CODEX` names none.
 *  Chat says something more exact in both cases it can tell apart (a row to
 *  fetch, or the fetcher switched off). */
export const INSTALL: NotHere = {
  name: NAME,
  where: "https://github.com/openai/codex",
  why: "olai downloads `codex` the first time it is used, or runs the one `OLAI_CODEX` names — the adapter for it comes with olai",
}

/** An empty `OLAI_CODEX`: the person switched Codex off. */
export const OFF: NotHere = {
  name: NAME,
  where: null,
  why: "`OLAI_CODEX` is set empty, which switches Codex off",
}
