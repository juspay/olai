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

export const runIdOf = (plugin: string, id: string): string => `${plugin}:${id}`

/** Every line as a kit item, by its run id, in the sources' order. */
export const itemsOf = (sources: ReadonlyArray<Source>): ReadonlyMap<string, WaitingItem> =>
  new Map(sources.flatMap((source) => source.items.map((line) => [runIdOf(source.plugin, line.id), {
    id: runIdOf(source.plugin, line.id),
    label: line.label,
    source: source.said,
    ...(line.detail === undefined ? {} : { detail: line.detail }),
    ...(line.href === undefined ? {} : { href: line.href }),
    ...(line.tone === undefined ? {} : { tone: line.tone }),
    ...(line.at === undefined ? {} : { at: line.at }),
    ...(line.held === undefined ? {} : { held: line.held }),
  }] as const)))

export const lookupOf = (sources: ReadonlyArray<Source>, today: string): Lookup => {
  const items = itemsOf(sources)
  return {
    item: (id) => items.get(id),
    waiting: (said) => sources.find((source) => source.said === said)?.items.length,
    today,
  }
}
