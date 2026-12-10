/**
 * THE WIDGET KIT — what a widget is, and everything written once against that
 * interface: the tool definitions, acceptance by tool name, the caps across a
 * draft, the rows a sequence of widths makes, and the view of stored widgets.
 *
 * A widget is a value (`Widget`) whose `kind` is also its tool's name. A
 * catalogue is a list of them, handed in by the host. Nothing here names a
 * kind or branches on one: a stored widget whose kind the catalogue does not
 * hold draws nothing, places nothing and breaks nothing.
 *
 * THE HOST'S DATA arrives through one small contract, `Item` and `Lookup`. A
 * stored widget holds ids and the agent's own short sentences, never an item's
 * words: everything drawn about an item is looked up when it is drawn.
 */
import { Option, Schema } from "effect"

export type Tone = "alarm" | "notice" | "quiet"

/** One thing the host says is waiting. Every word of it is the host's. */
export interface Item {
  readonly id: string
  readonly label: string
  readonly detail?: string
  /** The name of the list it came from, as a reader sees it. */
  readonly source: string
  readonly href?: string
  readonly tone?: Tone
  /** A day (`YYYY-MM-DD`) or an instant. */
  readonly at?: string
  /** The quiet second line under it, where the host has more to say about
   *  where the thing lives — a row's trail of ancestors. */
  readonly trail?: string
  /** Facts the host writes on the row itself, each as a `data-` attribute. */
  readonly data?: Readonly<Record<string, string>>
}

/** What a widget may ask of the host. */
export interface Lookup {
  /** The item an id names now, or `undefined` once it is dealt with. */
  readonly item: (id: string) => Item | undefined
  /** How many of a source's items are waiting, or `undefined` for a source the
   *  host does not have. */
  readonly waiting: (source: string) => number | undefined
  /** The day the host draws for, `YYYY-MM-DD`. */
  readonly today: string
}

export const WIDTHS = ["full", "half"] as const
export type Width = (typeof WIDTHS)[number]

/** Where a widget stands on the board. */
export type Seat = "top" | "main" | "side"

/** One widget as stored and as it travels: its kind, its width, and its own
 *  data, which only that widget decodes. */
export const Stored = Schema.Struct({
  kind: Schema.String,
  width: Schema.Literals(WIDTHS),
  data: Schema.Unknown,
})
export type Stored = typeof Stored.Type
export type Draft = ReadonlyArray<Stored>

/** An item a widget places on the page, with the agent's reason when it gave one. */
export interface Placed {
  readonly id: string
  readonly why?: string
}

export type Accepted<Data> =
  | { readonly ok: true; readonly data: Data }
  | { readonly ok: false; readonly refused: string }

/**
 * ONE WIDGET. Methods rather than function-valued fields, so a widget over its
 * own input and data types is a member of a catalogue of any widgets.
 */
export interface Widget<Input, Data, View> {
  /** Its kind, which is also its tool's name. */
  readonly kind: string
  readonly title: string
  readonly description: string
  /** The tool's own fields, beside the `width` every widget takes. */
  readonly input: Schema.Struct<Schema.Struct.Fields>
  /** Its stored data, decoded by this widget alone. */
  readonly data: Schema.Codec<Data, unknown>
  /** Where it stands on the board: across the top, or down the side where the
   *  board has one. Absent, it is in the main column, at the width it was sent. */
  readonly seat?: "top" | "side"
  /** A call, the host's lookup and the draft so far, to its stored data or a
   *  refusal in a sentence an agent can act on. */
  accept(input: Input, lookup: Lookup, draft: Draft): Accepted<Data>
  /** The items it places on the page. */
  placed(data: Data): ReadonlyArray<Placed>
  /** What to draw now, or nothing (a widget left with no line). `nth` is which
   *  of its kind this is among the widgets drawn, from 1. */
  view(data: Data, lookup: Lookup, nth: number): View | undefined
  /** The page's one sentence, where this widget supplies it. A widget that
   *  never does leaves this out. */
  sentence?(data: Data, lookup: Lookup): string | undefined
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a catalogue holds widgets of every input and data type
export type AnyWidget = Widget<any, any, any>
export type Catalogue = ReadonlyArray<AnyWidget>

/** Identity, typed: what a widget's directory exports its value through. */
export const defineWidget = <Input, Data, View>(widget: Widget<Input, Data, View>): Widget<Input, Data, View> => widget

/** The caps across one draft of widgets. */
export const CAPS = { widgets: 8, placed: 24 } as const

const kindOf = (catalogue: Catalogue, kind: string): AnyWidget | undefined =>
  catalogue.find((widget) => widget.kind === kind)

/** A tool's input: the widget's own fields and its width. */
const inputOf = (widget: AnyWidget) => Schema.Struct({
  ...widget.input.fields,
  width: Schema.optionalKey(Schema.Literals(WIDTHS)),
})

/** One tool per widget in the catalogue, in the catalogue's order: plain
 *  definitions a host adapts to its own tool type. */
export interface ToolDefinition {
  readonly name: string
  readonly title: string
  readonly description: string
  readonly input: Schema.Struct<Schema.Struct.Fields>
}
export const toolsOf = (catalogue: Catalogue): ReadonlyArray<ToolDefinition> =>
  catalogue.map((widget) => ({ name: widget.kind, title: widget.title, description: widget.description, input: inputOf(widget) }))

const placedIn = (catalogue: Catalogue, draft: Draft): number =>
  draft.reduce((sum, stored) => {
    const widget = kindOf(catalogue, stored.kind)
    const data = widget === undefined ? Option.none() : Schema.decodeUnknownOption(widget.data)(stored.data)
    return sum + (widget === undefined || Option.isNone(data) ? 0 : widget.placed(data.value).length)
  }, 0)

/**
 * A CALL, ACCEPTED OR REFUSED. Accepted, the draft gains one widget; refused,
 * the answer is a sentence and the draft is the one handed in.
 */
export const accept = (
  catalogue: Catalogue,
  draft: Draft,
  kind: string,
  raw: unknown,
  lookup: Lookup,
): { readonly ok: true; readonly draft: Draft } | { readonly ok: false; readonly refused: string } => {
  const widget = kindOf(catalogue, kind)
  if (widget === undefined) return { ok: false, refused: `There is no widget called ${kind}.` }
  const decoded = Schema.decodeUnknownOption(inputOf(widget))(raw)
  if (Option.isNone(decoded)) {
    return { ok: false, refused: `The ${kind} call does not have the fields its tool describes; send them as described.` }
  }
  if (draft.length >= CAPS.widgets) {
    return { ok: false, refused: `A page holds at most ${CAPS.widgets} widgets, and this one has ${draft.length}; send no more.` }
  }
  const { width, ...input } = decoded.value as { readonly width?: Width } & Record<string, unknown>
  const accepted = widget.accept(input, lookup, draft)
  if (!accepted.ok) return accepted
  const placed = placedIn(catalogue, draft) + widget.placed(accepted.data).length
  if (placed > CAPS.placed) {
    return { ok: false, refused: `A page places at most ${CAPS.placed} items, and this widget would make it ${placed}; place fewer.` }
  }
  return { ok: true, draft: [...draft, { kind, width: width ?? "full", data: accepted.data }] }
}

/** One stored widget as it is drawn now. */
export interface Shown<View = unknown> {
  readonly kind: string
  readonly width: Width
  /** Where it stands on the board. */
  readonly seat: Seat
  /** Which row of the main column it is in, from 0; absent off the main column. */
  readonly row?: number
  readonly view: View
  readonly placed: ReadonlyArray<Placed>
}

/**
 * WHAT A STORED DASHBOARD DRAWS NOW, over the lookup: widgets in their order,
 * each decoded by its own widget, each placed item that is still waiting, each
 * where the board puts it: across the top, in the main column and in which of
 * its rows, or down the side. A widget whose kind the catalogue does not hold,
 * whose data its widget does not read, or which has nothing left to draw is
 * absent.
 */
export const shownOf = (catalogue: Catalogue, widgets: Draft, lookup: Lookup): ReadonlyArray<Shown> => {
  const nths = new Map<string, number>()
  const drawn = widgets.flatMap((stored) => {
    const widget = kindOf(catalogue, stored.kind)
    if (widget === undefined) return []
    const data = Schema.decodeUnknownOption(widget.data)(stored.data)
    if (Option.isNone(data)) return []
    const nth = (nths.get(stored.kind) ?? 0) + 1
    const view: unknown = widget.view(data.value, lookup, nth)
    if (view === undefined) return []
    nths.set(stored.kind, nth)
    const placed = widget.placed(data.value).filter((one) => lookup.item(one.id) !== undefined)
    const stands: Seat = widget.seat ?? "main"
    return [{ kind: stored.kind, width: stored.width, stands, view, placed }]
  })
  // With nothing in the main column there is no side: what would stand aside stands in the main column.
  const lone = !drawn.some((one) => one.stands === "main")
  const seats = drawn.map((one): Seat => lone && one.stands === "side" ? "main" : one.stands)
  const main = drawn.flatMap((_, at) => seats[at] === "main" ? [at] : [])
  const rowOf = new Map<number, number>()
  rowsOf(main.map((at) => drawn[at]!.width)).forEach((row, index) => { for (const nth of row) rowOf.set(main[nth]!, index) })
  return drawn.map((one, at) => {
    const row = rowOf.get(at)
    return { kind: one.kind, width: one.width, seat: seats[at]!, ...(row === undefined ? {} : { row }), view: one.view, placed: one.placed }
  })
}

/** The id of every item the shown widgets place, once, in the order it first
 *  appears. */
export const placedOf = (shown: ReadonlyArray<Shown>): ReadonlyArray<string> =>
  [...new Set(shown.flatMap((widget) => widget.placed.map((one) => one.id)))]

/**
 * THE ROWS A SEQUENCE OF WIDTHS MAKES: a full widget has a row of its own;
 * two halves in a row share it; a half followed by a full one, or at the end,
 * stands alone. Each row is the indexes of its widgets.
 */
export const rowsOf = (widths: ReadonlyArray<Width>): ReadonlyArray<ReadonlyArray<number>> => {
  const rows: Array<Array<number>> = []
  let open: Array<number> | null = null
  widths.forEach((width, index) => {
    if (width === "full") {
      rows.push([index])
      open = null
    } else if (open === null) {
      open = [index]
      rows.push(open)
    } else {
      open.push(index)
      open = null
    }
  })
  return rows
}

/**
 * THE PAGE'S ONE SENTENCE: the first widget that supplies one, as it is drawn
 * now. A widget says it supplies the sentence by answering `sentence`, so this
 * names no kind and a catalogue where no widget does has no sentence.
 */
export const sentenceOf = (catalogue: Catalogue, widgets: Draft, lookup: Lookup): string | undefined => {
  for (const stored of widgets) {
    const widget = kindOf(catalogue, stored.kind)
    if (widget?.sentence === undefined) continue
    const data = Schema.decodeUnknownOption(widget.data)(stored.data)
    if (Option.isNone(data)) continue
    const said = widget.sentence(data.value, lookup)
    if (said !== undefined) return said
  }
  return undefined
}
