/**
 * THE NOW PAGE — the heading, the agent's line, and what is waiting, as a
 * board of cards as wide as its pane.
 *
 * NOW NEEDS AN AGENT. With one picked, the page is the dashboard the agent
 * composed, drawn by the widget kit on that board: the day across the top, a
 * timeline down the side, and the rest in the main column. Around it is a
 * frame that is olai's own and only counts: per list, how many lines no widget
 * shows. With none picked, the page is the line asking for one, and the parts
 * other plugins draw (the Agenda): no list of its own.
 */
import { CLEARANCE, PAGE_INSET_TOP } from "olai-plugin-layout/clearance"
import { DRAWINGS, type LinkComponent, WidgetGrid } from "@olai/widgets/solid"
import { CATALOGUE, feltOn } from "@olai/widgets"
import { Empty } from "@olai/web/client/Empty.tsx"
import { agoOf, createNow } from "@olai/web/client/ago.ts"
import { Dynamic, type JSX } from "@solidjs/web"
import { createMemo, createSignal, For, Show, snapshot, untrack } from "solid-js"

import type { AgentLineProps, NowChatProps, NowPart } from "../index.ts"
import { NOTE } from "../index.ts"
import { openingOf } from "../lines.ts"
import { alsoSaid, frameOf } from "../frame.ts"
import { clockOf, stampAt } from "../reading.ts"
import { everySaid } from "../settings.ts"
import { TESTID } from "../testids.ts"
import type { Now } from "../wire.ts"
import { Line } from "./Line.tsx"
import { panelDoor } from "./panel-door.ts"

const CARD = "now-card rounded-surface border border-rule bg-panel p-3"

/** The note the chat in the page's seat belongs to. */
const ITEM = { kind: "note", path: NOTE } as const

const HEADING = "m-0 px-2 font-sans text-caption font-semibold uppercase tracking-[0.08em] text-muted mb-1"
const BUTTON = "rounded-control px-1.5 text-label text-muted hover:bg-ink/5 hover:text-ink"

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

function AgentLine(props: {
  readonly now: Now
  readonly seat: ((props: AgentLineProps) => JSX.Element) | undefined
  readonly pick: (engine: string) => void
  readonly refresh: () => void
  readonly asking: boolean
}) {
  const [engine, setEngine] = createSignal<string | undefined>(undefined)
  const chosen = () => engine() ?? props.now.engines[0]?.id
  /** A press is reading its lists, and no update runs yet. */
  const reading = () => props.now.reading !== null && props.now.updating === null
  const ticking = createNow()
  const LINE = "flex flex-wrap items-center gap-x-2 gap-y-1 rounded-surface border border-rule bg-panel px-3 py-1 text-label text-muted"
  return (
    // THE AGENTS THIS OLAI CAN START ARE CHAT'S, so an empty list is chat off,
    // and then there is no agent whatever was updated before it went: the line
    // says so without waiting for a press, and the timer it would name is
    // doing nothing.
    <Show when={props.now.engines.length > 0} fallback={
      <div class={LINE} data-testid={TESTID.nowAgentLine} data-state="no-agent">
        <span class="text-ink">No agent is set up</span>
        <Show when={panelDoor()}>{(door) =>
          <button type="button" class={BUTTON} data-testid={TESTID.nowOpenPlugins} onClick={() => door().open("chat")}>Open plugins</button>}
        </Show>
      </div>
    }>
      <Show when={props.now.agent !== null} fallback={
        <div class={LINE} data-testid={TESTID.nowAgentLine} data-state={reading() ? "reading" : "pick"}>
          <span class="text-ink">{reading() ? READING_SAID : "Pick an agent for this page"}</span>
          <select aria-label="Agent" class="bg-transparent text-caption text-muted" data-testid={TESTID.nowAgentPick}
            value={chosen()} onChange={(event) => setEngine(event.currentTarget.value)}>
            <For each={props.now.engines}>{(one) => <option value={one.id}>{one.name}</option>}</For>
          </select>
          <button type="button" disabled={props.asking || reading() || chosen() === undefined} data-testid={TESTID.nowUpdate}
            class="flex h-8 shrink-0 items-center justify-center rounded-control border border-transparent bg-accent px-3 text-label font-semibold text-paper hover:opacity-90"
            onClick={() => { const picked = chosen(); if (picked !== undefined) props.pick(picked) }}>Update this page</button>
          <span class="basis-full">It updates this page from your lists and your note <span class="font-mono text-caption">{NOTE}</span>, {everySaid(props.now.every)}, also while the page is closed. You can talk to it here; it changes your notes and mail only when you ask.</span>
        </div>
      }>
        <div class={LINE} data-testid={TESTID.nowAgentLine}
          data-state={props.now.updating !== null ? "updating" : reading() ? "reading" : props.now.failed !== null ? "failed" : "updated"}>
          <Show when={props.seat} fallback={<span class="text-ink" data-testid={TESTID.nowAgentName}>{props.now.agent?.name}</span>}>
            {(seat) => <Dynamic component={seat()} item={{ kind: "note", path: NOTE }} draws="agent" />}
          </Show>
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
                  <Show when={props.now.updated !== null} fallback={<>Not updated yet</>}>
                    <>Updated {agoOf(props.now.updated?.at ?? "", ticking())} · {props.now.updated?.count} items</>
                  </Show>
                </Show>
              </Show>
            </Show>
          </span>
          <Show when={panelDoor()} fallback={<span class="px-1.5" data-testid={TESTID.nowEvery}>{everySaid(props.now.every)}</span>}>
            {(door) => <button type="button" class={BUTTON} data-testid={TESTID.nowEvery} onClick={() => door().open("dashboard")}>{everySaid(props.now.every)}</button>}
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
  const parts = () => {
    const order = props.now().lists.map((one) => one.key)
    const at = (key: string) => order.includes(key) ? order.indexOf(key) : order.length
    return [...props.parts()].sort((a, b) => at(a.key) - at(b.key))
  }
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
  const ticking = createNow()
  /** THE CARD ITSELF, decided once: the column the page reserves and the card
   *  drawn in it answer the same question, so a chat that is off leaves no
   *  empty seat. */
  const card = () => props.now().agent !== null ? props.chat() : undefined
  return (
    // THE PAGE IS THE CONTAINER, and the inset is INSIDE it: a container
    // query measures the content box, so padding on this very element would
    // make the page report itself narrower than it is. What the query decides
    // is where the chat goes (`./all.css`), and it is the page's width that
    // decides it — never the window's.
    <section class="now-page min-h-full w-full bg-desk" data-testid={TESTID.nowPage}>
      <div class={`px-4 md:px-6 ${PAGE_INSET_TOP} pb-6 ${CLEARANCE}`}>
      <header class="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 class="m-0 font-sans text-[1.5rem] font-semibold tracking-tight italic">Now</h1>
        <span class="text-body text-muted tabular-nums" data-testid={TESTID.nowDay} data-date={props.today()}>{feltOn(props.today(), props.today()).calendar} · {stampAt(ticking()).slice(11, 16)}</span>
        <div class="ml-auto min-w-0 max-w-full"><AgentLine now={props.now()} seat={props.seat()} asking={asking()}
          pick={(engine) => ask(() => props.pick(engine))} refresh={() => ask(props.refresh)} /></div>
      </header>
      <Show when={refused()}>{(said) => <p class="m-0 text-label text-doing" data-testid={TESTID.nowRefused}>{said()}</p>}</Show>
      <Show when={frame()} fallback={
        // NO AGENT PICKED: one column, and the parts as they were — there is no
        // chat until an update opens one.
        <div class="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(18rem,1fr))]">
          <For each={parts()} keyed={(part) => part.key}>{(part) => <Part part={part()} wide />}</For>
        </div>
      }>
        {(shown) => (
          /* THE PAGE MEASURED ON ITS OWN WIDTH (a container query, `./all.css`),
             never the window: the board and the Agenda are one column until
             there is room for the chat beside them, and the chat is a card on
             the right at that width only. THE THREE ARE IN READING ORDER in
             the DOM — board, chat, parts — and the grid places them, so the
             order a person reads and the order Tab visits are one. */
          <div class="now-columns" data-chat={card() === undefined ? undefined : ""}>
            <div class="now-board">
                <Show when={shown().shown.length === 0 && shown().counts.length === 0 && props.now().updating === null && props.now().reading === null}>
                  <Empty line="Nothing needs you right now." />
                </Show>
              <WidgetGrid shown={shown().shown} drawings={DRAWINGS} Link={Link} now={stampAt(ticking())}>
                <Show when={shown().counts.length > 0}>
                  <section class={`${CARD} mb-3`} data-testid={TESTID.nowAlso}>
                    <h2 class={HEADING}>Also waiting</h2>
                    <ul class="m-0 list-none p-0">
                      <For each={shown().counts} keyed={(one) => one.key}>{(one) =>
                        <li><Line line={{ id: one().key, label: one().said, detail: alsoSaid(one()), ...(one().href === undefined ? {} : { href: one().href }) }} /></li>}
                      </For>
                    </ul>
                  </section>
                </Show>
              </WidgetGrid>
            </div>
            <Show when={card()}>
              {(chat) => (
                <div class="now-chat" data-testid={TESTID.nowChat}>
                  <Dynamic component={chat()} item={ITEM} />
                </div>
              )}
            </Show>
            <div class="now-parts">
              <For each={parts()} keyed={(part) => part.key}>{(part) => <Part part={part()} />}</For>
            </div>
          </div>
        )}
      </Show>
      </div>
    </section>
  )
}
