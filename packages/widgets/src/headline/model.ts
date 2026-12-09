/** HEADLINE — the agent's sentence or two on top, large, with no box. At most
 *  one per dashboard. It places no item, so it stays until the next update. */
import { Schema } from "effect"

import { defineWidget } from "../kit.ts"
import { LENGTHS, refusalOf } from "../sentence.ts"

const Data = Schema.Struct({ text: Schema.String })

export const headline = defineWidget<{ readonly text: string }, typeof Data.Type, { readonly text: string }>({
  kind: "headline",
  title: "Headline",
  description: `A sentence or two that says what is going on, drawn large on top. Plain text, at most ${LENGTHS.sentence} characters, no address and no long number. At most one per page.`,
  input: Schema.Struct({ text: Schema.String }),
  data: Data,
  accept(input, _lookup, draft) {
    if (draft.some((stored) => stored.kind === headline.kind)) return { ok: false, refused: "This page already has its headline; send one at most." }
    const refused = refusalOf(input.text, LENGTHS.sentence, "headline")
    return refused === undefined ? { ok: true, data: { text: input.text } } : { ok: false, refused }
  },
  placed: () => [],
  view: (data) => ({ text: data.text }),
  report: (view) => ({ text: view.text }),
  sentence: (data) => data.text,
})
