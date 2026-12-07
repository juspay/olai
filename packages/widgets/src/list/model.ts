/** LIST — a titled box of items' lines, each with the agent's reason under it.
 *  One to eight items. */
import { Schema } from "effect"

import { type Item, defineWidget } from "../kit.ts"
import { countRefusal, idsRefusal } from "../ids.ts"
import { LENGTHS, refusalOf } from "../sentence.ts"

const Entry = Schema.Struct({ id: Schema.String, why: Schema.optionalKey(Schema.String) })
const Data = Schema.Struct({ title: Schema.optionalKey(Schema.String), items: Schema.Array(Entry) })
export interface ListView {
  readonly title?: string
  readonly lines: ReadonlyArray<{ readonly item: Item; readonly why?: string }>
}

export const LIST_MOST = 8

export const list = defineWidget<typeof Data.Type, typeof Data.Type, ListView>({
  kind: "list",
  title: "List",
  description: `A box of items that belong together, under an optional title (at most ${LENGTHS.title} characters), each with an optional reason (at most ${LENGTHS.why}). One to ${LIST_MOST} items, by id.`,
  input: Data,
  data: Data,
  accept(input, lookup) {
    const refused = countRefusal(input.items.length, 1, LIST_MOST, "items")
      ?? (input.title === undefined ? undefined : refusalOf(input.title, LENGTHS.title, "title"))
      ?? idsRefusal(input.items.map((one) => one.id), lookup)
      ?? input.items.map((one) => one.why === undefined ? undefined : refusalOf(one.why, LENGTHS.why, "reason")).find((one) => one !== undefined)
    return refused === undefined ? { ok: true, data: input } : { ok: false, refused }
  },
  placed: (data) => data.items,
  view(data, lookup) {
    const lines = data.items.flatMap((one) => {
      const item = lookup.item(one.id)
      return item === undefined ? [] : [{ item, ...(one.why === undefined ? {} : { why: one.why }) }]
    })
    return lines.length === 0 ? undefined : { ...(data.title === undefined ? {} : { title: data.title }), lines }
  },
  report: (data, lookup, place) => ({
    ...(data.title === undefined ? {} : { title: data.title }),
    items: data.items.filter((one) => lookup.item(one.id) !== undefined).map((one) => place(one.id)),
  }),
})
