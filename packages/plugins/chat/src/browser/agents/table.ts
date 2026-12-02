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
 * ONE MEMO PER KEY, AND NOT A STORE. The rows are copies of the wire's cell
 * (`./answered.tsx`'s `rows`), and that cell is itself a keyed store: a row's
 * nested objects — its forecast, its last line — are that store's proxies,
 * and a `reconcile` of a copy into a second store writes THROUGH them: the
 * wire's signals fire with values its own records never took, a stale nested
 * record stays under this table's key for ever, and the first reader to look
 * without a listener reads the record rather than the signal. The rows are not
 * this table's to reconcile; they are read whole and compared whole.
 *
 * A `.ts` beside the provider rather than inside it, so the claim above can be
 * held by a count (`./table.browsertest.ts`) without a renderer on the graph.
 */
import { type Accessor, createMemo, getOwner, runWithOwner, untrack } from "solid-js"
import { Schema } from "effect"

import { NodeAgentRow } from "olai-plugin-chat/wire"
import type { Row } from "./roster.ts"

/** The wire's own equality for a row, with the one browser-derived fact
 *  beside it. `untrack`ed because a comparison that reads the cell's proxies
 *  would otherwise subscribe the comparer to every field of both rows. */
const sameNodeAgentRow = Schema.toEquivalence(NodeAgentRow)
const sameRow = (a: Row | undefined, b: Row | undefined): boolean =>
  a === b || (a !== undefined && b !== undefined && untrack(() => a.unread === b.unread && sameNodeAgentRow(a, b)))

export const createRosterTable = (rows: Accessor<ReadonlyArray<Row>>): { readonly at: (key: string) => Row | undefined } => {
  // ONE INDEX PER FRAME, which every key's memo reads: an answer is a lookup
  // rather than a walk, so a hundred keys asking cost one pass over the frame
  // rather than a hundred.
  const index = createMemo(() => {
    const map = new Map<string, Row>()
    for (const row of rows()) map.set(row.id, row)
    return map
  })
  // A CELL IS MINTED UNDER THE TABLE'S OWN OWNER rather than under whoever is
  // drawing when a key is first asked about: it is cached here for the table's
  // life, and a memo owned by the row that asked first would be disposed the
  // moment that row went — leaving a dead answer under a live key.
  const owner = getOwner()
  const cells = new Map<string, Accessor<Row | undefined>>()
  const cellOf = (key: string): Accessor<Row | undefined> => {
    let cell = cells.get(key)
    if (cell === undefined) {
      cell = runWithOwner(owner, () => createMemo(() => index().get(key), { equals: sameRow }))
      cells.set(key, cell)
    }
    return cell
  }
  return { at: key => cellOf(key)() }
}
