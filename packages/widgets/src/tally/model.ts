/** TALLY — two to four tiles, each a number and a caption. A tile over ids
 *  counts how many of them are still waiting; a tile over a source counts that
 *  source's whole list, under its own name. Every number is the host's. */
import { Schema } from "effect"

import { defineWidget } from "../kit.ts"
import { countRefusal, idsRefusal } from "../ids.ts"
import { LENGTHS, refusalOf } from "../sentence.ts"

const Tile = Schema.Union([
  Schema.Struct({ title: Schema.String, ids: Schema.Array(Schema.String) }),
  Schema.Struct({ source: Schema.String }),
])
const Data = Schema.Struct({ tiles: Schema.Array(Tile) })
export interface TallyView { readonly tiles: ReadonlyArray<{ readonly count: number; readonly caption: string }> }

export const TALLY_LEAST = 2
export const TALLY_MOST = 4

export const tally = defineWidget<typeof Data.Type, typeof Data.Type, TallyView>({
  kind: "tally",
  title: "Tally",
  description: `${TALLY_LEAST} to ${TALLY_MOST} number tiles. A tile is either {title, ids}, counting how many of those items are still waiting under your caption (at most ${LENGTHS.caption} characters), or {source}, counting that source's whole list under its own name.`,
  input: Data,
  data: Data,
  accept(input, lookup) {
    const refused = countRefusal(input.tiles.length, TALLY_LEAST, TALLY_MOST, "tiles")
      ?? input.tiles.map((tile) => "source" in tile
        ? (lookup.waiting(tile.source) === undefined ? `There is no source called ${JSON.stringify(tile.source)}.` : undefined)
        : refusalOf(tile.title, LENGTHS.caption, "caption") ?? countRefusal(tile.ids.length, 1, Number.MAX_SAFE_INTEGER, "ids in a tile") ?? idsRefusal(tile.ids, lookup),
      ).find((one) => one !== undefined)
    return refused === undefined ? { ok: true, data: input } : { ok: false, refused }
  },
  placed: () => [],
  view: (data, lookup) => ({
    tiles: data.tiles.map((tile) => "source" in tile
      ? { count: lookup.waiting(tile.source) ?? 0, caption: tile.source }
      : { count: tile.ids.filter((id) => lookup.item(id) !== undefined).length, caption: tile.title }),
  }),
  report: (data, lookup) => ({
    tiles: data.tiles.map((tile) => "source" in tile
      ? { title: tile.source, count: lookup.waiting(tile.source) ?? 0 }
      : { title: tile.title, count: tile.ids.filter((id) => lookup.item(id) !== undefined).length }),
  }),
})
