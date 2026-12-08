/**
 * THE WIDGET KIT'S LOOKUP over what is waiting now — the one contract between
 * the Now plugin and `@olai/widgets`. An item's id on a dashboard is its
 * plugin and its id within that source (`<plugin>:<id>`), so two sources may
 * use one id without meeting.
 */
import type { Item, Lookup } from "@olai/widgets"

import type { Source } from "./wire.ts"

/** An item as the page holds it, with whether its source holds it shown. */
export type WaitingItem = Item & { readonly held?: boolean }

/** An item's id in a run: its list's key and its id within that list, so an
 *  unnamed list's ids are `<plugin>:<id>` and a named one's
 *  `<plugin>.<list>:<id>`. */
export const runIdOf = (key: string, id: string): string => `${key}:${id}`

/** Every line as a kit item, by its run id, in the sources' order. */
export const itemsOf = (sources: ReadonlyArray<Source>): ReadonlyMap<string, WaitingItem> =>
  new Map(sources.flatMap((source) => source.items.map((line) => [runIdOf(source.key, line.id), {
    id: runIdOf(source.key, line.id),
    label: line.label,
    source: source.said,
    ...(line.detail === undefined ? {} : { detail: line.detail }),
    ...(line.href === undefined ? {} : { href: line.href }),
    ...(line.tone === undefined ? {} : { tone: line.tone }),
    ...(line.at === undefined ? {} : { at: line.at }),
    ...(line.held === undefined ? {} : { held: line.held }),
  }] as const)))

/** Whether an item is coming up rather than waiting: its time is on a day
 *  after `today`. Every line's time is already local (`./lines.ts`'s
 *  `lineOf`), so its day is its first ten characters. */
export const comingUp = (at: string | undefined, today: string): boolean =>
  at !== undefined && at.slice(0, 10) > today

export const lookupOf = (sources: ReadonlyArray<Source>, today: string): Lookup => {
  const items = itemsOf(sources)
  return {
    item: (id) => items.get(id),
    waiting: (said) => sources.find((source) => source.said === said)?.items.length,
    today,
  }
}
