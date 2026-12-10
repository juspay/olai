/** TIMELINE — items on one line of time, each where its own `at` puts it:
 *  what has gone above now, today around it, and what is coming below. One to
 *  twelve items, each with a time. */
import { Schema } from "effect"

import { type Item, defineWidget } from "../kit.ts"
import { countRefusal, idsRefusal } from "../ids.ts"
import { LENGTHS, refusalOf } from "../sentence.ts"
import { lineOfTime, type TimeLine } from "./spine.ts"

const Data = Schema.Struct({ title: Schema.optionalKey(Schema.String), ids: Schema.Array(Schema.String) })
export interface TimelineView {
  readonly title?: string
  /** The day the line is read from. */
  readonly today: string
  /** The line as it is drawn: every day with its bands, silences, rows and pills. */
  readonly line: TimeLine
}

export const TIMELINE_MOST = 12

export const timeline = defineWidget<typeof Data.Type, typeof Data.Type, TimelineView>({
  kind: "timeline",
  seat: "side",
  title: "Timeline",
  description: `Items laid out by when they are, on one line of time with now marked on it, under an optional title (at most ${LENGTHS.title} characters). One to ${TIMELINE_MOST} ids, each of an item that has a time.`,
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
    return { ...(data.title === undefined ? {} : { title: data.title }), today: lookup.today, line: lineOfTime(items, lookup.today) }
  },
})
