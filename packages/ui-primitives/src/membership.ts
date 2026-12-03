/**
 * WHICH KEYS ARE IN, asked one key at a time — the reading a list row wants:
 * "is MY row the focused one", "is MY row in the selection".
 *
 * A projection keyed by the keys that are in. When the set moves, only the
 * readers of keys that came in or went out are woken: a cursor stepping from
 * one row to the next wakes those two rows and none of the other hundred.
 * Asking about a key that never comes in costs one read.
 *
 * `keys` names the keys that are in, read in the projection's own compute;
 * `null` and `undefined` entries are no key at all (a cursor on nothing).
 * Keys are compared as strings, which is how a store keys them.
 *
 * `name` is what the projection is called in Solid's own reports — a finding
 * about one of these says which list it is about rather than `computed`.
 */
import { createProjection } from "solid-js"

export const createMembership = <K extends string | number>(
  keys: () => Iterable<K | null | undefined>,
  name?: string,
): ((key: K) => boolean) => {
  const marked = createProjection<Record<string, true>>((draft) => {
    const now = new Set<string>()
    for (const key of keys()) if (key !== null && key !== undefined) now.add(String(key))
    for (const key of Object.keys(draft)) if (!now.has(key)) delete draft[key]
    for (const key of now) draft[key] = true
  }, {}, name === undefined ? undefined : { name })
  return (key) => marked[String(key)] === true
}
