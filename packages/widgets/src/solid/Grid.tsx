/**
 * THE WIDGETS, DRAWN — the widgets a host shows now (`shownOf`), on a board:
 * the drawings that run across the top, a main column of rows (a full widget
 * alone, two halves side by side), and a side column for the drawings that
 * stand aside. Each widget is drawn by the drawing of its kind; a kind with no
 * drawing draws nothing. Where a widget stands and which row of the main
 * column it is in are the shown widget's own (`shownOf`), never decided here.
 *
 * The board measures itself, never the window: the width of the pane decides
 * where the side column goes and whether a row's halves stack (`../kit.css`
 * holds those rules; the host only sets the `--wk-*` tokens).
 */
import { Dynamic, type JSX } from "@solidjs/web"
import { For, Show } from "solid-js"

import type { Shown } from "../kit.ts"
import type { Drawing } from "./drawn.ts"
import type { LinkComponent } from "./Line.tsx"

/** One shown widget, at its place in the agent's order. */
interface At {
  readonly widget: Shown
  /** Its place in the agent's order, from 0. */
  readonly at: number
}

export function WidgetGrid(props: {
  readonly shown: ReadonlyArray<Shown>
  readonly drawings: ReadonlyArray<Drawing>
  readonly Link: LinkComponent
  /** The instant now, where the host holds one: a drawing that marks now reads it. */
  readonly now?: string
  /** The host's own last card of the main column, such as its counts. */
  readonly children?: JSX.Element
  /** Draw every shown widget in the array's own order (one list), keeping each
   *  widget's seat on its cell: for a host whose page reads top to bottom in the
   *  agent's order rather than grouping by seat. */
  readonly inOrder?: boolean
}) {
  const drawingOf = (kind: string) => props.drawings.find((one) => one.kind === kind)
  const seatedAt = (seat: Shown["seat"]) => props.shown.flatMap((widget, at) => widget.seat === seat ? [{ widget, at }] : [])
  /** The main column's rows, in page order: each row its own widgets. */
  const rows = () => {
    const rows = new Map<number, Array<At>>()
    for (const one of seatedAt("main")) {
      const row = one.widget.row ?? 0
      const held = rows.get(row)
      if (held === undefined) rows.set(row, [one])
      else held.push(one)
    }
    return [...rows.values()]
  }
  const Cell = (cell: { readonly one: At }) => (
    <Show when={drawingOf(cell.one.widget.kind)}>{(drawing) =>
      <div class="wk-cell" data-widget={cell.one.widget.kind} data-width={cell.one.widget.width} data-at={cell.one.at} data-seat={cell.one.widget.seat}>
        <Dynamic component={drawing().Component} view={cell.one.widget.view as never} Link={props.Link} now={props.now} />
      </div>}
    </Show>
  )
  if (props.inOrder === true) {
    return (
      <div class="wk-board">
        <div class="wk-main">
          <For each={props.shown}>{(widget, at) => <Cell one={{ widget, at: at() }} />}</For>
        </div>
      </div>
    )
  }
  return (
    <div class="wk-board">
      <Show when={seatedAt("top").length > 0}>
        <div class="wk-top"><For each={seatedAt("top")}>{(one) => <Cell one={one} />}</For></div>
      </Show>
      <div class="wk-grid" data-side={seatedAt("side").length > 0 ? "" : undefined}>
        <div class="wk-main">
          <For each={rows()}>{(row) => <div class="wk-row"><For each={row}>{(one) => <Cell one={one} />}</For></div>}</For>
          {props.children}
        </div>
        <Show when={seatedAt("side").length > 0}>
          <div class="wk-side"><For each={seatedAt("side")}>{(one) => <Cell one={one} />}</For></div>
        </Show>
      </div>
    </div>
  )
}
