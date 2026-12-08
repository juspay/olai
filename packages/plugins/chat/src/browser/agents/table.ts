/**
 * THE ROSTER BY ITEM KEY — a keyed projection of the rows, so `at(key)` wakes
 * one row's readers rather than every row's. A node's key is its id and a
 * note's is `/` and its path (`@olai/format`'s `itemKey`).
 *
 * `at(key)` is read once per outline row (its standing), per Chats row, per
 * fold and per chat page. A `Map` handed to all of them woke every one of
 * those readers whenever ANY agent moved — which, while an agent is working, is
 * several times a turn. Here each key has a memo of its own over one index of
 * the frame, and it answers differently only when the row under that key SAYS
 * something new: the next frame's row is compared whole against the one the
 * memo holds, and an equal row wakes nobody. A chat that left reads
 * `undefined`, so its readers alone hear it; a key nobody has heard of yet
 * still has a memo, so a reader waiting on it is woken by its arrival and by
 * nothing else.
 *
 * ONE MEMO PER KEY, AND NOT A STORE. A cell copies ONE row of the wire's cell
 * (`./answered.tsx`'s frame) to hang `unread` off it, and that cell is itself
 * a keyed store: a row's nested objects — its forecast, its last line — are
 * that store's proxies, and a `reconcile` of a copy into a second store writes
 * THROUGH them: the wire's signals fire with values its own records never
 * took, a stale nested record stays under this table's key for ever, and the
 * first reader to look without a listener reads the record rather than the
 * signal. The rows are not this table's to reconcile; they are read whole and
 * compared whole.
 *
 * A `.ts` beside the provider rather than inside it, so the claim above can be
 * held by a count (`./table.browsertest.ts`) without a renderer on the graph.
 */
import { type Accessor, createMemo, createRoot, getOwner, runWithOwner, untrack } from "solid-js"
import { Schema } from "effect"

import { NodeAgentRow } from "olai-plugin-chat/wire"
import { unreadOf } from "../../attention.ts"
import type { Row } from "./roster.ts"
import { sameList } from "@olai/web/client/same.ts"

/** The wire's own equality for a row, with the one browser-derived fact
 *  beside it. `untrack`ed because a comparison that reads the cell's proxies
 *  would otherwise subscribe the comparer to every field of both rows. */
const sameNodeAgentRow = Schema.toEquivalence(NodeAgentRow)
const sameRow = (a: Row | undefined, b: Row | undefined): boolean =>
  a === b || (a !== undefined && b !== undefined && untrack(() => a.unread === b.unread && sameNodeAgentRow(a, b)))

/** The table's two answers: one row, and the frame as a list of them. */
export interface RosterTable {
  readonly at: (key: string) => Row | undefined
  readonly rows: Accessor<ReadonlyArray<Row>>
}

export const createRosterTable = (frame: Accessor<ReadonlyArray<NodeAgentRow>>): RosterTable => {
  // ONE INDEX PER FRAME, which every key's memo reads: an answer is a lookup
  // rather than a walk, so a hundred keys asking cost one pass over the frame
  // rather than a hundred.
  const index = createMemo(() => {
    const map = new Map<string, NodeAgentRow>()
    for (const row of frame()) map.set(row.id, row)
    return map
  })
  // A CELL BELONGS TO THE TABLE rather than to whoever is drawing when a key
  // is first asked about: it is cached here for the table's life, and a memo
  // owned by the row that asked first would be disposed the moment that row
  // went — leaving a dead answer under a live key. It hangs one level down,
  // under a home made here up front, because the asker (the `rows` memo
  // below, among others) runs BELOW the table's owner, and Solid does not let
  // running code create a node on its own ancestor (RUN_WITH_ANCESTOR_OWNER).
  // The home is a child of the table's owner, so the cells still end with it.
  const home = createRoot(() => getOwner())
  const cells = new Map<string, Accessor<Row | undefined>>()
  // ...AND THE ONE DERIVED FACT IS ADDED HERE, in the cell, rather than over
  // the whole frame. `unread` is a function of the two instants the wire
  // carries (`../../attention.ts`'s `unreadOf`), and a copy of every row made
  // in one scope reads every field of every row into it: a directory with a
  // few dozen chats put two hundred of the cell's leaves on one memo, so any
  // of them moving re-made the whole list (Solid's WIDE_SCOPE_DEPS). A cell
  // reads its own row and nobody else's.
  const cellOf = (key: string): Accessor<Row | undefined> => {
    let cell = cells.get(key)
    if (cell === undefined) {
      cell = runWithOwner(home, () => createMemo(() => {
        const row = index().get(key)
        return row === undefined ? undefined : { ...row, unread: unreadOf(row) }
      }, { equals: sameRow }))
      cells.set(key, cell)
    }
    return cell
  }
  // THE LIST IS THE CELLS, so a frame that moved one row hands back the same
  // objects for every other row — and the same ARRAY when it moved none, which
  // is what keeps the lists drawn off it asleep.
  const rows = createMemo<ReadonlyArray<Row>>(() => [...index().keys()].flatMap(key => {
    const row = cellOf(key)()
    return row === undefined ? [] : [row]
  }), { equals: sameList })
  return { at: key => cellOf(key)(), rows }
}
