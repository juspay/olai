import { Show } from "solid-js"

import { defineDrawing } from "../solid/drawn.ts"
import { Spine } from "../solid/Spine.tsx"
import { type TimelineView, timeline } from "./model.ts"

/** The agent's timeline is the host's line of time with nothing added: the
 *  same days, the same marks, the same silences — and no control on a row,
 *  because the verbs over a thing belong to the list it came from. */
export const drawnTimeline = defineDrawing<TimelineView>(timeline.kind, (props) =>
  <div class="wk-box">
    <Show when={props.view.title}>{(title) => <h2 class="wk-title">{title()}</h2>}</Show>
    <Spine items={props.view.items} today={props.view.today} Link={props.Link} />
  </div>, "side")
