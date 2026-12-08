/**
 * THE NOW PAGE — the heading, the agent's line, and what is waiting, as a
 * board of cards as wide as its pane.
 *
 * With an agent picked, the page is the dashboard the agent composed, drawn
 * by the widget kit on that board: the day across the top, a timeline down the
 * side, and the rest in the main column. Around it is a frame that is olai's
 * own and only counts: per list, how many lines waiting on your answer no
 * widget shows above it, and how many other lines no widget shows after them.
 * With none, whatever dashboard is stored, it is a card per source with its
 * plain list, side by side.
 */
import { CLEARANCE, PAGE_INSET_TOP } from "olai-plugin-layout/clearance"
import { DRAWINGS, type LinkComponent, WidgetGrid } from "@olai/widgets/solid"
import { CATALOGUE, feltOn } from "@olai/widgets"
import { Empty } from "@olai/web/client/Empty.tsx"
import { agoOf, createNow } from "@olai/web/client/ago.ts"
import { Dynamic, type JSX } from "@solidjs/web"
import { createMemo, createSignal, For, Show, snapshot, untrack } from "solid-js"

import type { AgentLineProps, NowPart } from "../index.ts"
import { NOTE } from "../index.ts"
import { openingOf, plainOf } from "../lines.ts"
import { alsoSaid, frameOf } from "../frame.ts"
import { comingUp } from "../lookup.ts"
import { clockOf, stampAt } from "../reading.ts"
import { everySaid } from "../settings.ts"
import { TESTID } from "../testids.ts"
import type { Now, Source } from "../wire.ts"
import { Line } from "./Line.tsx"
import { panelDoor } from "./panel-door.ts"

const CARD = "now-card rounded-surface border border-rule bg-panel p-3"

export const HEADING = "m-0 px-2 font-sans text-caption font-semibold uppercase tracking-[0.08em] text-muted mb-1"
const BUTTON = "rounded-control px-1.5 text-label text-muted hover:bg-ink/5 hover:text-ink"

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

function PlainList(props: { readonly source: Source }) {
  const plain = () => plainOf(props.source)
  return (
    <section class={CARD} data-testid={TESTID.nowSource} data-plugin={props.source.plugin} data-list={props.source.key}>
      <h2 class={HEADING}>{props.source.said}</h2>
      <ul class="m-0 list-none p-0">
        <For each={plain().shown} keyed={(line) => line.id}>{(line) => <li><Line line={line()} /></li>}</For>
      </ul>
      <Show when={plain().last}>
        {(last) => {
          // The source's whole list: inside olai, or another site in a new tab.
          const opening = () => openingOf(props.source.href)
          return (
            <Dynamic component={opening() === null ? "p" : "a"} href={opening()?.href}
              target={opening()?.kind === "outside" ? "_blank" : undefined}
              rel={opening()?.kind === "outside" ? "noopener noreferrer" : undefined}
              class="m-0 block px-2 py-1 text-caption text-muted no-underline hover:text-ink" data-testid={TESTID.nowRest}>{last()}</Dynamic>
          )
        }}
      </Show>
    </section>
  )
}

/** A frame section: a heading over lines, each with its source's name. */
function Section(props: { readonly said: string; readonly testid: string; readonly children: JSX.Element }) {
  return (
    <section class={`${CARD} mb-3`} data-testid={props.testid}>
      <h2 class={HEADING}>{props.said}</h2>
      <ul class="m-0 list-none p-0">{props.children}</ul>
    </section>
  )
}

function AgentLine(props: {
  readonly now: Now
  readonly today: string
  readonly seat: ((props: AgentLineProps) => JSX.Element) | undefined
  readonly pick: (engine: string) => void
  readonly refresh: () => void
  readonly asking: boolean
}) {
  const [engine, setEngine] = createSignal<string | undefined>(undefined)
  const chosen = () => engine() ?? props.now.engines[0]?.id
  /** What a running sort is reading: a line due on a later day is only coming
   *  up, so it is not among them and the count does not change when the sort
   *  ends. */
  const waiting = () => props.now.sources.reduce(
    (sum, source) => sum + source.items.filter((item) => !comingUp(item.at, props.today)).length, 0)
  const ticking = createNow()
  const LINE = "flex flex-wrap items-center gap-x-2 gap-y-1 rounded-surface border border-rule bg-panel px-3 py-1 text-label text-muted"
  return (
    // THE AGENTS THIS OLAI CAN START ARE CHAT'S, so an empty list is chat off,
    // and then there is no agent whatever was sorted before it went: the line
    // says so without waiting for a press, and the timer it would name is
    // doing nothing.
    <Show when={props.now.engines.length > 0} fallback={
      <div class={LINE} data-testid={TESTID.nowAgentLine} data-state="no-agent">
        <span class="text-ink">No agent is set up</span>
        <Show when={panelDoor()}>{(door) =>
          <button type="button" class={BUTTON} data-testid={TESTID.nowOpenPlugins} onClick={() => door().open("chat")}>Open plugins</button>}
        </Show>
        {/* With an agent picked the page draws the dashboard and counts, never
            a list, so the lists are only unsorted when none is picked. */}
        <Show when={props.now.agent === null}><span>The lists below are not sorted</span></Show>
      </div>
    }>
      <Show when={props.now.agent !== null} fallback={
        <div class={LINE} data-testid={TESTID.nowAgentLine} data-state="pick">
          <span class="text-ink">Pick an agent to sort this page</span>
          <select aria-label="Agent" class="bg-transparent text-caption text-muted" data-testid={TESTID.nowAgentPick}
            value={chosen()} onChange={(event) => setEngine(event.currentTarget.value)}>
            <For each={props.now.engines}>{(one) => <option value={one.id}>{one.name}</option>}</For>
          </select>
          <button type="button" disabled={props.asking || chosen() === undefined} data-testid={TESTID.nowSort}
            class="flex h-8 shrink-0 items-center justify-center rounded-control border border-transparent bg-accent px-3 text-label font-semibold text-paper hover:opacity-90"
            onClick={() => { const picked = chosen(); if (picked !== undefined) props.pick(picked) }}>Sort this page</button>
          <span class="basis-full">Reads what is listed below and your note <span class="font-mono text-caption">{NOTE}</span>. Sorts {everySaid(props.now.every)}, also while this page is closed.</span>
        </div>
      }>
        <div class={LINE} data-testid={TESTID.nowAgentLine} data-state={props.now.sorting !== null ? "sorting" : props.now.failed !== null ? "failed" : "sorted"}>
          <Show when={props.seat} fallback={<span class="text-ink" data-testid={TESTID.nowAgentName}>{props.now.agent?.name}</span>}>
            {(seat) => <Dynamic component={seat()} item={{ kind: "note", path: NOTE }} draws="agent" />}
          </Show>
          <span data-testid={TESTID.nowStanding}>
            <Show when={props.now.sorting === null} fallback={<>Working… reading {waiting()} items</>}>
              <Show when={props.now.failed === null} fallback={
                // The failure's clock time is a stamp rather than an age: it
                // says when a run gave up and does not go on counting.
                <><span class="text-doing">Could not update at {clockOf(props.now.failed?.at ?? "")}.</span> {props.now.failed?.said}</>
              }>
                <Show when={props.now.sorted !== null} fallback={<>Not sorted yet</>}>
                  <>Sorted {agoOf(props.now.sorted?.at ?? "", ticking())} · {props.now.sorted?.count} items</>
                </Show>
              </Show>
            </Show>
          </span>
          <Show when={panelDoor()} fallback={<span class="px-1.5" data-testid={TESTID.nowEvery}>{everySaid(props.now.every)}</span>}>
            {(door) => <button type="button" class={BUTTON} data-testid={TESTID.nowEvery} onClick={() => door().open("dashboard")}>{everySaid(props.now.every)}</button>}
          </Show>
          <button type="button" class={BUTTON} data-testid={TESTID.nowRefresh} disabled={props.asking || props.now.sorting !== null}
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
  /** Sources' whole lists drawn by their owners (`now.part`). */
  readonly parts: () => ReadonlyArray<NowPart>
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
  /** What needs the reader: a line due on a later day is only coming up. */
  const needing = () => props.now().sources.some((source) => source.items.some((item) => !comingUp(item.at, props.today())))
  const partOf = (key: string) => props.parts().find((one) => one.key === key)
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
  const answered = () => frame()?.counts.filter((one) => one.answers > 0) ?? []
  const also = () => frame()?.counts.filter((one) => one.waiting + one.fresh > 0) ?? []
  const withParts = () => props.now().sources.flatMap((source) => {
    const part = partOf(source.key)
    return part === undefined ? [] : [part]
  })
  // THE FRAME IS A FUNCTION OF THE WHOLE VALUE, so it takes the value whole:
  // it tracks the version the server moves on every change and reads the rest
  // untracked, rather than subscribing to every line of every list.
  const whole = createMemo(() => {
    props.now().version
    return untrack(() => snapshot(props.now()))
  }, { equals: false })
  const frame = createMemo(() => frameOf(whole(), CATALOGUE, props.today(), (key) => partOf(key) !== undefined))
  const ticking = createNow()
  return (
    <section class={`now-page min-h-full w-full bg-desk px-4 md:px-6 ${PAGE_INSET_TOP} pb-6 ${CLEARANCE}`} data-testid={TESTID.nowPage}>
      <header class="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 class="m-0 font-sans text-[1.5rem] font-semibold tracking-tight italic">Now</h1>
        <span class="text-body text-muted tabular-nums" data-testid={TESTID.nowDay} data-date={props.today()}>{feltOn(props.today(), props.today()).calendar} · {stampAt(ticking()).slice(11, 16)}</span>
        <div class="ml-auto min-w-0 max-w-full"><AgentLine now={props.now()} today={props.today()} seat={props.seat()} asking={asking()}
          pick={(engine) => ask(() => props.pick(engine))} refresh={() => ask(props.refresh)} /></div>
      </header>
      <Show when={refused()}>{(said) => <p class="m-0 text-label text-doing" data-testid={TESTID.nowRefused}>{said()}</p>}</Show>
      <Show when={frame() !== null} fallback={
        <>
          <Show when={props.now().read && !needing()}>
            <Empty line="Nothing needs you right now." />
          </Show>
          <div class="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(18rem,1fr))]">
            <For each={props.now().sources} keyed={(source) => source.key}>{(source) =>
              <Show when={partOf(source().key)} fallback={<Show when={source().items.length > 0}><PlainList source={source()} /></Show>}>
                {(part) => <Part part={part()} wide />}
              </Show>}
            </For>
          </div>
        </>
      }>
        {<>
          <Show when={answered().length > 0}>
            <Section said="Waiting on your answer" testid={TESTID.nowHeld}>
              <For each={answered()} keyed={(one) => one.key}>{(one) =>
                <li><Line line={{ id: one().key, label: one().said, detail: `${one().answers}`, tone: "notice", ...(one().answersHref === undefined ? {} : { href: one().answersHref }) }} /></li>}
              </For>
            </Section>
          </Show>
          <Show when={frame()!.shown.length === 0 && frame()!.counts.length === 0}>
            <Empty line="Nothing needs you right now." />
          </Show>
          <WidgetGrid shown={frame()!.shown} drawings={DRAWINGS} Link={Link} now={stampAt(ticking())}>
            <Show when={also().length > 0}>
              <Section said="Also waiting" testid={TESTID.nowAlso}>
                <For each={also()} keyed={(one) => one.key}>{(one) =>
                  <li><Line line={{ id: one().key, label: one().said, detail: alsoSaid(one()), ...(one().href === undefined ? {} : { href: one().href }) }} /></li>}
                </For>
              </Section>
            </Show>
          </WidgetGrid>
          <For each={withParts()} keyed={(part) => part.key}>{(part) => <Part part={part()} />}</For>
        </>}
      </Show>
    </section>
  )
}
