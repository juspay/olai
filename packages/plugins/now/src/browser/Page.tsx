/**
 * THE NOW PAGE — a briefing read down the left, with the page's quiet state
 * beside it on a wide page.
 *
 * A Needs-you line is a focus or list widget's placed line, drawn once under
 * **Needs you**; the widget kit still draws the headline, the day ribbon, the
 * tally and the timeline. On a wide page the briefing stands in one column
 * and **In motion**, **Quiet counts**, the timeline and the chat in the other;
 * on a phone the DOM order is the single column's reading order.
 *
 * NOW NEEDS AN AGENT. With none picked, the page is the line asking for one
 * and the parts other plugins draw (the Agenda): no list of its own.
 */
import { CLEARANCE, PAGE_INSET_TOP } from "olai-plugin-layout/clearance"
import { DRAWINGS, defineDrawing, type LinkComponent, WidgetGrid } from "@olai/widgets/solid"
import { CATALOGUE, feltOn, type Shown } from "@olai/widgets"
import { Empty } from "@olai/web/client/Empty.tsx"
import { agoOf, createNow } from "@olai/web/client/ago.ts"
import { sameList } from "@olai/web/client/same.ts"
import { Dynamic, type JSX } from "@solidjs/web"
import { createMemo, createSignal, For, Show, snapshot, untrack } from "solid-js"

import type { AgentLineProps, NowChatProps, NowCount, NowLineAct, NowPart } from "../index.ts"
import { name, NOTE } from "../index.ts"
import { openingOf } from "../lines.ts"
import { alsoSaid, frameOf } from "../frame.ts"
import { clockOf, stampAt } from "../reading.ts"
import { stateOf } from "../state.ts"
import { everySaid } from "../settings.ts"
import { TESTID } from "../testids.ts"
import type { ListCount, Now, PlacedLine } from "../wire.ts"
import { Line, MARK } from "./Line.tsx"
import { panelDoor } from "./panel-door.ts"

const CARD = "now-card rounded-surface border border-rule bg-panel p-3"

/** The note the chat in the page's seat belongs to. */
const ITEM = { kind: "note", path: NOTE } as const

const HEADING = "m-0 px-2 font-sans text-caption font-semibold uppercase tracking-[0.08em] text-muted mb-1"
const BUTTON = "rounded-control px-1.5 text-label text-muted hover:bg-ink/5 hover:text-ink"
const NO_COUNTS: ReadonlyArray<ListCount> = []

/** What the line says while a press waits for its lists. */
const READING_SAID = "Reading your lists…"

/** How a line opens its address, handed to the widget kit. */
const Link: LinkComponent = (props) => {
  const opening = () => openingOf(props.href)
  return (
    <Dynamic
      component={opening() === null ? "div" : "a"}
      href={opening()?.href}
      target={opening()?.kind === "outside" ? "_blank" : undefined}
      rel={opening()?.kind === "outside" ? "noopener noreferrer" : undefined}
      class={props.class}
    >{props.children}</Dynamic>
  )
}

/** A placeholder in a widget grid that keeps every other widget's `data-at`
 *  in the agent's own order while the grid draws one kind. */
const hiddenInGrid = (widget: Shown): Shown => ({
  ...widget,
  kind: "__hidden",
  seat: "__hidden" as Shown["seat"],
  placed: [],
})

/** A run id's source key and the id inside that source (`<key>:<id>`). */
const runParts = (runId: string): { readonly key: string; readonly id: string } => {
  const at = runId.indexOf(":")
  return at < 0 ? { key: runId, id: runId } : { key: runId.slice(0, at), id: runId.slice(at + 1) }
}

/** The lines a focus and a list place, once each, in the order they appear. */
function NeedsYou(props: {
  readonly shown: ReadonlyArray<Shown>
  readonly items: ReadonlyArray<PlacedLine>
  readonly acts: ReadonlyArray<NowLineAct>
  readonly refuse: (said: string) => void
}) {
  const rows = createMemo(() => {
    const byId = new Map(props.items.map((item) => [item.id, item] as const))
    const seen = new Set<string>()
    const found: Array<{ readonly item: PlacedLine; readonly why?: string; readonly at: number }> = []
    for (const [at, widget] of props.shown.entries()) {
      if (widget.kind !== "focus" && widget.kind !== "list") continue
      for (const placed of widget.placed) {
        if (seen.has(placed.id)) continue
        seen.add(placed.id)
        const item = byId.get(placed.id)
        if (item === undefined) continue
        found.push({ item, at, ...(placed.why === undefined ? {} : { why: placed.why }) })
      }
    }
    return found
  })
  return (
    <>
      <For each={props.shown}>{(widget, at) => widget.kind === "focus" || widget.kind === "list"
        ? <span data-declared-widget={widget.kind} data-width={widget.width} data-at={at()} hidden />
        : null}</For>
      <Show when={rows().length > 0}>
        <section class="mb-3" data-testid={TESTID.nowNeeds}>
        <h2 class={HEADING}>Needs you <span class="tabular-nums">{rows().length}</span></h2>
        <For each={rows()} keyed={(row) => row.item.id}>{(row) =>
          <div class="flex items-start gap-2 border-t border-rule py-2" data-testid={TESTID.nowNeed} data-line-id={row().item.id} data-at={row().at} data-tone={row().item.tone}>
            <span class={`mt-2 size-1.5 shrink-0 rounded-full ${MARK[row().item.tone ?? ""] ?? ""}`} aria-hidden="true" />
            <Link href={row().item.href} class="min-w-0 flex-1 text-ink no-underline">
              <span class="now-need-label block font-serif text-lead">{row().item.label}</span>
              <Show when={row().why}>{(why) => <span class="block text-body text-muted" data-why="">{why()}</span>}</Show>
              <Show when={row().item.detail}>{(detail) => <span class="block text-body text-muted" data-detail="">{detail()}</span>}</Show>
              <span class="now-need-source block text-caption text-muted">{row().item.source}</span>
            </Link>
            <span class="flex shrink-0 items-start gap-1">
              <For each={props.acts.filter((act) => act.key === runParts(row().item.id).key)} keyed={(act) => act.key}>{(act) =>
                <Dynamic component={act().Act} id={runParts(row().item.id).id} refuse={props.refuse} />
              }</For>
            </span>
          </div>
        }</For>
      </section>
      </Show>
    </>
  )
}

function AgentLine(props: {
  readonly now: Now
  readonly seat: ((props: AgentLineProps) => JSX.Element) | undefined
  readonly pick: (engine: string) => void
  readonly refresh: () => void
  readonly asking: boolean
}) {
  const [engine, setEngine] = createSignal<string | undefined>(undefined)
  const chosen = () => engine() ?? props.now.engines[0]?.id
  /** A press is reading its lists, and no update runs yet: the one answer the
   *  line and a reader outside share. */
  const reading = () => stateOf(props.now) === "reading"
  const ticking = createNow()
  const LINE = "flex flex-wrap items-center gap-x-2 gap-y-1 rounded-surface border border-rule bg-panel px-3 py-1 text-label text-muted"
  /** The age and count of the last update stand on the date line now. */
  const updatedOnDate = () =>
    props.now.updating === null && !reading() && props.now.failed === null && props.now.updated !== null
  return (
    // THE AGENTS THIS OLAI CAN START ARE CHAT'S, so an empty list is chat off,
    // and then there is no agent whatever was updated before it went: the line
    // says so without waiting for a press, and the timer it would name is
    // doing nothing.
    <Show when={props.now.engines.length > 0} fallback={
      <div class={LINE} data-testid={TESTID.nowAgentLine} data-state={stateOf(props.now)}>
        <span class="text-ink">No agent is set up</span>
        <Show when={panelDoor()}>{(door) =>
          <button type="button" class={BUTTON} data-testid={TESTID.nowOpenPlugins} onClick={() => door().open("chat")}>Open plugins</button>}
        </Show>
      </div>
    }>
      <Show when={props.now.agent !== null} fallback={
        <div class={LINE} data-testid={TESTID.nowAgentLine} data-state={stateOf(props.now)}>
          <span class="text-ink">{reading() ? READING_SAID : "Pick an agent for this page"}</span>
          <select aria-label="Agent" class="bg-transparent text-caption text-muted" data-testid={TESTID.nowAgentPick}
            value={chosen()} onChange={(event) => setEngine(event.currentTarget.value)}>
            <For each={props.now.engines} keyed={one => one.id}>{(one) => <option value={one().id}>{one().name}</option>}</For>
          </select>
          <button type="button" disabled={props.asking || reading() || chosen() === undefined} data-testid={TESTID.nowUpdate}
            class="flex h-8 shrink-0 items-center justify-center rounded-control border border-transparent bg-accent px-3 text-label font-semibold text-paper hover:opacity-90"
            onClick={() => { const picked = chosen(); if (picked !== undefined) props.pick(picked) }}>Update this page</button>
          <span class="basis-full">It updates this page from your lists and your note <span class="font-mono text-caption">{NOTE}</span>, {everySaid(props.now.every)}, also while the page is closed. You can talk to it here; it changes your notes and mail only when you ask.</span>
        </div>
      }>
        <div class={LINE} data-testid={TESTID.nowAgentLine}
          data-state={stateOf(props.now)}>
          <Show when={props.seat} fallback={<span class="text-ink" data-testid={TESTID.nowAgentName}>{props.now.agent?.name}</span>}>
            {(seat) => <Dynamic component={seat()} item={{ kind: "note", path: NOTE }} draws="agent" />}
          </Show>
          <Show when={!updatedOnDate()}>
            <span data-testid={TESTID.nowStanding}>
              {/* THE COUNT DOES NOT CHANGE WHEN THE UPDATE ENDS: the running update's
                  number is the one its page will say. */}
              <Show when={props.now.updating === null} fallback={<>Working… reading {props.now.updating?.count} items</>}>
                <Show when={!reading()} fallback={<>{READING_SAID}</>}>
                  <Show when={props.now.failed === null} fallback={
                    // The failure's clock time is a stamp rather than an age: it
                    // says when a run gave up and does not go on counting.
                    <><span class="text-doing">Could not update at {clockOf(props.now.failed?.at ?? "")}.</span> {props.now.failed?.said}</>
                  }>
                    Not updated yet
                  </Show>
                </Show>
              </Show>
            </span>
          </Show>
          <Show when={panelDoor()} fallback={<span class="px-1.5" data-testid={TESTID.nowEvery}>{everySaid(props.now.every)}</span>}>
            {(door) => <button type="button" class={BUTTON} data-testid={TESTID.nowEvery} onClick={() => door().open(name)}>{everySaid(props.now.every)}</button>}
          </Show>
          <button type="button" class={BUTTON} data-testid={TESTID.nowRefresh} disabled={props.asking || reading() || props.now.updating !== null}
            onClick={() => props.refresh()}>{props.now.failed !== null ? "Try again" : "Refresh"}</button>
          {/* THE WAY INTO THE CHAT IS THE SEAT'S OTHER HALF, so the address is
              spelled by the plugin whose page it opens and the link comes and
              goes with it. */}
          <Show when={props.seat}>{(seat) => <Dynamic component={seat()} item={{ kind: "note", path: NOTE }} draws="door" />}</Show>
        </div>
      </Show>
    </Show>
  )
}

export function NowPage(props: {
  readonly now: () => Now
  readonly today: () => string
  readonly seat: () => ((props: AgentLineProps) => JSX.Element) | undefined
  /** Chat's card for the conversation that updates the page (`now.chat`). */
  readonly chat: () => ((props: NowChatProps) => JSX.Element) | undefined
  /** Sources' whole lists drawn by their owners (`now.part`). */
  readonly parts: () => ReadonlyArray<NowPart>
  /** Actions a Needs-you line can offer (`now.line-act`). */
  readonly acts: () => ReadonlyArray<NowLineAct>
  /** What is in motion (`now.in-motion`), or nothing. */
  readonly motion: () => (() => JSX.Element) | undefined
  /** Counts other plugins add under **Quiet counts** (`now.quiet-count`). */
  readonly counts: () => ReadonlyArray<NowCount>
  /** The part this address opens, by its word, and its filter. */
  readonly arrived: () => string | undefined
  readonly filter: () => string
  readonly narrow: (word: string, filter: string) => void
  readonly pick: (engine: string) => Promise<string | null>
  readonly refresh: () => Promise<string | null>
}) {
  const [asking, setAsking] = createSignal(false)
  const [refused, setRefused] = createSignal<string | null>(null)
  /** A press's answer: a refusal in words, or `null`. The work goes through the
   *  client's one door, which answers every failure in words and leaves a
   *  defect, a bug, to the console. */
  const ask = (work: () => Promise<string | null>) => {
    setAsking(true)
    setRefused(null)
    void work().then(setRefused).finally(() => setAsking(false))
  }
  const partOf = (key: string) => props.parts().find((one) => one.key === key)
  /** Every part, in the lists' order, then any whose list Now does not hold. */
  const parts = createMemo(() => {
    const order = props.now().lists.map((one) => one.key)
    const at = (key: string) => order.includes(key) ? order.indexOf(key) : order.length
    return [...props.parts()].sort((a, b) => at(a.key) - at(b.key))
  }, { equals: sameList })
  const acts = createMemo(() => props.acts(), { equals: sameList })
  /** A source with a part is drawn by its owner, in its place. */
  const Part = (part: { readonly part: NowPart; readonly wide?: boolean }) => (
    <div data-testid={TESTID.nowPart} data-key={part.part.key}
      class={`${CARD}${part.wide === true ? " [grid-column:1/-1]" : " mb-3"}`}>
      <Dynamic component={part.part.Part}
        arrived={props.arrived() === part.part.word}
        filter={props.arrived() === part.part.word ? props.filter() : ""}
        narrow={(filter: string) => props.narrow(part.part.word, filter)} />
    </div>
  )
  // THE FRAME IS A FUNCTION OF THE WHOLE VALUE, so it takes the value whole:
  // it tracks the version the server moves on every change and reads the rest
  // untracked, rather than subscribing to every line of every list.
  const whole = createMemo(() => {
    props.now().version
    return untrack(() => snapshot(props.now()))
  }, { equals: false })
  const frame = createMemo(() => frameOf(whole(), CATALOGUE, props.today(), (key) => partOf(key) !== undefined))
  /** The widgets the kit still draws; the focus and list kinds are read under
   *  **Needs you** instead. */
  const sameShown = (one: ReadonlyArray<Shown>, two: ReadonlyArray<Shown>) =>
    one.length === two.length && JSON.stringify(one) === JSON.stringify(two)
  const boardShown = createMemo(() => (frame()?.shown ?? []).filter((one) =>
    one.kind === "headline" || one.kind === "day" || one.kind === "tally"), { equals: sameShown })
  const allShown = createMemo(() => frame()?.shown ?? [], { equals: sameShown })
  /** One board grid: the board's widgets and, at the place of the first
   *  focus or list, the one Needs-you section. Every widget keeps its own seat
   *  and width; the grid's sheet lays the cells out in the agent's own order. */
  const boardGrid = () => {
    let needs = false
    return allShown().map((widget) => {
      if (!needs && (widget.kind === "focus" || widget.kind === "list")) {
        needs = true
        return { ...widget, width: "full" as const, seat: "main" as const }
      }
      if (widget.kind === "headline" || widget.kind === "day" || widget.kind === "tally") return widget
      return hiddenInGrid(widget)
    })
  }
  const boardDrawings = [
    ...DRAWINGS.filter((one) => one.kind !== "focus" && one.kind !== "list"),
    defineDrawing("focus", () => <NeedsYou shown={allShown()} items={props.now().items} acts={acts()} refuse={setRefused} />),
    defineDrawing("list", () => <NeedsYou shown={allShown()} items={props.now().items} acts={acts()} refuse={setRefused} />),
  ]
  /** Now's own per-list counts, and every contributed count above zero. */
  const ownCounts = createMemo(() => frame()?.counts ?? NO_COUNTS, { equals: sameList })
  const quietCounts = createMemo(() =>
    props.counts().filter((one) => one.count() > 0).toSorted((a, b) => a.key.localeCompare(b.key)), { equals: sameList })
  const hasQuiet = () => ownCounts().length > 0 || quietCounts().length > 0
  /** One kind, keeping every widget's place in the agent's order. */
  const oneKind = (kind: string) => allShown().map((widget) => widget.kind === kind ? widget : hiddenInGrid(widget))
  const hasTimeline = () => allShown().some((one) => one.kind === "timeline")
  const ticking = createNow()
  /** THE CARD ITSELF, decided once: the column the page reserves and the card
   *  drawn in it answer the same question, so a chat that is off leaves no
   *  empty seat. */
  const card = () => props.now().agent !== null ? props.chat() : undefined
  const updatedHere = () => stateOf(props.now()) === "updated" && props.now().updated !== null
  return (
    // THE PAGE IS THE CONTAINER, and the inset is INSIDE it: a container
    // query measures the content box, so padding on this very element would
    // make the page report itself narrower than it is. What the query decides
    // is where the side column goes (`./all.css`), and it is the page's width
    // that decides it — never the window's.
    <section class="now-page min-h-full w-full bg-desk" data-testid={TESTID.nowPage}>
      <h1 class="sr-only">Now</h1>
      <div class={`px-4 md:px-6 ${PAGE_INSET_TOP} pb-6 ${CLEARANCE}`}>
        <div class="now-columns">
          <div class="now-top">
            <header class="mb-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-body text-muted">
              <span class="tabular-nums" data-testid={TESTID.nowDay} data-date={props.today()}>{feltOn(props.today(), props.today()).calendar} · {stampAt(ticking()).slice(11, 16)}</span>
              <Show when={updatedHere()}>
                <span class="text-label tabular-nums" data-testid={TESTID.nowStanding}>Updated {agoOf(props.now().updated?.at ?? "", ticking())} · {props.now().updated?.count} items</span>
              </Show>
            </header>
            <Show when={refused()}>{(said) => <p class="m-0 text-label text-doing" data-testid={TESTID.nowRefused}>{said()}</p>}</Show>
            <div class="mb-3"><AgentLine now={props.now()} seat={props.seat()} asking={asking()}
              pick={(engine) => ask(() => props.pick(engine))} refresh={() => ask(props.refresh)} /></div>
            <Show when={frame()}>
              {(shown) => (
                <div class="now-board">
                  <Show when={allShown().some((one) => one.kind === "headline" || one.kind === "day" || one.kind === "tally" || one.kind === "focus" || one.kind === "list")}>
                    <WidgetGrid shown={boardGrid()} drawings={boardDrawings} Link={Link} now={stampAt(ticking())} inOrder />
                  </Show>
                  <Show when={shown().nothing}>
                    <Empty line="Nothing needs you right now." />
                  </Show>
                </div>
              )}
            </Show>
          </div>
          <aside class="now-side">
            <Show when={props.motion()}>{(Motion) =>
              <div class="now-motion mb-3"><Dynamic component={Motion()} /></div>}</Show>
            <Show when={hasQuiet()}>
              <section class="now-quiet mb-3" data-testid={TESTID.nowAlso}>
                <h2 class={HEADING}>Quiet counts</h2>
                <ul class="m-0 list-none p-0">
                  <For each={ownCounts()} keyed={(one) => one.key}>{(one) =>
                    <li><Line line={{ id: one().key, label: one().said, detail: alsoSaid(one()), ...(one().href === undefined ? {} : { href: one().href }) }} /></li>}
                  </For>
                  <For each={quietCounts()} keyed={(one) => one.key}>{(one) =>
                    <li><Line line={{ id: one().key, label: `${one().count()} ${one().said()}`, ...(one().href === undefined ? {} : { href: one().href }) }} /></li>}
                  </For>
                </ul>
              </section>
            </Show>
            <Show when={hasTimeline()}>
              <div class="now-later mb-3">
                <WidgetGrid shown={oneKind("timeline")} drawings={DRAWINGS} Link={Link} now={stampAt(ticking())} />
              </div>
            </Show>
            <Show when={card()}>
              {(chat) => (
                <div class="now-chat" data-testid={TESTID.nowChat}>
                  <Dynamic component={chat()} item={ITEM} />
                </div>
              )}
            </Show>
          </aside>
          <div class="now-parts">
            <For each={parts()} keyed={(part) => part.key}>{(part) => <Part part={part()} />}</For>
          </div>
        </div>
      </div>
    </section>
  )
}
