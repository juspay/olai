/**
 * THE NOW PLUGIN'S SURFACE — what a browser tab reads, and the three things it
 * may ask.
 *
 * One cell, `now`: every source the `Attention` door holds, in its order, each
 * with at most fifty of its items, and how the sorting agent stands — which agent, whether a sort is
 * running, the last dashboard it composed and the last failure. Three
 * procedures: pick an agent, refresh, and a page saying it is open on a day.
 */
import { defineSurface } from "@kolu/surface/define"
import { Stored } from "@olai/widgets"
import { Schema } from "effect"

export { name } from "./index.ts"

export const Tone = Schema.Literals(["alarm", "notice", "quiet"])

/** One line, as a browser sees it. */
export const Line = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  detail: Schema.optionalKey(Schema.String),
  href: Schema.optionalKey(Schema.String),
  tone: Schema.optionalKey(Tone),
  at: Schema.optionalKey(Schema.String),
  held: Schema.optionalKey(Schema.Boolean),
})
export type Line = typeof Line.Type

/** One source: who owns it, its identity (the plugin's name, or
 *  `<plugin>.<list>` for a named list), its heading, where its whole list is,
 *  and its lines. */
export const Source = Schema.Struct({
  plugin: Schema.String,
  key: Schema.String,
  said: Schema.String,
  href: Schema.optionalKey(Schema.String),
  items: Schema.Array(Line),
  rest: Schema.optionalKey(Schema.String),
})
export type Source = typeof Source.Type

/** The last dashboard the agent composed: the widgets, when, and which lines
 *  it was shown (each as `<plugin>:<id>`). */
export const Sorted = Schema.Struct({
  widgets: Schema.Array(Stored),
  at: Schema.String,
  known: Schema.Array(Schema.String),
  count: Schema.Number,
})
export type Sorted = typeof Sorted.Type

export const Now = Schema.Struct({
  /** Moves on every change, so a page can take the value whole rather than
   *  read every field of it in one place. */
  version: Schema.Number,
  /** `false` until the sources were read once. */
  read: Schema.Boolean,
  sources: Schema.Array(Source),
  /** The agents this olai can start, best first; empty with chat off. */
  engines: Schema.Array(Schema.Struct({ id: Schema.String, name: Schema.String })),
  /** The picked agent, or `null`. */
  agent: Schema.NullOr(Schema.Struct({ engine: Schema.String, name: Schema.String })),
  /** A sort is running, and since when. */
  sorting: Schema.NullOr(Schema.String),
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
  read: false, sources: [], engines: [], agent: null, sorting: null, sorted: null, failed: null, every: "15m", paused: false,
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
