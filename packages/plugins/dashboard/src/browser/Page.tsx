/**
 * THE NOW PAGE — the heading, the agent's line, and what is waiting.
 *
 * Sorted, the page is the dashboard the agent composed, drawn by the widget
 * kit, inside a frame that is olai's own: chats waiting on your answer that no
 * widget shows above it, what is new since the last sort and one line per
 * source counting what no widget shows under it. Not sorted, it is a heading
 * per source with its plain list.
 */
import { CLEARANCE, PAGE_INSET_TOP } from "olai-plugin-layout/clearance"
import { DRAWINGS, type LinkComponent, WidgetGrid } from "@olai/widgets/solid"
import { CATALOGUE } from "@olai/widgets"
import { Empty } from "@olai/web/client/Empty.tsx"
import { Dynamic, type JSX } from "@solidjs/web"
import { createMemo, createSignal, For, Show, snapshot, untrack } from "solid-js"

import type { AgentLineProps, NowPart } from "../index.ts"
import { NOTE } from "../index.ts"
import { openingOf, plainOf } from "../lines.ts"
import { frameOf } from "../frame.ts"
import { comingUp, type WaitingItem } from "../lookup.ts"
import { everySaid } from "../settings.ts"
import { TESTID } from "../testids.ts"
import type { Now, Source } from "../wire.ts"
import { Line } from "./Line.tsx"
import { panelDoor } from "./panel-door.ts"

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
    <section class="mt-4 mb-6" data-testid={TESTID.nowSource} data-plugin={props.source.plugin} data-list={props.source.key}>
      <h2 class={HEADING}>{props.source.said}</h2>
      <ul class="m-0 list-none p-0">
        <For each={plain().shown} keyed={(line) => line.id}>{(line) => <li><Line line={line()} /></li>}</For>
      </ul>
      <Show when={plain().last}>
        {(last) => (
          <Dynamic component={props.source.href === undefined ? "p" : "a"} href={props.source.href}
            class="m-0 block px-2 py-1 text-caption text-muted no-underline hover:text-ink" data-testid={TESTID.nowRest}>{last()}</Dynamic>
        )}
      </Show>
    </section>
  )
}

/** A frame section: a heading over lines, each with its source's name. */
function Section(props: { readonly said: string; readonly testid: string; readonly children: JSX.Element }) {
  return (
    <section class="mt-4 mb-6" data-testid={props.testid}>
      <h2 class={HEADING}>{props.said}</h2>
      <ul class="m-0 list-none p-0">{props.children}</ul>
    </section>
  )
}

const agoOf = (at: string, now: number): string => {
  const minutes = Math.max(0, Math.round((now - Date.parse(at)) / 60_000))
  if (minutes < 1) return "just now"
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`
  const hours = Math.round(minutes / 60)
  return hours < 24 ? `${hours} hour${hours === 1 ? "" : "s"} ago` : `${Math.round(hours / 24)} days ago`
}
const clockOf = (at: string): string => {
  const date = new Date(at)
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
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
  const items = () => props.now.sources.reduce((sum, source) => sum + source.items.length, 0)
  const LINE = "relative mb-2 flex flex-wrap items-center gap-2 border-y border-rule py-2 text-label text-muted mx-2"
  return (
    <Show when={props.now.agent !== null} fallback={
      <Show when={props.now.engines.length > 0} fallback={
        <div class={LINE} data-testid={TESTID.nowAgentLine} data-state="no-agent">
          <span class="text-ink">No agent is set up</span>
          <Show when={panelDoor()}>{(door) =>
            <button type="button" class={BUTTON} data-testid={TESTID.nowOpenPlugins} onClick={() => door().open("chat")}>Open plugins</button>}
          </Show>
          <span class="h-px flex-1 bg-rule" aria-hidden="true" />
          <span>The lists below are not sorted</span>
        </div>
      }>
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
      </Show>
    }>
      {(
        <div class={LINE} data-testid={TESTID.nowAgentLine} data-state={props.now.sorting !== null ? "sorting" : props.now.failed !== null ? "failed" : "sorted"}>
          <Show when={props.seat} fallback={<span class="text-ink" data-testid={TESTID.nowAgentName}>{props.now.agent?.name}</span>}>
            {(seat) => <Dynamic component={seat()} item={{ kind: "note", path: NOTE }} />}
          </Show>
          <span data-testid={TESTID.nowStanding}>
            <Show when={props.now.sorting === null} fallback={<>Working… reading {items()} items</>}>
              <Show when={props.now.failed === null} fallback={
                <><span class="text-doing">Could not update at {clockOf(props.now.failed?.at ?? "")}.</span> {props.now.failed?.said}</>
              }>
                <Show when={props.now.sorted !== null} fallback={<>Not sorted yet</>}>
                  <>Sorted {agoOf(props.now.sorted?.at ?? "", Date.now())} · {props.now.sorted?.count} items</>
                </Show>
              </Show>
            </Show>
          </span>
          <span class="h-px flex-1 bg-rule" aria-hidden="true" />
          <Show when={panelDoor()} fallback={<span class="px-1.5" data-testid={TESTID.nowEvery}>{everySaid(props.now.every)}</span>}>
            {(door) => <button type="button" class={BUTTON} data-testid={TESTID.nowEvery} onClick={() => door().open("dashboard")}>{everySaid(props.now.every)}</button>}
          </Show>
          <button type="button" class={BUTTON} data-testid={TESTID.nowRefresh} disabled={props.asking || props.now.sorting !== null}
            onClick={() => props.refresh()}>{props.now.failed !== null ? "Try again" : "Refresh"}</button>
          <a class={`${BUTTON} no-underline`} href={`/chat/${NOTE}`} data-testid={TESTID.nowOpenChat}>Open chat ›</a>
        </div>
      )}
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
  const ask = (work: () => Promise<string | null>) => {
    setAsking(true)
    setRefused(null)
    void work().then((said) => setRefused(said), (error) => setRefused(String(error))).finally(() => setAsking(false))
  }
  /** What needs the reader: a line due on a later day is only coming up. */
  const needing = () => props.now().sources.some((source) => source.items.some((item) => !comingUp(item.at, props.today())))
  const partOf = (key: string) => props.parts().find((one) => one.key === key)
  /** A source with a part is drawn by its owner, in its place. */
  const Part = (part: { readonly part: NowPart }) => (
    <div data-testid={TESTID.nowPart} data-key={part.part.key} class="mt-4 mb-6">
      <Dynamic component={part.part.Part}
        arrived={props.arrived() === part.part.word}
        filter={props.arrived() === part.part.word ? props.filter() : ""}
        narrow={(filter: string) => props.narrow(part.part.word, filter)} />
    </div>
  )
  const fresh = () => frame()?.fresh ?? []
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
  const frame = createMemo(() => frameOf(whole(), CATALOGUE, props.today()))
  const lineOf = (item: WaitingItem) => ({
    id: item.id, label: item.label,
    ...(item.detail === undefined ? {} : { detail: item.detail }),
    ...(item.href === undefined ? {} : { href: item.href }),
    ...(item.tone === undefined ? {} : { tone: item.tone }),
  })
  return (
    <section class={`now-page mx-auto w-full max-w-3xl px-4 ${PAGE_INSET_TOP} pb-6 ${CLEARANCE}`} data-testid={TESTID.nowPage}>
      <header class="mb-4 flex items-baseline gap-3">
        <h1 class="m-0 font-sans text-display font-semibold tracking-tight italic">Now</h1>
        <span class="text-body text-muted tabular-nums" data-testid={TESTID.nowDay} data-date={props.today()}>{props.today()}</span>
      </header>
      <div class="-mx-2" style={{ "max-width": "46rem" }}>
        <AgentLine now={props.now()} seat={props.seat()} asking={asking()}
          pick={(engine) => ask(() => props.pick(engine))} refresh={() => ask(props.refresh)} />
        <Show when={refused()}>{(said) => <p class="m-0 px-2 text-label text-doing" data-testid={TESTID.nowRefused}>{said()}</p>}</Show>
        <Show when={frame() !== null} fallback={
          <>
            <Show when={props.now().read && !needing()}>
              <Empty line="Nothing needs you right now." />
            </Show>
            <For each={props.now().sources} keyed={(source) => source.key}>{(source) =>
              <Show when={partOf(source().key)} fallback={<Show when={source().items.length > 0}><PlainList source={source()} /></Show>}>
                {(part) => <Part part={part()} />}
              </Show>}
            </For>
          </>
        }>
          {<>
            <Show when={frame()!.held.length > 0}>
              <Section said="Waiting on your answer" testid={TESTID.nowHeld}>
                <For each={frame()!.held} keyed={(item) => item.id}>{(item) => <li><Line line={lineOf(item())} source={item().source} /></li>}</For>
              </Section>
            </Show>
            <Show when={frame()!.shown.length === 0}>
              <Empty line="Nothing needs you right now." />
            </Show>
            <div class="mx-2 now-widgets">
              <WidgetGrid shown={frame()!.shown} drawings={DRAWINGS} Link={Link} />
            </div>
            <Show when={fresh().length > 0}>
              <Section said="New since it last looked" testid={TESTID.nowFresh}>
                <For each={fresh()} keyed={(item) => item.id}>{(item) => <li><Line line={lineOf(item())} source={item().source} /></li>}</For>
              </Section>
            </Show>
            <For each={withParts()} keyed={(part) => part.key}>{(part) => <Part part={part()} />}</For>
            <Show when={frame()!.also.filter((one) => partOf(one.source.key) === undefined).length > 0}>
              <Section said="Also waiting" testid={TESTID.nowAlso}>
                <For each={frame()!.also.filter((one) => partOf(one.source.key) === undefined)} keyed={(one) => one.source.key}>{(one) =>
                  <li><Line line={{ id: one().source.key, label: one().source.said, detail: `${one().count} waiting`, ...(one().source.href === undefined ? {} : { href: one().source.href }) }} /></li>}
                </For>
              </Section>
            </Show>
          </>}
        </Show>
      </div>
    </section>
  )
}
