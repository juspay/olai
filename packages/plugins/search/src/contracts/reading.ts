/**
 * Search queries are owned by the active provider. Consumers keep their own
 * input and cursor; withdrawal disposes its reading and reports absence. A
 * returned provider starts a fresh query, never reviving the old response.
 *
 * ## THE PROVIDER TRAVELS IN, and it used to be looked up
 *
 * This door held a `createSearch` that resolved the provider itself, through
 * `@olai/web`'s `readService` — one generic *give me whatever stands behind
 * this key* over the browser host, reachable by any module that could spell the
 * path. Four packages drew a shortlist through it and not one of them declared
 * a dependency on the matcher: the runtime saw no consumer, the plugins panel
 * had nothing to report, and the lookup itself was a live value on a general
 * package's door (the audit's §5 and §12).
 *
 * What is left here is {@link followReading}, which is PURE over the provider
 * it is handed. Each consuming package declares {@link readings} on a component
 * of its own and holds it for that activation; absence stays exactly what it
 * was — the shortlist says *no matcher* rather than disappearing — because the
 * accessor answers `undefined` and this function has always had that arm.
 */
import { serviceTag } from "@olai/plugin-api/contracts"
import { createKeyedRoot } from "@kolu/surface/solid"
import type { Accessor } from "solid-js"
import type { NodeHit, Refusal, SearchHit, SearchRequest, SearchAnswer } from "@olai/format"
import type { Taking } from "@olai/web/client/settled.ts"
export const LIMIT = 8
export interface Search<H extends SearchHit = SearchHit> {
  readonly hits: Accessor<ReadonlyArray<H>>
  /**
   * HOW MANY MATCHED IN ALL — uncapped, where {@link hits} is only what
   * {@link LIMIT} let through. `0` when nothing has answered.
   *
   * The cap is a fact about a DOOR and the total is a fact about the QUERY, and
   * this is the number every door here had and did not pass on: an answer
   * carries it precisely so that "eight of ninety" is sayable (`@olai/format`'s
   * `SearchAnswer`, `@olai/ops`' `query.ts`), and the two doors drew eight rows
   * and said nothing. What a door SAYS with it is `./count.ts`.
   *
   * READ OFF THE SAME VALUE THE HITS ARE, which is what keeps the pair from
   * being two numbers out of two moments: while a newer query is in flight the
   * rows hold still, and this holds still with them — so a line under them
   * counts the rows a reader is looking at rather than the answer they are
   * waiting for.
   */
  readonly total: Accessor<number>
  readonly totals: Accessor<SearchAnswer["totals"]>
  /** A refusal from the server, in its own words — `null` when there is none.
   *  Never silently dropped (`../run.ts` forbids a silent handler). */
  readonly failure: Accessor<string | null>
  /**
   * What the QUERY LANGUAGE could not read — a known operator with an unknown
   * value (`is:open`), with what that operator takes. Empty for every query
   * it could read.
   *
   * A different thing from {@link failure}, and so a different slot, which is
   * this file's own rule one turn further on: a refused CALL is the server
   * saying it could not answer, and a refused QUERY is an answer — the words
   * were read and one of them is not a word. Without it a typo in an operator
   * looks exactly like an empty directory, which is the silent failure the
   * refusals were written to prevent.
   */
  readonly refusals: Accessor<ReadonlyArray<Refusal>>
  /**
   * WHICH QUERY the rows on screen answer — `null` while they answer a question
   * the reader has already moved on from.
   *
   * A search is a round trip behind a debounce, so there are two moments when
   * what is drawn is not what was asked: the settle, and the flight. The
   * primitive under this refuses one of them outright — a query backspaced
   * below the minimum clears AT ONCE — and answers the other by CARRYING the
   * query on the answer, so a longer second query keeps the first one's rows
   * until its own arrive (the right thing to DRAW) without leaving them
   * unlabelled (`../settled.ts`).
   *
   * What it is FOR is anything that has to tell one answer from the next — a
   * scenario waiting for the rows of the query it just typed rather than for
   * any rows at all (`edges/EdgePanel.tsx` puts it in the markup), and whatever
   * eventually wants to draw the difference.
   */
  readonly answering: Accessor<string | null>
  /** NOTHING MORE IS COMING for this text: it was answered, or it was never
   *  asked (too short, or a prefixed question), or there is no search plugin.
   *  The one fact a caller outside the search needs before offering a write
   *  that would otherwise move under the reader as hits land. */
  readonly settled: Accessor<boolean>
  /** {@link answering} AS AN ACT — `../settled.ts`'s `Taking`, straight
   *  through. Every door of this reading takes a row on `Enter`, and this is
   *  what one of those takes goes through. */
  readonly taking: Taking
}

export type SearchKind = SearchRequest["kind"]
export type SearchProvider = (text: Accessor<string | null>, kind?: Accessor<SearchKind>) => Search
export const readings = serviceTag<SearchProvider>("search.readings")

/** WHAT A CONSUMING PACKAGE BINDS ONCE — its own reading over the provider its
 *  own component declared and holds. Named here because four packages spell the
 *  same two overloads, and a shortlist that answered `Search` where its caller
 *  wanted `Search<NodeHit>` would be four casts. */
export interface NodeSearch {
  (text: Accessor<string | null>, kind: "node"): Search<NodeHit>
  (text: Accessor<string | null>): Search
  (text: Accessor<string | null>, kind: Accessor<SearchKind>): Search
}

/** The consumer scope owns each acquired query, so provider replacement cannot
 * leave a departed subscription or actionable answer behind. */
export function followReading(
  provider: Accessor<SearchProvider | undefined>,
  text: Accessor<string | null>,
  kind?: "node" | Accessor<SearchKind>,
): Search {
  const reading = createKeyedRoot(provider, value => value?.(text, typeof kind === "function" ? kind : () => kind))
  const absent = () => reading() === undefined && (text()?.trim().length ?? 0) >= 3
  const unavailable = "Search is unavailable right now."
  return {
    hits: () => reading()?.hits() ?? [],
    total: () => reading()?.total() ?? 0,
    totals: () => reading()?.totals(),
    failure: () => reading()?.failure() ?? (absent() ? unavailable : null),
    refusals: () => reading()?.refusals() ?? (absent() ? [{ token: text()!.trim(), reason: unavailable }] : []),
    answering: () => reading()?.answering() ?? null,
    settled: () => reading()?.settled() ?? true,
    taking: act => reading()?.taking(act),
  }
}
