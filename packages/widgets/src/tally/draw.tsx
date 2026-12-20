import { For } from "solid-js"

import { defineDrawing } from "../solid/drawn.ts"
import { type TallyView, tally } from "./model.ts"

export const drawnTally = defineDrawing<TallyView>(tally.kind, (props) =>
  <div class="wk-tiles">
    <For each={props.view.tiles}>{(tile) =>
      <div class="wk-tile" data-tone={tile.tone}><b class="wk-count">{tile.count}</b><span class="wk-caption">{tile.caption}</span></div>}</For>
  </div>)
