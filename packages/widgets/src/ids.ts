/** The checks every widget that places items makes of the ids it was sent. */
import type { Lookup } from "./kit.ts"

/** Why these ids are refused, or `undefined` when each names an item and none
 *  repeats. */
export const idsRefusal = (ids: ReadonlyArray<string>, lookup: Lookup): string | undefined => {
  const seen = new Set<string>()
  for (const id of ids) {
    if (lookup.item(id) === undefined) return `There is no item ${JSON.stringify(id)} in this run; use the ids the message gave.`
    if (seen.has(id)) return `The item ${JSON.stringify(id)} is in this widget twice; place it once.`
    seen.add(id)
  }
  return undefined
}

/** Why a count is refused, or `undefined` when it is within its bounds. */
export const countRefusal = (count: number, least: number, most: number, what: string): string | undefined =>
  count < least ? `This widget needs at least ${least} ${what}.`
    : count > most ? `This widget holds at most ${most} ${what}; send fewer.`
    : undefined
