/**
 * THE FRAME AROUND A DASHBOARD — olai's own, never the agent's: the lines a
 * source holds shown that no widget shows (**Waiting on your answer**), the
 * lines that arrived since the sort (**New since it last looked**), and per
 * source how many of the lines the agent saw no widget shows (**Also
 * waiting**).
 *
 * A line that is only coming up is in neither count: it is not waiting on you
 * today, which is the same rule the agent's own line counts by
 * (`./lookup.ts`'s `comingUp`).
 */
import { type Catalogue, placedOf, type Shown, shownOf } from "@olai/widgets"

import { comingUp, itemsOf, lookupOf, runIdOf, type WaitingItem } from "./lookup.ts"
import type { Now, Source } from "./wire.ts"

export interface Frame {
  readonly shown: ReadonlyArray<Shown>
  readonly held: ReadonlyArray<WaitingItem>
  readonly fresh: ReadonlyArray<WaitingItem>
  readonly also: ReadonlyArray<{ readonly source: Source; readonly count: number }>
}

/** The frame over a stored dashboard, or `null` with none. */
export const frameOf = (now: Now, catalogue: Catalogue, today: string): Frame | null => {
  if (now.sorted === null) return null
  const shown = shownOf(catalogue, now.sorted.widgets, lookupOf(now.sources, today))
  const placed = new Set(placedOf(shown).map((one) => one.id))
  const known = new Set(now.sorted.known)
  const items = [...itemsOf(now.sources).values()].filter((item) => !placed.has(item.id))
  return {
    shown,
    held: items.filter((item) => item.held === true),
    fresh: items.filter((item) => item.held !== true && !known.has(item.id) && !comingUp(item.at, today)),
    also: now.sources.map((source) => ({
      source,
      count: source.items.filter((line) => {
        const id = runIdOf(source.key, line.id)
        return line.held !== true && !placed.has(id) && known.has(id) && !comingUp(line.at, today)
      }).length,
    })).filter((one) => one.count > 0),
  }
}
