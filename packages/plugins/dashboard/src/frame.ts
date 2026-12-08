/**
 * THE FRAME AROUND A DASHBOARD — olai's own, never the agent's, and only
 * counts: with an agent picked, no line reaches the page except inside a
 * widget the agent sent. Per list it counts the lines its source holds shown
 * that no widget shows (**Waiting on your answer**), the lines the last sort
 * knew that no widget shows, and the lines it did not know (**Also
 * waiting**: `17 waiting, 3 new`).
 *
 * There is a frame only while an agent is picked: also while a first sort
 * runs and after it failed, as counts with no widget. With none the page
 * draws each list's own lines, whatever dashboard is stored, which comes back
 * with the next pick.
 *
 * A line that is only coming up is in no count: it is not waiting on you
 * today, which is the same rule the agent's own line counts by
 * (`./lookup.ts`'s `comingUp`). A list with a part of its own (the Agenda) is
 * drawn by its owner, and is in no count either.
 */
import { type Catalogue, placedOf, type Shown, shownOf } from "@olai/widgets"

import { comingUp, lookupOf, runIdOf } from "./lookup.ts"
import type { Now, Source } from "./wire.ts"

/** One list's counts, for a list with any: its key, heading and address, and
 *  numbers, never a line. */
export interface ListCount {
  readonly key: string
  readonly said: string
  readonly href?: string
  /** Lines the source holds shown that no widget shows: waiting on your answer. */
  readonly answers: number
  /** Where the answers' line opens: the one line's address when there is one
   *  line, else the list's, else nowhere. */
  readonly answersHref?: string
  /** Lines the last sort knew that no widget shows. */
  readonly waiting: number
  /** Lines the last sort did not know. */
  readonly fresh: number
}

export interface Frame {
  readonly shown: ReadonlyArray<Shown>
  readonly counts: ReadonlyArray<ListCount>
}

/** The frame, or `null` with no agent picked. `parted` says which lists a
 *  part of their own draws. */
export const frameOf = (now: Now, catalogue: Catalogue, today: string, parted: (key: string) => boolean = () => false): Frame | null => {
  if (now.agent === null) return null
  const shown = now.sorted === null ? [] : shownOf(catalogue, now.sorted.widgets, lookupOf(now.sources, today))
  const placed = new Set(placedOf(shown).map((one) => one.id))
  return { shown, counts: countsOf(now.sources, placed, new Set(now.sorted?.known ?? []), today, parted) }
}

/** THE ONE COUNT RULE, per list with any count: of the lines `placed` does
 *  not hold, the held ones are answers; the others, but for a coming-up one,
 *  wait when `known` holds them and are new when it does not. With `known`
 *  `null` nothing is new. */
export const countsOf = (
  sources: ReadonlyArray<Source>, placed: ReadonlySet<string>, known: ReadonlySet<string> | null, today: string,
  parted: (key: string) => boolean = () => false,
): ReadonlyArray<ListCount> =>
  sources.filter((source) => !parted(source.key)).flatMap((source): ReadonlyArray<ListCount> => {
    const left = source.items.filter((line) => !placed.has(runIdOf(source.key, line.id)))
    const held = left.filter((line) => line.held === true)
    const rest = left.filter((line) => line.held !== true && !comingUp(line.at, today))
    const waiting = known === null ? rest.length : rest.filter((line) => known.has(runIdOf(source.key, line.id))).length
    if (held.length + rest.length === 0) return []
    const answersHref = held.length === 1 ? held[0]!.href ?? source.href : source.href
    return [{
      key: source.key, said: source.said, ...(source.href === undefined ? {} : { href: source.href }),
      answers: held.length, ...(answersHref === undefined ? {} : { answersHref }), waiting, fresh: rest.length - waiting,
    }]
  })

/** The **Also waiting** line's words for one list: `17 waiting`,
 *  `17 waiting, 3 new` or `3 new`. */
export const alsoSaid = (count: Pick<ListCount, "waiting" | "fresh">): string =>
  [...(count.waiting > 0 ? [`${count.waiting} waiting`] : []), ...(count.fresh > 0 ? [`${count.fresh} new`] : [])].join(", ")
