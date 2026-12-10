/**
 * THE READING FOR OUTSIDE PROGRAMS — what the plugin holds, as one JSON value
 * a status bar can draw: the page as it is drawn, the lines it places, what
 * else waits, and how its updates stand.
 *
 * One pure function over the server's own value (`./wire.ts`'s `Now`, which
 * the updater makes), the catalogue and the day. It starts no run, reads no
 * list and changes nothing: everything here is already in hand.
 *
 * THE WIDGETS ARE THE PAGE'S OWN VALUES (`shownOf`), never a second, thinner
 * description of them: a reader gets the day's hours, the timeline's days, a
 * tile's tone and each widget's own reasons because the page draws exactly
 * that. A test pins their shape, so a change a renderer cannot see is seen.
 *
 * `version` IS `5`. A reader skips a widget kind it does not know, so a new
 * widget is not a new version; a field removed or changed in meaning is.
 * Version 5 sends the page's own widgets, moves `updating` and `updated` to
 * objects, gives each `waiting` entry its `key`, `href`, `waiting`, `new` and
 * `said`, gives `needsYou` bare items with no `why` (reasons sit with the
 * widget that placed them), and adds `today`, `state`, `every` and `nothing`.
 * With no agent picked `needsYou`, `widgets` and `waiting` are empty and
 * `asOf` is `null`: Now holds no list then.
 */
import { type Catalogue, type Item, placedOf, sentenceOf, type Shown } from "@olai/widgets"

import { alsoSaid, frameOf } from "./frame.ts"
import { linkOf } from "./lines.ts"
import { cellLookupOf } from "./lookup.ts"
import { type State, stateOf } from "./state.ts"
import type { Now } from "./wire.ts"

export const VERSION = 5

/** One line of **Also waiting**. */
export interface OutsideCount {
  readonly key: string
  /** The list's heading. */
  readonly source: string
  readonly href?: string
  /** Lines the last update knew that no widget shows. */
  readonly waiting: number
  /** Lines it did not know. */
  readonly new: number
  /** The page's own words: `17 waiting, 3 new`. */
  readonly said: string
}

/** One list as the read names it. */
export interface ListRef {
  readonly key: string
  readonly source: string
  readonly href?: string
}

/** One list's own part as the read hands it on. */
export interface OutsidePart extends ListRef {
  readonly view: Readonly<Record<string, unknown>>
}

/** One list's own part, handed in by its owner as the page draws it. */
export interface Whole extends ListRef {
  readonly view: Readonly<Record<string, unknown>> | undefined
}

export interface Outside {
  readonly version: typeof VERSION
  /** Moves whenever any other field does, and only then. */
  readonly revision: number
  /** The day the page is drawn for, `YYYY-MM-DD`. */
  readonly today: string
  /** The oldest time a list Now holds was read, or `null` with none held. */
  readonly asOf: string | null
  /** The picked agent's name, or `null`. */
  readonly agent: string | null
  /** The line under the heading, as the page draws it. */
  readonly state: State
  /** The update running now, or `null`. */
  readonly updating: { readonly at: string; readonly count: number } | null
  /** The last accepted update, or `null`. */
  readonly updated: { readonly at: string; readonly count: number } | null
  readonly failed: { readonly at: string; readonly said: string } | null
  /** The `every` setting as written. */
  readonly every: string
  readonly paused: boolean
  readonly headline: string | null
  readonly count: number
  /** Every line the widgets place, once, in page order: the list's own words only. */
  readonly needsYou: ReadonlyArray<Item>
  /** The page's widgets, the very values it draws (`shownOf`). */
  readonly widgets: ReadonlyArray<Shown>
  readonly waiting: ReadonlyArray<OutsideCount>
  /** The lists whose owners draw a part of their own on the page, as handed in,
   *  in their owners' order; a list appears here instead of in `waiting`. */
  readonly parts: ReadonlyArray<OutsidePart>
  /** The page says `Nothing needs you right now.` */
  readonly nothing: boolean
}

/** FNV-1a over the value's own JSON, as a 32-bit number.
 *
 *  `revision` IS A FUNCTION OF THE VALUE rather than a counter the server
 *  bumps, so it cannot drift from what the same answer says: two readings that
 *  differ nowhere else carry the same number, and any change in any field
 *  changes it, and it survives a restart, so a bar comparing across one sees
 *  no change where there was none. */
const revisionOf = (value: Omit<Outside, "revision">): number => {
  const said = JSON.stringify(value)
  let hash = 0x811c9dc5
  for (let index = 0; index < said.length; index++) {
    hash ^= said.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/**
 * THE READING, over a `Now`, the catalogue it was composed from, the day it is
 * drawn for and the oldest time a held list was read.
 *
 * `needsYou` is the page's own order: the widgets' lines, widget by widget,
 * each line once, and every other line is counted in `waiting`. A line that is
 * only coming up is in no count: it is not waiting on you today.
 */
export const outsideOf = (now: Now, catalogue: Catalogue, today: string, asOf: string | null, parts: ReadonlyArray<Whole>): Outside => {
  const items = new Map(now.items.map((item) => [item.id, item] as const))
  const frame = frameOf(now, catalogue, today, (key) => parts.some((one) => one.key === key))
  const shown = frame?.shown ?? []
  const needsYou = placedOf(shown).flatMap((id) => {
    const item = items.get(id)
    return item === undefined ? [] : [item]
  })
  const headline = frame === null || now.updated === null ? undefined : sentenceOf(catalogue, now.updated.widgets, cellLookupOf(now, today))
  const value = {
    version: VERSION as typeof VERSION,
    today,
    asOf: now.agent === null ? null : asOf,
    agent: now.agent?.name ?? null,
    state: stateOf(now),
    updating: now.updating,
    updated: now.updated === null ? null : { at: now.updated.at, count: now.updated.count },
    failed: now.failed,
    every: now.every,
    paused: now.paused,
    headline: headline ?? null,
    count: needsYou.length,
    needsYou,
    widgets: shown,
    waiting: (frame?.counts ?? []).map((one) => ({
      key: one.key,
      source: one.said,
      ...(one.href === undefined ? {} : { href: one.href }),
      waiting: one.waiting,
      new: one.fresh,
      said: alsoSaid(one),
    })),
    parts: parts.flatMap((one): ReadonlyArray<OutsidePart> => one.view === undefined ? [] : [{
      key: one.key,
      source: one.source,
      ...linkOf(one.href),
      view: one.view,
    }]),
    nothing: frame?.nothing ?? false,
  }
  return { ...value, revision: revisionOf(value) }
}
