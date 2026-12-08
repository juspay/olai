/**
 * THE WIDGETS, DRAWN — the widgets a host shows now (`shownOf`), in rows: a
 * full widget alone, two halves side by side (`rowsOf`). Each widget is drawn
 * by the drawing of its kind; a kind with no drawing draws nothing.
 */
import { Dynamic } from "@solidjs/web"
import { For, Show } from "solid-js"

import { rowsOf, type Shown } from "../kit.ts"
import type { Drawing } from "./drawn.ts"
import type { LinkComponent } from "./Line.tsx"

export function WidgetGrid(props: {
  readonly shown: ReadonlyArray<Shown>
  readonly drawings: ReadonlyArray<Drawing>
  readonly Link: LinkComponent
  /** The instant now, where the host holds one: a drawing that marks now reads it. */
  readonly now?: string
}) {
  const rows = () => rowsOf(props.shown.map((one) => one.width)).map((row) => row.map((index) => props.shown[index]!))
  const drawingOf = (kind: string) => props.drawings.find((one) => one.kind === kind)
  return (
    <div class="wk-grid">
      <For each={rows()}>{(row) =>
        <div class="wk-row">
          <For each={row}>{(widget) =>
            <Show when={drawingOf(widget.kind)}>{(drawing) =>
              <div class="wk-cell" data-widget={widget.kind} data-width={widget.width}>
                <Dynamic component={drawing().Component} view={widget.view as never} Link={props.Link} now={props.now} />
              </div>}
            </Show>}
          </For>
        </div>}
      </For>
    </div>
  )
}
