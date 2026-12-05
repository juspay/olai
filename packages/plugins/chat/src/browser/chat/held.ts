/**
 * A ROW'S VALUE, HELD WHILE IT SAYS THE SAME THING — juspay/olai#766.
 *
 * A row reaches the page many times over without changing: a plugin switch, a
 * reconnect and a reading built again each ship the window afresh, and a row
 * moves between the live store and the history it was paged from
 * (`./state.ts`'s `entry`). Every one of those is a NEW OBJECT saying what the
 * old one said, and a reader that woke for each would draw the row again —
 * its markdown parsed again — for nothing that moved. On a long conversation
 * that was the whole switch.
 *
 * So a mapper holds its row in one memo compared by the wire's own equality
 * (`sameEntry`), and every reader below reads that memo: a re-shipped row wakes
 * nobody, a row whose content moved wakes its readers once, and an absent row
 * equals only an absent row. `untrack`ed because a comparison that reads the
 * store's proxies would subscribe the comparer to every field of both rows
 * (`../agents/table.ts` keeps the same rule).
 *
 * THE MEMO IS OWNED BY THE MAPPER'S ROW — made in the scope that calls
 * {@link holdEntry} — and leaves with it.
 */

import { type Accessor, createMemo, untrack } from "solid-js"
import { type ChatEntry, sameEntry } from "olai-plugin-chat/wire"

const sameRow = (a: ChatEntry | undefined, b: ChatEntry | undefined): boolean =>
  a === b || (a !== undefined && b !== undefined && untrack(() => sameEntry(a, b)))

/** `entry`, publishing only when the row it answers says something new. */
export const holdEntry = (entry: Accessor<ChatEntry | undefined>): Accessor<ChatEntry | undefined> =>
  createMemo(entry, { equals: sameRow })
