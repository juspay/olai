import { defineDrawing } from "../solid/drawn.ts"
import { headline } from "./model.ts"

export const drawnHeadline = defineDrawing<{ readonly text: string }>(headline.kind, (props) =>
  <p class="wk-headline">{props.view.text}</p>)
