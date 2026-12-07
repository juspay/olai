/**
 * THE NOW PLUGIN'S SURFACE — what a browser tab reads of what is waiting.
 *
 * One cell, `waiting`: every source the `Attention` door holds, in its order,
 * each with at most fifty of its items. An item's `body` is never on it: a body
 * is for the sorting agent alone, and this schema has no field to carry one.
 */
import { defineSurface } from "@kolu/surface/define"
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

/** One source: its heading, where its whole list is, and its lines. */
export const Source = Schema.Struct({
  plugin: Schema.String,
  said: Schema.String,
  href: Schema.optionalKey(Schema.String),
  items: Schema.Array(Line),
  rest: Schema.optionalKey(Schema.String),
})
export type Source = typeof Source.Type

export const Waiting = Schema.Struct({
  /** `false` until the sources were read once. */
  read: Schema.Boolean,
  sources: Schema.Array(Source),
})
export type Waiting = typeof Waiting.Type

export const NOTHING_READ: Waiting = { read: false, sources: [] }

export const surface = defineSurface({
  cells: {
    waiting: {
      schema: Waiting,
      default: NOTHING_READ,
      verbs: ["get"],
    },
  },
})

/** The browser's alone: what is waiting is drawn for a person. */
export const faces = {
  browser: {
    waiting: "resource",
  },
} as const
