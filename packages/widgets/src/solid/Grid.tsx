/**
 * THE WIDGETS, DRAWN — the widgets a host shows now (`shownOf`), on a board:
 * the drawings that run across the top, a main column of rows (`rowsOf`: a
 * full widget alone, two halves side by side), and a side column for the
 * drawings that stand aside. Each widget is drawn by the drawing of its kind;
 * a kind with no drawing draws nothing.
 *
 * The board measures itself, never the window: the width of the pane decides
 * where the side column goes and whether a row's halves stack (`../kit.css`
 * holds those rules; the host only sets the `--wk-*` tokens).
 */
import { Dynamic, type JSX } from "@solidjs/web"
import { For, Show } from "solid-js"

import { rowsOf, type Shown } from "../kit.ts"
import type { Drawing } from "./drawn.ts"
import type { LinkComponent } from "./Line.tsx"

/** One shown widget, where the board puts it. */
interface Seated {
  readonly widget: Shown
  /** Its place in the agent's order, from 0. */
  readonly at: number
  /** Which of its kind it is, from 1. */
  readonly nth: number
  readonly seat: "top" | "main" | "side"
}

export function WidgetGrid(props: {
  readonly shown: ReadonlyArray<Shown>
  readonly drawings: ReadonlyArray<Drawing>
  readonly Link: LinkComponent
  /** The instant now, where the host holds one: a drawing that marks now reads it. */
  readonly now?: string
  /** The host's own last card of the main column, such as its counts. */
  readonly children?: JSX.Element
}) {
  const drawingOf = (kind: string) => props.drawings.find((one) => one.kind === kind)
  const seatOf = (kind: string): Seated["seat"] => drawingOf(kind)?.seat ?? "main"
  /** With nothing in the main column there is no side: what would stand aside stands in the main column. */
  const lone = () => !props.shown.some((widget) => seatOf(widget.kind) === "main")
  const seated = (): ReadonlyArray<Seated> => props.shown.map((widget, at) => ({
    widget,
    at,
    nth: props.shown.slice(0, at).filter((one) => one.kind === widget.kind).length + 1,
    seat: lone() && seatOf(widget.kind) === "side" ? "main" : seatOf(widget.kind),
  }))
  const seatedAt = (seat: Seated["seat"]) => seated().filter((one) => one.seat === seat)
  const rows = () => {
    const main = seatedAt("main")
    return rowsOf(main.map((one) => one.widget.width)).map((row) => row.map((index) => main[index]!))
  }
  const Cell = (cell: { readonly one: Seated }) => (
    <Show when={drawingOf(cell.one.widget.kind)}>{(drawing) =>
      <div class="wk-cell" data-widget={cell.one.widget.kind} data-width={cell.one.widget.width} data-at={cell.one.at} data-seat={cell.one.seat}>
        <Dynamic component={drawing().Component} view={cell.one.widget.view as never} Link={props.Link} now={props.now} nth={cell.one.nth} />
      </div>}
    </Show>
  )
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
