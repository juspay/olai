import { defineDrawing } from "../solid/drawn.ts"
import { Line } from "../solid/Line.tsx"
import { type FocusView, focus } from "./model.ts"

export const drawnFocus = defineDrawing<FocusView>(focus.kind, (props) =>
  <div class="wk-box wk-focus" data-tone={props.view.item.tone}>
    <p class="wk-cap">{props.nth === 1 ? "First" : "Then"}</p>
    <Line item={props.view.item} why={props.view.why} Link={props.Link} class="wk-focus-line" />
  </div>)
