/**
 * THE STANDING PLUGIN'S SERVER HALF — for now, the four words it teaches the
 * vault (`./kinds.ts`), for as long as it is loaded.
 */
import { definePlugin, Kinds } from "@olai/plugin-api/services"
import { Effect } from "effect"

import { kinds } from "./kinds.ts"
import { name } from "./wire.ts"

export { name } from "./wire.ts"
/** The built half of the vocabulary, read off every row whether or not it runs
 *  (`@olai/bundle`'s `declaredKinds`). */
export { kinds } from "./kinds.ts"

export default definePlugin({
  name,
  needs: [Kinds],
  apply: Effect.gen(function*() {
    const vocabulary = yield* Kinds
    for (const kind of kinds) yield* vocabulary.register(kind)
  }),
})
