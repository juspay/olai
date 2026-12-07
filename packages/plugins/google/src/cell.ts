/**
 * ONE WRITER PER CELL — the store a reader's first frame is read from, and the
 * framework's connector once a client has bound the cell.
 *
 * Once a connector exists it is the only writer: its `set` is the framework's
 * write path (the equals gate, the store write and the publish every open
 * subscription is relayed by), and it is a no-op when the store already holds
 * the value. Writing the store first would make an open tab miss the change
 * while a tab opened later read it, a lesson the old Mail plugin learned first.
 */

import { inMemoryStore } from "@kolu/surface/server"
import { Effect } from "effect"

export const ownedCell = <A>(seed: A) => {
  const store = inMemoryStore(seed)
  let connector: { set: (value: A) => void } | undefined
  return {
    store,
    paint: (next: A): void => {
      if (connector === undefined) store.set(next)
      else connector.set(next)
    },
    /** The cell's `connect`, handing the bound client the value as it stands. */
    connect: (current: () => A) => (cell: { set: (value: A) => void }) =>
      Effect.sync(() => {
        connector = cell
        cell.set(current())
      }),
  }
}
