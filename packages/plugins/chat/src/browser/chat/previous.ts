/**
 * WHICH ROW IS DRAWN DIRECTLY ABOVE THIS ONE — asked by every row, and answered
 * so that a row arriving wakes the row it arrived next to and no other.
 *
 * A lane and a face are both facts about the row above ({@link ./lanes.ts},
 * {@link ./speakers.ts}), and a row cannot see its neighbour, so the list
 * answers for it ({@link ./Transcript.tsx}). It used to answer with ONE map of
 * the whole list that every row read directly. That is correct and it is
 * quadratic: the map is a fresh object on every tick the order moves on, so
 * each arriving row re-ran every row's WORK. A turn in a long conversation
 * adds its rows one tick at a time — a tool call, its result, the next
 * paragraph — and each of them re-decided, for every row already on screen,
 * that nothing above it had changed. Measured with 1,600 rows delivered a few
 * a frame, it was minutes of main thread.
 *
 * So the map is still built once per order, and each row reads it through a
 * MEMO OF ITS OWN: the lookup re-runs for every row on a tick, which is one
 * `Map.get` apiece, and the memo publishes only when the answer CHANGED —
 * Solid's own equality. An append wakes exactly one row, the one appended; an
 * insertion wakes the row it pushed down; a removal wakes the row that closed
 * the gap; an order that moved nothing wakes nobody.
 *
 * THE MEMO IS OWNED BY THE ROW that asks — made in the scope that calls
 * {@link Previous}, and let go when that scope is disposed — so a row leaving
 * the list takes its answer with it.
 */

import { type Accessor, createMemo } from "solid-js"

/** The key above `key`, tracked for that one row. Call it where the row is
 *  made: the memo lives exactly as long as that scope. `undefined` for the
 *  first row, and for a key not in the list. */
export type Previous = (key: string) => Accessor<string | undefined>

export const createPrevious = (order: Accessor<ReadonlyArray<string>>): Previous => {
  const above = createMemo(() => {
    const keys = order()
    const map = new Map<string, string | undefined>()
    for (let at = 0; at < keys.length; at++) map.set(keys[at]!, keys[at - 1])
    return map
  })
  return (key) => createMemo(() => above().get(key))
}
