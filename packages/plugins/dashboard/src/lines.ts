/**
 * WHAT A SOURCE'S READING BECOMES ON THE PAGE — every rule about a line that
 * can be stated without a browser, so each has a unit test (`./lines.test.ts`).
 */
import { stampOf } from "@olai/format"
import type { AttentionItem, AttentionReading } from "@olai/plugin-api/services"

import { PLAIN_CAP } from "./index.ts"
import type { Line, Source } from "./wire.ts"

/** How many of a source's items the plugin reads. */
export const READ_CAP = 50

/** A line's time in the one vocabulary the page, the widget kit and the
 *  agent's message all read: a bare day as its source wrote it, an instant as
 *  this machine's local stamp with its offset, and text no date can be read
 *  from as it came. */
const atOf = (at: string): string => {
  if (!at.includes("T")) return at
  const taken = new Date(at)
  return Number.isNaN(taken.getTime()) ? at : stampOf(taken)
}

/** A line as the plugin read it: the page's line and, for the sorting agent
 *  alone, the item's body. Only the agent's message reads `body`
 *  (`./message.ts`); {@link drawnOf} is what everyone else is handed. */
export type ReadLine = Line & { readonly body?: string }
export type ReadSource = Omit<Source, "items"> & { readonly items: ReadonlyArray<ReadLine> }

/** An item as it was read. */
export const lineOf = (item: AttentionItem): ReadLine => ({
  id: item.id,
  label: item.label,
  ...(item.detail === undefined ? {} : { detail: item.detail }),
  ...(item.href === undefined ? {} : { href: item.href }),
  ...(item.tone === undefined ? {} : { tone: item.tone }),
  ...(item.at === undefined ? {} : { at: atOf(item.at) }),
  ...(item.held === undefined ? {} : { held: item.held }),
  ...(item.body === undefined ? {} : { body: item.body }),
})

/** One source's reading as it was read: its first fifty items. */
export const sourceOf = (
  entry: { readonly plugin: string; readonly key: string; readonly said: string; readonly href?: string },
  reading: AttentionReading,
): ReadSource => ({
  plugin: entry.plugin,
  key: entry.key,
  said: entry.said,
  ...(entry.href === undefined ? {} : { href: entry.href }),
  items: reading.items.slice(0, READ_CAP).map(lineOf),
  ...(reading.rest === undefined ? {} : { rest: reading.rest }),
})

/** A source as the page and every outside reader receive it: the same lines
 *  with no body. A source none of whose lines has one is handed on as it is. */
export const drawnOf = (source: ReadSource): Source =>
  source.items.every((line) => line.body === undefined)
    ? source
    : { ...source, items: source.items.map(({ body: _body, ...line }) => line) }

/** A plain list: the first five lines, then the source's own last line, else
 *  how many more there are, else nothing. */
export const plainOf = (source: Source): { readonly shown: ReadonlyArray<Line>; readonly last: string | undefined } => {
  const more = source.items.length - PLAIN_CAP
  return {
    shown: source.items.slice(0, PLAIN_CAP),
    last: source.rest ?? (more > 0 ? `${more} more` : undefined),
  }
}

/**
 * HOW A LINE OPENS. An olai address (`/…`) opens inside olai like any link;
 * an `https://` address opens a new browser tab; anything else is text with no
 * link. `//host` and `/\host` start with a slash and are another site, so they
 * are text too.
 */
export type Opening =
  | { readonly kind: "inside"; readonly href: string }
  | { readonly kind: "outside"; readonly href: string }
  | null
export const openingOf = (href: string | undefined): Opening => {
  if (href === undefined) return null
  if (href.startsWith("/") && !href.startsWith("//") && !href.startsWith("/\\")) return { kind: "inside", href }
  if (/^https:\/\/[^/\\]/.test(href)) return { kind: "outside", href }
  return null
}
