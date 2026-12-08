/**
 * THE NOW PLUGIN'S SURFACE — what a browser tab reads, and the three things it
 * may ask.
 *
 * One cell, `now`: how the sorting agent stands — which agent, whether a sort
 * is running or a press is reading its lists, the last dashboard it composed
 * and the last failure — and of what is waiting only the lines that dashboard
 * places and each list's counts. No line no widget places, and no line's body,
 * is ever in it. Three procedures: pick an agent, refresh, and a page saying
 * it is open on a day.
 */
import { defineSurface } from "@kolu/surface/define"
import { Stored } from "@olai/widgets"
import { Schema } from "effect"

export { name } from "./index.ts"

export const Tone = Schema.Literals(["alarm", "notice", "quiet"])

/** One line, as its list handed it in. */
export const Line = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  detail: Schema.optionalKey(Schema.String),
  href: Schema.optionalKey(Schema.String),
  tone: Schema.optionalKey(Tone),
  at: Schema.optionalKey(Schema.String),
})
export type Line = typeof Line.Type

/** One line a widget places, as the widget kit reads it: its run id
 *  (`<list>:<id>`), its words, and the heading of the list it is in. */
export const PlacedLine = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  source: Schema.String,
  detail: Schema.optionalKey(Schema.String),
  href: Schema.optionalKey(Schema.String),
  tone: Schema.optionalKey(Tone),
  at: Schema.optionalKey(Schema.String),
})
export type PlacedLine = typeof PlacedLine.Type

/** One list's counts: its identity (the plugin's name, or `<plugin>.<list>`
 *  for a named list), its heading and address, how many lines it holds, how
 *  many the last sort knew that no widget shows, and how many it did not
 *  know. Numbers, never a line. */
export const ListCount = Schema.Struct({
  key: Schema.String,
  said: Schema.String,
  href: Schema.optionalKey(Schema.String),
  lines: Schema.Number,
  waiting: Schema.Number,
  fresh: Schema.Number,
})
export type ListCount = typeof ListCount.Type

/** The last dashboard the agent composed: the widgets, when, and how many
 *  lines it was handed (`./lookup.ts`'s `handedOf`). Which lines those were
 *  is the server's alone: no reader is sent a line no widget places. */
export const Sorted = Schema.Struct({
  widgets: Schema.Array(Stored),
  at: Schema.String,
  count: Schema.Number,
})
export type Sorted = typeof Sorted.Type

export const Now = Schema.Struct({
  /** Moves on every change, so a page can take the value whole rather than
   *  read every field of it in one place. */
  version: Schema.Number,
  /** The lines the stored dashboard places, read off the latest looks; a
   *  placed line no list holds now is absent. */
  items: Schema.Array(PlacedLine),
  /** Every list Now holds, in the door's order, with its counts. */
  lists: Schema.Array(ListCount),
  /** Since when a press has been waiting for its lists, or `null`. */
  reading: Schema.NullOr(Schema.String),
  /** The agents this olai can start, best first; empty with chat off. */
  engines: Schema.Array(Schema.Struct({ id: Schema.String, name: Schema.String })),
  /** The picked agent, or `null`. */
  agent: Schema.NullOr(Schema.Struct({ engine: Schema.String, name: Schema.String })),
  /** A sort is running: since when, and how many lines it was handed,
   *  counted as its finished sort's `count` will be. */
  sorting: Schema.NullOr(Schema.Struct({ at: Schema.String, count: Schema.Number })),
  sorted: Schema.NullOr(Sorted),
  failed: Schema.NullOr(Schema.Struct({ at: Schema.String, said: Schema.String })),
  /** The `every` setting as written. */
  every: Schema.String,
  /** No Now page was opened in the last day, so the timer starts no sort. */
  paused: Schema.Boolean,
})
export type Now = typeof Now.Type

export const NOTHING_READ: Now = {
  version: 0,
  items: [], lists: [], reading: null, engines: [], agent: null, sorting: null, sorted: null, failed: null, every: "15m", paused: false,
}

export const Refused = Schema.Struct({ refused: Schema.NullOr(Schema.String) })

export const surface = defineSurface({
  cells: {
    now: { schema: Now, default: NOTHING_READ, verbs: ["get"] },
  },
  procedures: {
    agent: {
      /** Pick the agent that sorts the page, and start its first sort.
       *  `press` is the one press this call is, minted by the page once and
       *  sent again when a replaced connection cut the call: a press already
       *  taken is answered with its own answer, and starts nothing. */
      pick: { input: Schema.Struct({ engine: Schema.String, press: Schema.String }), output: Refused },
      /** Sort now, skipping the interval and the pause; `press` as for `pick`. */
      refresh: { input: Schema.Struct({ press: Schema.String }), output: Refused },
    },
    page: {
      /** A Now page is open, drawn for `day` (`YYYY-MM-DD`). */
      opened: { input: Schema.Struct({ day: Schema.String }), output: Schema.Struct({}) },
    },
  },
})

/** The browser's alone. */
export const faces = {
  browser: {
    now: "resource",
    "agent.pick": "tool",
    "agent.refresh": "tool",
    "page.opened": "tool",
  },
} as const
