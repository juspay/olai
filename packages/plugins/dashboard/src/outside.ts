/**
 * THE READING FOR OUTSIDE PROGRAMS — what the plugin holds, as one JSON value
 * a status bar can draw: what is waiting on you, the dashboard the agent
 * composed over it, and how the sorting stands.
 *
 * One pure function over the browser's own value (`./wire.ts`'s `Now`), the
 * catalogue and the day. It starts no run, reads no source and changes
 * nothing: everything here is already in hand.
 *
 * EVERY WORD HERE IS A LINE'S OWN, as its source handed it in, beside the
 * agent's short reasons: a `Now` holds nothing else, so this value cannot
 * carry anything else either.
 *
 * `version` IS `2`. Within a version fields are only added, so a reader keeps
 * working; a widget kind it does not know it skips, which is why a new widget
 * is not a new version. Version 2 follows the page of the sorting agent: with
 * an agent picked, `needsYou` is the lines the widgets place and nothing else,
 * so a line waiting on your answer that the agent left out is counted in
 * `waiting` rather than listed.
 */
import { type Catalogue, reportOf, sentenceOf, type Tone } from "@olai/widgets"

import { frameOf } from "./frame.ts"
import { comingUp, itemsOf, lookupOf, runIdOf } from "./lookup.ts"
import type { Now } from "./wire.ts"

export const VERSION = 2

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
  /** When the sources were last read, or `null` before the first read. */
  readonly asOf: string | null
  /** The picked agent's name, or `null`. */
  readonly agent: string | null
  readonly sorting: boolean
  readonly paused: boolean
  /** `null` until an answer was accepted. */
  readonly sortedAt: string | null
  readonly failed: { readonly at: string; readonly said: string } | null
  readonly count: number
  readonly headline: string | null
  readonly needsYou: ReadonlyArray<OutsideLine>
  readonly widgets: ReadonlyArray<Readonly<Record<string, unknown>>>
  /** Per source, the lines not in `needsYou` (**Waiting on your answer** and
   *  **Also waiting**): `answers` of them wait on your answer, `new` arrived
   *  since the last sort. */
  readonly waiting: ReadonlyArray<{ readonly source: string; readonly count: number; readonly answers: number; readonly new: number }>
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
 * drawn for and when the sources were last read.
 *
 * `needsYou` is the page's own order. With an agent picked, it is the
 * widgets' lines, widget by widget, each line once, with the first reason
 * given for it, and every other line is counted in `waiting`. With none, the
 * page lists every line plainly whatever dashboard is stored: `needsYou` is
 * the lines a source holds shown, there are no widgets and no headline, every
 * other line is counted, and none is new, as nothing sorts. A line that is
 * only coming up is in neither, unless its source holds it shown: it is not
 * waiting on you today.
 */
export const outsideOf = (now: Now, catalogue: Catalogue, today: string, asOf: string | null): Outside => {
  const items = itemsOf(now.sources)
  const lookup = lookupOf(now.sources, today)
  const frame = frameOf(now, catalogue, today)
  // With no frame the page draws every line plainly under its own heading,
  // and the lines it holds shown are the ones waiting on your answer.
  const ids = frame === null
    ? [...items.values()].filter((item) => item.held === true).map((item) => item.id)
    : frame.shown.flatMap((widget) => widget.placed.map((one) => one.id))
  const known = new Set(now.sorted?.known ?? [])
  const isNew = (id: string): boolean => frame !== null && !known.has(id)
  const seen = new Set<string>()
  const order: Array<string> = []
  for (const id of ids) {
    if (seen.has(id)) continue
    seen.add(id)
    order.push(id)
  }
  const why = new Map<string, string>()
  for (const widget of frame?.shown ?? []) {
    for (const one of widget.placed) {
      if (one.why !== undefined && !why.has(one.id)) why.set(one.id, one.why)
    }
  }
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
  const headline = frame === null || now.sorted === null ? undefined : sentenceOf(catalogue, now.sorted.widgets, lookup)
  const value = {
    version: VERSION as typeof VERSION,
    asOf,
    agent: now.agent?.name ?? null,
    sorting: now.sorting !== null,
    paused: now.paused,
    sortedAt: now.sorted?.at ?? null,
    failed: now.failed,
    count: needsYou.length,
    headline: headline ?? null,
    needsYou,
    widgets,
    waiting: now.sources.flatMap((source) => {
      const left = source.items.filter((line) => !seen.has(runIdOf(source.key, line.id)))
      const answers = left.filter((line) => line.held === true).length
      const rest = left.filter((line) => line.held !== true && !comingUp(line.at, today))
      const fresh = rest.filter((line) => isNew(runIdOf(source.key, line.id))).length
      const count = answers + rest.length
      return count === 0 ? [] : [{ source: source.said, count, answers, new: fresh }]
    }),
  }
  return { ...value, revision: revisionOf(value) }
}
