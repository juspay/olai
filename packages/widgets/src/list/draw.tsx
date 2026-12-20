import { For, Show } from "solid-js"

import { defineDrawing } from "../solid/drawn.ts"
import { Line } from "../solid/Line.tsx"
import { type ListView, list } from "./model.ts"

export const drawnList = defineDrawing<ListView>(list.kind, (props) =>
  <div class="wk-box">
    <Show when={props.view.title}>{(title) => <h2 class="wk-title">{title()}</h2>}</Show>
    <For each={props.view.lines} keyed={(line) => line.item.id}>
      {(line) => <Line item={line().item} why={line().why} Link={props.Link} />}
    </For>
  </div>)
