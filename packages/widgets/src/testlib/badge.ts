/** A SIXTH WIDGET, for the kit's own tests only: one item, by id, with a
 *  sentence of the agent's beside it. It exists to show a widget is one
 *  directory's worth of code handed to the generic parts, with nothing else
 *  to change. */
import { Schema } from "effect"

import { type Item, defineWidget } from "../kit.ts"
import { idsRefusal } from "../ids.ts"
import { LENGTHS, refusalOf } from "../sentence.ts"
import { defineDrawing } from "../solid/drawn.ts"

const Data = Schema.Struct({ id: Schema.String, said: Schema.optionalKey(Schema.String) })

export const badge = defineWidget<typeof Data.Type, typeof Data.Type, { readonly item: Item }>({
  kind: "badge",
  title: "Badge",
  description: "One item, by id, with the page's sentence beside it.",
  input: Data,
  data: Data,
  accept(input, lookup) {
    const refused = idsRefusal([input.id], lookup) ?? (input.said === undefined ? undefined : refusalOf(input.said, LENGTHS.sentence, "badge"))
    return refused === undefined ? { ok: true, data: input } : { ok: false, refused }
  },
  placed: (data) => [{ id: data.id }],
  view(data, lookup) {
    const item = lookup.item(data.id)
    return item === undefined ? undefined : { item }
  },
  report: (data, _lookup, place) => ({ items: [place(data.id)] }),
  sentence: (data) => data.said,
})

export const drawnBadge = defineDrawing<{ readonly item: Item }>("badge", (props) => props.view.item.label)
