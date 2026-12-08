/**
 * THE LINE OF TIME, DRAWN — the days in order with now marked on them, each
 * saying how far away it feels, the silences between distant days named, the
 * future receding, and a pill where a row has something the day cannot say.
 *
 * Every decision is in ../timeline/spine.ts; nothing is decided here. What
 * this file owns is the shape: a rung paints its own stretch of the line, so
 * nothing has to measure where today sits in pixels on a page that reflows
 * with the font, the density and the width of the pane. The rungs abut — their
 * spacing is padding INSIDE them, never margin between them — which is what
 * makes the stretches read as one line.
 *
 * The HOST supplies the words and the places: the items, the way to open an
 * address (`Link`), the way to a day's own page (`dayHref`), how a row's
 * words are SET (`Label`) and whatever control hangs off a row (`Control`). A
 * widget the agent composed hands in neither of the last two.
 */
import { Dynamic, type JSX } from "@solidjs/web"
import { type Accessor, createMemo, createSignal, For, Show } from "solid-js"

import type { Item } from "../kit.ts"
import {
  inkOf,
  lineOf,
  NOW_RING,
  pillOn,
  type Rung,
  rungsOf,
  splitAt,
  tailOf,
  timeOf,
} from "../timeline/spine.ts"
import type { LinkComponent } from "./Line.tsx"

/** What a row's control is given: the item, and the row's own element — a menu
 *  a host hangs here is opened from the ROW as well (a finger held on it on a
 *  phone), and the row is the kit's element rather than the host's.
 *
 *  A COMPONENT, drawn once per row and fed the item as a reactive prop, which
 *  is not a detail of taste: a control is a thing with a LIFE — an open menu,
 *  a half-typed panel, the listeners it put on the row — and a seat that
 *  called a function with the item would build a new one on every frame the
 *  host's reading republished, taking whatever the person had open down with
 *  it.
 *
 *  A WIDGET THE AGENT COMPOSED NEVER HAS ONE: a line it placed is a line, and
 *  the verbs over a thing belong to the list it came from. */
export type ControlComponent = (props: { readonly item: Item; readonly row: Accessor<HTMLElement | undefined> }) => JSX.Element

/** How a row's words are SET, where plain text is not what they are — a node's
 *  title is markdown, and the host that owns that title is the one that can
 *  draw it. The item rather than the string, so a host may ask its own
 *  question about the row it came from.
 *
 *  A COMPONENT for {@link ControlComponent}'s reason, and absent on a widget
 *  the agent composed: a label it placed is the words it was given. */
export type LabelComponent = (props: { readonly item: Item }) => JSX.Element

/** The label as the text it is — what a host with nothing to say about its own
 *  words gets, and the kit's only reading of a label. */
const Words: LabelComponent = (props) => <>{props.item.label}</>

/** Which side of now a run of days is on, said once over the run. */
const BAND: Record<Rung["felt"]["standing"], string> = { late: "Earlier", today: "Today", ahead: "Later" }

/** One thing drawn against the line: a row, or the mark for now. */
type Entry = { readonly kind: "row"; readonly item: Item } | { readonly kind: "now" }
const itemOf = (entry: Entry): Item | undefined => entry.kind === "row" ? entry.item : undefined

/** What the host asked to be written on the row itself: its own `data-` facts,
 *  passed through whole and after the kit's, so a host may say what it likes
 *  about a row — including over something the kit wrote. */
const marks = (item: Item): Record<string, string> =>
  Object.fromEntries(Object.entries(item.data ?? {}).map(([key, value]) => [`data-${key}`, value]))

export function Spine(props: {
  readonly items: ReadonlyArray<Item>
  /** The day the line is read from, `YYYY-MM-DD`. */
  readonly today: string
  readonly Link: LinkComponent
  /** The instant now, where the host holds one: the mark takes its clock and
   *  stands among today's rows rather than above them. */
  readonly now?: string
  readonly Control?: ControlComponent
  /** How a row's words are set, where the host sets them itself. */
  readonly Label?: LabelComponent
  /** The way to a day's own page, where the host has one. */
  readonly dayHref?: (date: string) => string | undefined
  /** What is said instead of a line when nothing is waiting at all. */
  readonly empty?: string
}) {
  // MEMOISED: the line is read twice on the way to the screen — once for the
  // days, once for the ink it runs out in — and a plain accessor would
  // assemble the whole of it for each of them, every frame.
  const rungs = createMemo(() => rungsOf(props.items, props.today))
  /** Each rung with the band that opens the run it belongs to, where it opens
   *  one: which side of now a day is on is said over the run, not per day. */
  const drawn = createMemo(() =>
    rungs().map((rung, index) => ({
      rung,
      band: index === 0 || rungs()[index - 1]!.felt.standing !== rung.felt.standing
        ? BAND[rung.felt.standing]
        : undefined,
    })))

  return (
    <Show
      when={drawn().length > 0}
      fallback={<Show when={props.empty}>{(said) => <p class="wk-empty">{said()}</p>}</Show>}
    >
      <div class="wk-line-of-time">
        <For each={drawn()} keyed={(one) => one.rung.date}>
          {(one) => (
            <Day
              rung={one().rung}
              band={one().band}
              Link={props.Link}
              now={props.now}
              Label={props.Label}
              Control={props.Control}
              dayHref={props.dayHref}
            />
          )}
        </For>
        {/* Past the last day anybody knows about the line runs out: the fade
            the page opens with, the other way round. */}
        <div class="wk-tail" aria-hidden="true">
          <span class="wk-stretch" style={{ background: tailOf(rungs()[rungs().length - 1]!.felt.shade) }} />
        </div>
      </div>
    </Show>
  )
}

function Day(props: {
  readonly rung: Rung
  readonly band: string | undefined
  readonly Link: LinkComponent
  readonly now: string | undefined
  readonly Label: LabelComponent | undefined
  readonly Control: ControlComponent | undefined
  readonly dayHref: ((date: string) => string | undefined) | undefined
}) {
  /** What this day draws, in order. Now stands AMONG today's rows where the
   *  host holds the clock, and at the head of them where it does not — and it
   *  is drawn on a day nothing is due on, which is the whole of the ruling. */
  const entries = createMemo<ReadonlyArray<Entry>>(() => {
    const rows = props.rung.items.map((item): Entry => ({ kind: "row", item }))
    if (props.rung.felt.standing !== "today") return rows
    const [gone, coming] = splitAt(props.rung.items, props.now ?? "")
    return [
      ...gone.map((item): Entry => ({ kind: "row", item })),
      { kind: "now" },
      ...coming.map((item): Entry => ({ kind: "row", item })),
    ]
  })
  /** The clock the mark for now wears, where the host holds one. */
  const clock = () => timeOf(props.now ?? "")

  return (
    // The day RECEDES as a whole, its mark with it: a faint row under a
    // full-strength dot would be two claims about how far away one day is.
    <section
      class="wk-rung"
      data-date={props.rung.date}
      data-when={props.rung.felt.standing}
      style={{ opacity: String(props.rung.felt.fade) }}
    >
      {/* This rung's stretch of the line. Hidden from a reader: it is the
          shape of the page, and everything it says in colour is said in words
          beside it. */}
      <span class="wk-stretch" aria-hidden="true" style={{ background: lineOf(props.rung) }} />

      {/* THE SILENCE, which is content: a wait long enough to notice says how
          long it was, and every wait takes room that grows with it. */}
      <div class="wk-gap" style={{ height: `${props.rung.quiet.space}rem` }}>
        <Show when={props.rung.quiet.label}>
          {(label) => <span class="wk-quiet" data-days={String(props.rung.quiet.days)}>{label()}</span>}
        </Show>
      </div>
      <Show when={props.band}>{(band) => <div class="wk-band">{band()}</div>}</Show>

      <For each={entries()} keyed={(entry) => entry.kind === "now" ? "now" : entry.item.id}>
        {(entry, index) => (
          <Show
            when={itemOf(entry())}
            fallback={
              <div class="wk-now">
                <Gutter
                  said={clock() === undefined ? "now" : `now · ${clock()!}`}
                  rung={props.rung}
                  first={index() === 0}
                  Link={props.Link}
                  dayHref={props.dayHref}
                />
                <span class="wk-dot wk-now-dot">
                  <span style={{ background: inkOf("accent"), "box-shadow": NOW_RING }} />
                </span>
                <div class="wk-body"><span class="wk-dash" aria-hidden="true" /></div>
              </div>
            }
          >
            {(item) => (
              <Row
                item={item()}
                rung={props.rung}
                first={index() === 0}
                Link={props.Link}
                Label={props.Label}
                Control={props.Control}
                dayHref={props.dayHref}
              />
            )}
          </Show>
        )}
      </For>
    </section>
  )
}

function Row(props: {
  readonly item: Item
  readonly rung: Rung
  readonly first: boolean
  readonly Link: LinkComponent
  readonly Label: LabelComponent | undefined
  readonly Control: ControlComponent | undefined
  readonly dayHref: ((date: string) => string | undefined) | undefined
}) {
  const [row, setRow] = createSignal<HTMLElement | undefined>(undefined)
  /** HOW LATE a row is, or WHAT TIME it names — the two things the day above
   *  it cannot say, and the only two a pill is kept for. */
  const pill = () => pillOn(props.item.at ?? "", props.rung.felt)
  const late = () => props.rung.felt.standing === "late"

  return (
    <div
      ref={setRow}
      class="wk-item"
      data-line-id={props.item.id}
      data-source={props.item.source}
      data-tone={props.item.tone}
      {...marks(props.item)}
    >
      <Gutter
        said={timeOf(props.item.at ?? "") ?? props.rung.felt.distance ?? ""}
        rung={props.rung}
        first={props.first}
        Link={props.Link}
        dayHref={props.dayHref}
      />
      <span class="wk-dot" data-tone={props.item.tone}><span /></span>
      <div class="wk-body">
        <div class="wk-stack">
          {props.Link({
            get href() { return props.item.href },
            class: "wk-line",
            get children() {
              return <>
                {/* The words, SET BY THE HOST where it sets its own — the
                    seat's default is the label as the text it is, so the
                    component is read here rather than branched on and no row
                    draws its words two different ways. */}
                <span class="wk-label"><Dynamic component={props.Label ?? Words} item={props.item} /></span>
                <Show when={pill()}>
                  {(said) => (
                    <span class="wk-pill" data-tone={late() ? "alarm" : undefined} data-late={late() ? "" : undefined}>
                      {said()}
                    </span>
                  )}
                </Show>
                <span class="wk-detail" data-tone={props.item.tone}>{props.item.detail ?? ""}</span>
                <Show when={props.item.source}>{(source) => <span class="wk-source">{source()}</span>}</Show>
              </>
            },
          })}
          <Show when={props.item.trail}>{(trail) => <span class="wk-trail">{trail()}</span>}</Show>
        </div>
        <Show when={props.Control}>
          {(Control) => (
            <span class="wk-control">
              <Dynamic component={Control()} item={props.item} row={row} />
            </span>
          )}
        </Show>
      </div>
    </div>
  )
}

/** The left-hand column: what the row says about WHEN it is — its own clock,
 *  or how far away its day feels — and, on the first thing a day draws, the
 *  day itself, which is the way through to that day's own page.
 *
 *  THE LINK'S ADDRESS AND WORDS ARE HANDED OVER AS GETTERS, never read here:
 *  this call sits inside a `Show`, whose children Solid runs untracked, and
 *  reading the rung through the props on the way in would be a read of the
 *  line's own memo in no tracking scope at all. As getters, each is read by
 *  the host's link where it draws it, which is a scope that tracks. */
function Gutter(props: {
  readonly said: string
  readonly rung: Rung
  readonly first: boolean
  readonly Link: LinkComponent
  readonly dayHref: ((date: string) => string | undefined) | undefined
}) {
  return (
    <div class="wk-away">
      <span class="wk-far">{props.said}</span>
      <Show when={props.first}>
        <h2 class="wk-date">
          {props.Link({
            get href() { return props.dayHref?.(props.rung.date) },
            class: "wk-date-link",
            get children() { return props.rung.felt.calendar },
          })}
        </h2>
      </Show>
    </div>
  )
}
