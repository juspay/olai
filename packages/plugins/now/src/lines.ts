/**
 * WHAT A LIST'S READING BECOMES IN NOW — every rule about a line that can be
 * stated without a browser, so each has a unit test (`./lines.test.ts`).
 */
import { stampOf } from "@olai/format"
import type { AttentionItem, AttentionReading } from "@olai/plugin-api/services"

import type { Line } from "./wire.ts"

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

/** A line as the plugin read it: its words and, for the updating agent alone,
 *  the item's body. Only the agent's message reads `body` (`./message.ts`);
 *  the cell carries only the lines a widget places, with no body
 *  (`./frame.ts`'s `cellOf`). */
export type ReadLine = Line & { readonly body?: string }
/** One list as Now holds it: who owns it, its identity (the plugin's name, or
 *  `<plugin>.<list>`), its heading, where its whole list is, and its lines. */
export interface ReadSource {
  readonly plugin: string
  readonly key: string
  readonly said: string
  readonly href?: string
  readonly items: ReadonlyArray<ReadLine>
}

/** A line's link, where the page would make one: an address no line opens is
 *  text, and nothing is written for it. */
export const linkOf = (href: string | undefined): { readonly href?: string } =>
  href === undefined || openingOf(href) === null ? {} : { href }

/** An item as it was read. A link is kept only where the page would make
 *  one: an address no line opens is text. */
export const lineOf = (item: AttentionItem): ReadLine => ({
  id: item.id,
  label: item.label,
  ...(item.detail === undefined ? {} : { detail: item.detail }),
  ...linkOf(item.href),
  ...(item.tone === undefined ? {} : { tone: item.tone }),
  ...(item.at === undefined ? {} : { at: atOf(item.at) }),
  ...(item.body === undefined ? {} : { body: item.body }),
})

/** One source's reading as it was read: its first fifty items, and its own
 *  address only where the page would make a link of it. */
export const sourceOf = (
  entry: { readonly plugin: string; readonly key: string; readonly said: string; readonly href?: string },
  reading: AttentionReading,
): ReadSource => ({
  plugin: entry.plugin,
  key: entry.key,
  said: entry.said,
  ...linkOf(entry.href),
  items: reading.items.slice(0, READ_CAP).map(lineOf),
})

