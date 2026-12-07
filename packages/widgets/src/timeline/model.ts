/** TIMELINE — items in time order along a spine, grouped Earlier, Today and
 *  Later, each with the time the host holds for it. One to twelve items, each
 *  with a time. */
import { Schema } from "effect"

import { type Item, defineWidget } from "../kit.ts"
import { countRefusal, idsRefusal } from "../ids.ts"
import { LENGTHS, refusalOf } from "../sentence.ts"

const Data = Schema.Struct({ title: Schema.optionalKey(Schema.String), ids: Schema.Array(Schema.String) })
export type When = "Earlier" | "Today" | "Later"
export interface TimelineView {
  readonly title?: string
  /** The day the groups are counted from. */
  readonly today: string
  readonly groups: ReadonlyArray<{ readonly when: When; readonly items: ReadonlyArray<Item> }>
}

export const TIMELINE_MOST = 12
const WHENS: ReadonlyArray<When> = ["Earlier", "Today", "Later"]

const pad = (n: number): string => String(n).padStart(2, "0")
/** The day a time falls on, in the zone it is drawn in. */
export const dayOfTime = (at: string): string => {
  if (!at.includes("T")) return at.slice(0, 10)
  const date = new Date(at)
  return Number.isNaN(date.getTime()) ? at.slice(0, 10) : `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export const timeline = defineWidget<typeof Data.Type, typeof Data.Type, TimelineView>({
  kind: "timeline",
  title: "Timeline",
  description: `Items laid out by when they are, grouped Earlier, Today and Later, under an optional title (at most ${LENGTHS.title} characters). One to ${TIMELINE_MOST} ids, each of an item that has a time.`,
  input: Data,
  data: Data,
  accept(input, lookup) {
    const refused = countRefusal(input.ids.length, 1, TIMELINE_MOST, "items")
      ?? (input.title === undefined ? undefined : refusalOf(input.title, LENGTHS.title, "title"))
      ?? idsRefusal(input.ids, lookup)
      ?? input.ids.filter((id) => lookup.item(id)?.at === undefined).map((id) => `The item ${JSON.stringify(id)} has no time, so it cannot go on a timeline.`)[0]
    return refused === undefined ? { ok: true, data: input } : { ok: false, refused }
  },
  placed: (data) => data.ids.map((id) => ({ id })),
  view(data, lookup) {
    const items = data.ids.flatMap((id) => {
      const item = lookup.item(id)
      return item?.at === undefined ? [] : [item]
    }).sort((a, b) => (a.at! < b.at! ? -1 : a.at! > b.at! ? 1 : 0))
    if (items.length === 0) return undefined
    const whenOf = (item: Item): When => {
      const day = dayOfTime(item.at!)
      return day < lookup.today ? "Earlier" : day > lookup.today ? "Later" : "Today"
    }
    const groups = WHENS.map((when) => ({ when, items: items.filter((item) => whenOf(item) === when) })).filter((group) => group.items.length > 0)
    return { ...(data.title === undefined ? {} : { title: data.title }), today: lookup.today, groups }
  },
  report: (data, lookup, place) => ({
    ...(data.title === undefined ? {} : { title: data.title }),
    items: data.ids.filter((id) => lookup.item(id)?.at !== undefined).map(place),
  }),
})
