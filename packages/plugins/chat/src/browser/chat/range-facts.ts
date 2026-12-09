/**
 * WHICH ROWS ARE ONE LINE — the range rule held as values, one memo per row.
 *
 * The rule itself is `./ranges.ts` and stays pure. This is the reactive half:
 * the rows as the rule sees them, kept ONE MEMO PER ROW, so a row an agent is
 * still streaming wakes its own fact and no range; and the ranges among them,
 * for a conversation a plugin keeps. An ordinary chat answers one shared empty
 * list without reading a single row.
 *
 * The per-row memo is the whole point. A row's fact is its kind, who rang it,
 * its first line and whether it waits on the person — none of which moves when
 * the text below the first line grows. Read as one list, every streamed token
 * would rebuild every fact and re-run the rule; read per row with `sameFact`,
 * a growing row notifies nobody.
 */
import { createMemo, mapArray } from "solid-js"
import type { ChatEntry } from "olai-plugin-chat/wire"

import { liveAsk } from "../agents/say-line.ts"
import { type Range, type RangeRow, rangesOf } from "./ranges.ts"

/** The same row, field for field. */
export const sameFact = (one: RangeRow, other: RangeRow): boolean =>
  one.id === other.id && one.person === other.person && one.rang === other.rang
  && one.first === other.first && one.asks === other.asks

/** The same rows, field for field. */
export const sameFacts = (one: ReadonlyArray<RangeRow>, other: ReadonlyArray<RangeRow>): boolean =>
  one.length === other.length && one.every((row, at) => sameFact(row, other[at]!))

export const sameRangeList = (one: ReadonlyArray<Range>, other: ReadonlyArray<Range>): boolean =>
  one.length === other.length && one.every((range, at) => {
    const rest = other[at]!
    return range.first === rest.first && range.last === rest.last && range.id === rest.id
      && range.said === rest.said && range.earlier === rest.earlier && range.asking === rest.asking
  })

/** What the range rule needs of the conversation it is reading. */
export interface RangeFactsDeps {
  readonly rows: () => ReadonlyArray<string>
  readonly entry: (key: string) => () => ChatEntry | undefined
  /** The plugin whose own rows begin a range, or `undefined` for a chat that
   *  folds nothing. */
  readonly keeps: () => string | undefined
}

export const createRangeFacts = (deps: RangeFactsDeps) => {
  /** One shared empty list, so an ordinary chat's answer is one value. */
  const NO_RANGES: ReadonlyArray<Range> = []
  const factOf = (key: string): RangeRow => {
    const entry = deps.entry(key)()
    if (entry === undefined) return { id: key, person: false }
    const asks = liveAsk(entry) !== undefined
    if (entry.kind !== "user") return { id: key, person: false, ...(asks ? { asks } : {}) }
    if (entry.rang === undefined) return { id: key, person: true, ...(asks ? { asks } : {}) }
    return {
      id: key, person: false, rang: entry.rang,
      first: entry.text.split(/\r\n|[\n\r]/)[0] ?? "",
      ...(asks ? { asks } : {}),
    }
  }
  const factRows = mapArray(deps.rows, (key) => createMemo(() => factOf(key), { equals: sameFact }))
  const facts = createMemo<ReadonlyArray<RangeRow>>(() => factRows().map((one) => one()), { equals: sameFacts })
  const ranges = createMemo(() => {
    const keeps = deps.keeps()
    return keeps === undefined ? NO_RANGES : rangesOf(facts(), keeps)
  }, { equals: sameRangeList })
  return { facts, ranges }
}
