/** FOCUS — one item drawn large: its label, detail, source and link, and the
 *  agent's reason under it. At most two per dashboard. */
import { Schema } from "effect"

import { type Item, defineWidget } from "../kit.ts"
import { idsRefusal } from "../ids.ts"
import { LENGTHS, refusalOf } from "../sentence.ts"

const Data = Schema.Struct({ id: Schema.String, why: Schema.String })
export interface FocusView {
  readonly item: Item
  readonly why: string
  /** `First` or `Then`, from which of its kind this is. */
  readonly cap: "First" | "Then"
}

export const FOCUS_MOST = 2

export const focus = defineWidget<typeof Data.Type, typeof Data.Type, FocusView>({
  kind: "focus",
  title: "Focus",
  description: `One item drawn large, with your reason under it: what to do first. Takes the item's id and why (plain text, at most ${LENGTHS.why} characters). At most ${FOCUS_MOST} per page.`,
  input: Schema.Struct({ id: Schema.String, why: Schema.String }),
  data: Data,
  accept(input, lookup, draft) {
    if (draft.filter((stored) => stored.kind === focus.kind).length >= FOCUS_MOST) {
      return { ok: false, refused: `A page holds at most ${FOCUS_MOST} focus widgets; send no more.` }
    }
    const refused = idsRefusal([input.id], lookup) ?? refusalOf(input.why, LENGTHS.why, "reason")
    return refused === undefined ? { ok: true, data: { id: input.id, why: input.why } } : { ok: false, refused }
  },
  placed: (data) => [{ id: data.id, why: data.why }],
  view(data, lookup, nth) {
    const item = lookup.item(data.id)
    return item === undefined ? undefined : { item, why: data.why, cap: nth === 1 ? "First" : "Then" }
  },
})
