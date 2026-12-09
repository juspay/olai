/**
 * THE READING FOR OUTSIDE PROGRAMS — what the plugin holds, as one JSON value
 * a status bar can draw: what is waiting on you, the dashboard the agent
 * composed over it, and how the updating stands.
 *
 * One pure function over the server's own value (`./wire.ts`'s `Now`, which
 * the updater makes), the catalogue and the day. It starts no run, reads no
 * list and changes nothing: everything here is already in hand.
 *
 * EVERY WORD HERE IS A LINE'S OWN, as its list handed it in, beside the
 * agent's short reasons: a `Now` holds no other words, and of the lines only
 * those a widget places, so this value cannot carry anything else either.
 *
 * `version` IS `4`. Within a version fields are only added, so a reader keeps
 * working; a widget kind it does not know it skips, which is why a new widget
 * is not a new version. Version 3 has no line waiting on your answer, so
 * `waiting` has no `answers`. Version 4 renamed `updating` and `updatedAt` to
 * `updating` and `updatedAt`. With no agent picked `needsYou`, `widgets` and
 * `waiting` are empty and `asOf` is `null`: Now holds no list then.
 */
import { type Catalogue, placedOf, reportOf, sentenceOf, type Tone } from "@olai/widgets"

import { frameOf } from "./frame.ts"
import { cellLookupOf } from "./lookup.ts"
import type { Now } from "./wire.ts"

export const VERSION = 4

/** One line of {@link Outside.needsYou} — the host's words, and the agent's
 *  reason where it gave one. */
export interface OutsideLine {
  /** The list it came from, as a reader sees it (`Agenda`). */
  readonly source: string
  readonly label: string
  readonly detail?: string
  /** The agent's reason, where a widget placing this line gave one. */
  readonly why?: string
  readonly href?: string
  readonly tone?: Tone
  readonly at?: string
}

export interface Outside {
  readonly version: typeof VERSION
  /** Moves whenever any other field does, and only then. */
  readonly revision: number
  /** The oldest time a list Now holds was read, or `null` with none held. */
  readonly asOf: string | null
  /** The picked agent's name, or `null`. */
  readonly agent: string | null
  readonly updating: boolean
  readonly paused: boolean
  /** `null` until an answer was accepted. */
  readonly updatedAt: string | null
  readonly failed: { readonly at: string; readonly said: string } | null
  readonly count: number
  readonly headline: string | null
  readonly needsYou: ReadonlyArray<OutsideLine>
  readonly widgets: ReadonlyArray<Readonly<Record<string, unknown>>>
  /** Per source, the lines not in `needsYou` (**Also waiting**): how many
   *  there are, and how many arrived since the last update. */
  readonly waiting: ReadonlyArray<{ readonly source: string; readonly count: number; readonly new: number }>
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
 * each line once, with the first reason given for it, and every other line is
 * counted in `waiting`. A line that is only coming up is in no count: it is
 * not waiting on you today.
 */
export const outsideOf = (now: Now, catalogue: Catalogue, today: string, asOf: string | null): Outside => {
  const items = new Map(now.items.map((item) => [item.id, item] as const))
  const frame = frameOf(now, catalogue, today)
  const placed = frame === null ? [] : placedOf(frame.shown)
  const order = placed.map((one) => one.id)
  const why = new Map(placed.flatMap((one) => one.why === undefined ? [] : [[one.id, one.why] as const]))
  const counts = frame?.counts ?? []
  const needsYou = order.flatMap((id) => {
    const item = items.get(id)
    if (item === undefined) return []
    const reason = why.get(id)
    return [{
      source: item.source,
      label: item.label,
      ...(item.detail === undefined ? {} : { detail: item.detail }),
      ...(reason === undefined ? {} : { why: reason }),
      ...(item.href === undefined ? {} : { href: item.href }),
      ...(item.tone === undefined ? {} : { tone: item.tone }),
      ...(item.at === undefined ? {} : { at: item.at }),
    } satisfies OutsideLine]
  })
  const place = (id: string): number => order.indexOf(id)
  const widgets = reportOf(catalogue, frame?.shown ?? [], place)
  const headline = frame === null || now.updated === null ? undefined : sentenceOf(catalogue, now.updated.widgets, cellLookupOf(now, today))
  const value = {
    version: VERSION as typeof VERSION,
    asOf: now.agent === null ? null : asOf,
    agent: now.agent?.name ?? null,
    updating: now.updating !== null,
    paused: now.paused,
    updatedAt: now.updated?.at ?? null,
    failed: now.failed,
    count: needsYou.length,
    headline: headline ?? null,
    needsYou,
    widgets,
    waiting: counts.map((one) => ({ source: one.said, count: one.waiting + one.fresh, new: one.fresh })),
  }
  return { ...value, revision: revisionOf(value) }
}
