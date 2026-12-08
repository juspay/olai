/**
 * THE WIDGET KIT'S LOOKUP over what is waiting now — the one contract between
 * the Now plugin and `@olai/widgets`. An item's id on a dashboard is its
 * list's key and its id within that list (`<plugin>:<id>`), so two lists may
 * use one id without meeting.
 *
 * Two lookups, one shape: the server's over the lists it holds
 * ({@link lookupOf}), and a browser's over the cell, which carries only the
 * lines the dashboard places and each list's count ({@link cellLookupOf}).
 */
import type { Item, Lookup } from "@olai/widgets"

import type { Line, Now } from "./wire.ts"

/** An item's id in a run: its list's key and its id within that list, so an
 *  unnamed list's ids are `<plugin>:<id>` and a named one's
 *  `<plugin>.<list>:<id>`. */
export const runIdOf = (key: string, id: string): string => `${key}:${id}`

/** A list's lines, as the server holds them. */
export interface Listed {
  readonly key: string
  readonly said: string
  readonly items: ReadonlyArray<Line>
}

/** Every line as a kit item, by its run id, in the lists' order. */
export const itemsOf = (sources: ReadonlyArray<Listed>): ReadonlyMap<string, Item> =>
  new Map(sources.flatMap((source) => source.items.map((line) => [runIdOf(source.key, line.id), {
    id: runIdOf(source.key, line.id),
    label: line.label,
    source: source.said,
    ...(line.detail === undefined ? {} : { detail: line.detail }),
    ...(line.href === undefined ? {} : { href: line.href }),
    ...(line.tone === undefined ? {} : { tone: line.tone }),
    ...(line.at === undefined ? {} : { at: line.at }),
  }] as const)))

/** Whether an item is coming up rather than waiting: its time is on a day
 *  after `today`. Every line's time is already local (`./lines.ts`'s
 *  `lineOf`), so its day is its first ten characters. */
export const comingUp = (at: string | undefined, today: string): boolean =>
  at !== undefined && at.slice(0, 10) > today

/** HOW MANY LINES A SORT WAS HANDED, the one count a running sort and the
 *  page it leaves both say: every line of `sources` but one only coming up. */
export const handedOf = (sources: ReadonlyArray<Listed>, today: string): number =>
  [...itemsOf(sources).values()].filter((item) => !comingUp(item.at, today)).length

export const lookupOf = (sources: ReadonlyArray<Listed>, today: string): Lookup => {
  const items = itemsOf(sources)
  return {
    item: (id) => items.get(id),
    waiting: (said) => sources.find((source) => source.said === said)?.items.length,
    today,
  }
}

/** The same lookup over the cell: the lines it carries, and each list's
 *  number of lines. */
export const cellLookupOf = (now: Pick<Now, "items" | "lists">, today: string): Lookup => {
  const items = new Map(now.items.map((item) => [item.id, item] as const))
  return {
    item: (id) => items.get(id),
    waiting: (said) => now.lists.find((list) => list.said === said)?.lines,
    today,
  }
}
