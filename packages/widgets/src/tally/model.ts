/** TALLY — two to four tiles, each a number and a caption. A tile over ids
 *  counts how many of them are still waiting; a tile over a source counts that
 *  source's whole list, under the agent's caption or the source's name. Every
 *  number is the host's. A tile whose items are all late wears the alarm ink. */
import { Schema } from "effect"

import { defineWidget } from "../kit.ts"
import { countRefusal, idsRefusal } from "../ids.ts"
import { LENGTHS, refusalOf } from "../sentence.ts"

const Tile = Schema.Union([
  Schema.Struct({ title: Schema.String, ids: Schema.Array(Schema.String) }),
  Schema.Struct({ source: Schema.String, title: Schema.optionalKey(Schema.String) }),
])
const Data = Schema.Struct({ tiles: Schema.Array(Tile) })
export interface TallyView {
  readonly tiles: ReadonlyArray<{ readonly count: number; readonly caption: string; readonly tone?: "alarm" }>
}

export const TALLY_LEAST = 2
export const TALLY_MOST = 4

export const tally = defineWidget<typeof Data.Type, typeof Data.Type, TallyView>({
  kind: "tally",
  title: "Tally",
  description: `${TALLY_LEAST} to ${TALLY_MOST} number tiles. A tile is either {title, ids}, counting how many of those items are still waiting under your caption (at most ${LENGTHS.caption} characters), or {source}, counting that source's whole list, under your caption or else the source's own name.`,
  input: Data,
  data: Data,
  accept(input, lookup) {
    const refused = countRefusal(input.tiles.length, TALLY_LEAST, TALLY_MOST, "tiles")
      ?? input.tiles.map((tile) => "source" in tile
        ? (lookup.waiting(tile.source) === undefined ? `There is no source called ${JSON.stringify(tile.source)}.`
          : tile.title === undefined ? undefined : refusalOf(tile.title, LENGTHS.caption, "caption"))
        : refusalOf(tile.title, LENGTHS.caption, "caption") ?? countRefusal(tile.ids.length, 1, Number.MAX_SAFE_INTEGER, "ids in a tile") ?? idsRefusal(tile.ids, lookup),
      ).find((one) => one !== undefined)
    return refused === undefined ? { ok: true, data: input } : { ok: false, refused }
  },
  placed: () => [],
  // A tile over a list the host no longer has is gone, and a tally with no
  // tile left is not drawn.
  view(data, lookup) {
    const tiles = data.tiles.flatMap((tile) => {
      if ("source" in tile) {
        const waiting = lookup.waiting(tile.source)
        return waiting === undefined ? [] : [{ count: waiting, caption: tile.title ?? tile.source }]
      }
      const waiting = tile.ids.flatMap((id) => {
        const item = lookup.item(id)
        return item === undefined ? [] : [item]
      })
      return [{
        count: waiting.length,
        caption: tile.title,
        ...(waiting.length > 0 && waiting.every((item) => item.tone === "alarm") ? { tone: "alarm" as const } : {}),
      }]
    })
    return tiles.length === 0 ? undefined : { tiles }
  },
  report: (view) => ({ tiles: view.tiles.map((tile) => ({ title: tile.caption, count: tile.count })) }),
})
