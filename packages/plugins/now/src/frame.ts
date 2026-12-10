/**
 * THE FRAME AROUND A DASHBOARD — olai's own, never the agent's, and only
 * counts: no line reaches the page except inside a widget the agent sent.
 * Per list it counts the lines the last update knew that no widget shows, and
 * the lines it did not know (**Also waiting**: `17 waiting, 3 new`).
 *
 * TWO HALVES. On the server, {@link cellOf} reads the held lists once: the
 * lines the stored dashboard places, and every list's counts by the one rule
 * ({@link countsOf}). That is all a browser is sent. In the browser,
 * {@link frameOf} builds the kit's lookup from those lines and counts, and
 * draws the widgets and **Also waiting**.
 *
 * There is a frame only while an agent is picked: also while a first update
 * runs and after it failed, as counts with no widget. With none there is no
 * list at all.
 *
 * A line that is only coming up is in no count: it is not waiting on you
 * today, which is the same rule the agent's own line counts by
 * (`./lookup.ts`'s `comingUp`). A list with a part of its own (the Agenda) is
 * drawn by its owner, and is in no count either.
 */
import { type Catalogue, type Draft, placedOf, type Shown, shownOf } from "@olai/widgets"

import type { ReadSource } from "./lines.ts"
import { cellLookupOf, comingUp, itemsOf, lookupOf, runIdOf } from "./lookup.ts"
import type { ListCount, Now, PlacedLine } from "./wire.ts"

export interface Frame {
  readonly shown: ReadonlyArray<Shown>
  readonly counts: ReadonlyArray<ListCount>
  /** The page says `Nothing needs you right now.` */
  readonly nothing: boolean
}

/** THE ONE COUNT RULE, for every list: of the lines `placed` does not hold,
 *  and but for a coming-up one, a line waits when `known` holds it and is new
 *  when it does not. */
const countsOf = (
  sources: ReadonlyArray<ReadSource>, placed: ReadonlySet<string>, known: ReadonlySet<string>, today: string,
): ReadonlyArray<ListCount> =>
  sources.map((source) => {
    const rest = source.items.filter((line) => !placed.has(runIdOf(source.key, line.id)) && !comingUp(line.at, today))
    const waiting = rest.filter((line) => known.has(runIdOf(source.key, line.id))).length
    return {
      key: source.key, said: source.said, ...(source.href === undefined ? {} : { href: source.href }),
      lines: source.items.length, waiting, fresh: rest.length - waiting,
    }
  })

/** WHAT THE CELL CARRIES of the held lists: the lines `widgets` place, read
 *  off them (a placed id no list holds now is absent), and every list's
 *  counts against `known`, what the last update was given. */
export const cellOf = (
  sources: ReadonlyArray<ReadSource>,
  updated: { readonly widgets: Draft; readonly known: ReadonlyArray<string> } | null,
  catalogue: Catalogue,
  today: string,
): { readonly items: ReadonlyArray<PlacedLine>; readonly lists: ReadonlyArray<ListCount> } => {
  const shown = updated === null ? [] : shownOf(catalogue, updated.widgets, lookupOf(sources, today))
  const items = itemsOf(sources)
  const placed = placedOf(shown).flatMap((id) => {
    const item = items.get(id)
    return item === undefined ? [] : [item]
  })
  return {
    items: placed,
    lists: countsOf(sources, new Set(placed.map((one) => one.id)), new Set(updated?.known ?? []), today),
  }
}

/** The frame, or `null` with no agent picked. `parted` says which lists a
 *  part of their own draws. */
export const frameOf = (now: Now, catalogue: Catalogue, today: string, parted: (key: string) => boolean = () => false): Frame | null => {
  if (now.agent === null) return null
  const shown = now.updated === null ? [] : shownOf(catalogue, now.updated.widgets, cellLookupOf(now, today))
  const counts = now.lists.filter((one) => !parted(one.key) && one.waiting + one.fresh > 0)
  return {
    shown,
    counts,
    nothing: shown.length === 0 && counts.length === 0 && now.updating === null && now.reading === null,
  }
}

/** The **Also waiting** line's words for one list: `17 waiting`,
 *  `17 waiting, 3 new` or `3 new`. */
export const alsoSaid = (count: Pick<ListCount, "waiting" | "fresh">): string =>
  [...(count.waiting > 0 ? [`${count.waiting} waiting`] : []), ...(count.fresh > 0 ? [`${count.fresh} new`] : [])].join(", ")
