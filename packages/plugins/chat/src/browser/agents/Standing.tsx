import { createSignal, lazy, Loading, Show } from "solid-js"
import { type MenuOpening, openingOfPress } from "@olai/web/client/menu-focus.ts"
import { OFFER_REVEAL } from "@olai/ui-primitives/touch.ts"
import { QUIET_PILL } from "@olai/web/client/pill.ts"
import { DOT } from "@olai/web/client/readout.ts"
import { agoOf } from "@olai/web/client/ago.ts"
import { createTicking, MINUTE } from "@olai/web/client/clock.ts"
import { runAsync } from "@olai/web/client/run.ts"
import { FetchingLine } from "../chat/Fetching.tsx"
import { Tip } from "@olai/web/client/Tip.tsx"
import { AgentMark } from "../chat/AgentMark.tsx"
import { createNow, outFor } from "../chat/elapsed.ts"
import { chatWire } from "../wire.ts"
import { TESTID } from "../../testids.ts"
import { useAgents } from "./answered.tsx"
import { LOOK, talking, type Row } from "./roster.ts"
import { fold, unfold, unfolded } from "./folding.ts"
import { revealRow } from "./focus.ts"
import { usePageWide } from "@olai/ui-primitives/wide.ts"
const EngineMenu = lazy(() => import("./EngineMenu.tsx"))

export function Standing(props: { readonly node: string; readonly record?: string }) {
  const roster = useAgents()
  const wide = usePageWide()
  const [starting, setStarting] = createSignal(false)
  const [menu, setMenu] = createSignal<{ readonly at: HTMLElement; readonly opening: MenuOpening } | null>(null)
  const start = async (agent: string) => {
    if (starting()) return
    setMenu(null)
    setStarting(true)
    // THE PRESS IS A FACT THE ROSTER KEEPS from here until it is answered
    // ({@link ./starts.ts}), which is what puts the wait and the reason on
    // screen: this row draws nothing of a conversation until one exists, and
    // an agent that has to be downloaded first takes minutes.
    const ticket = roster.starts.began(props.node, agent)
    try {
      const result = await runAsync(chatWire().procedures.conversation.startAgentSession({ node: props.node, agent }))
      if (result._tag === "Success") {
        roster.starts.ended(props.node, null)
        if (wide()) {
          if (roster.starts.isLatest(ticket)) revealRow(props.node)
        } else unfold(props.record ?? props.node)
      }
      else roster.starts.ended(props.node, result.failure.message)
    } finally { setStarting(false) }
  }
  /** The download this press is waiting on, as the server last reported it on
   *  the engine's own row — `null` while nothing is being fetched, which is
   *  every ordinary start. */
  const waiting = () => {
    const attempt = roster.starts.at(props.node)
    if (attempt === null || attempt.kind !== "starting") return null
    const engine = roster.standings().find(one => one.id === attempt.engine)
    if (engine === undefined || engine.standing === "not-here" || engine.fetching === undefined) return null
    return { name: engine.name, fetching: engine.fetching }
  }
  const refused = () => {
    const attempt = roster.starts.at(props.node)
    return attempt !== null && attempt.kind === "failed" ? attempt.why : null
  }
  // A STANDING IS INFORMATION and is drawn on every device, whatever the
  // engines: a row whose agent is working, or waiting on you, says so. The
  // START is an OFFER, and only one that works: none without an engine to
  // start, and on a phone none until this row is the one tapped
  // (`OFFER_REVEAL`) — the `•••` menu and a long press carry it as well.
  return <>
    <Show when={roster.at(props.node)} fallback={
      <Show when={roster.engines().length > 0}>
        <button type="button" class={`${QUIET_PILL} ${OFFER_REVEAL} gap-1 border-dashed whitespace-nowrap`}
          data-testid={TESTID.agentStart} data-agent={props.node} disabled={starting()}
          onMouseDown={event => event.preventDefault()}
          onClick={event => {
            event.stopPropagation()
            // Availability decides the gesture, not how many engine plugins
            // shipped: one engine starts at once, several ask which.
            const only = roster.only()
            if (only !== null) void start(only.id)
            else setMenu({ at: event.currentTarget, opening: openingOfPress(event) })
          }}><AgentMark id={roster.engines()[0]?.id ?? ""} />Start an agent</button>
      </Show>
    }>{agent => <AgentStanding row={agent()} fold={props.record ?? props.node} />}</Show>
    {/* THE BOUNDARY IS DRAWN WITH THE ROW, not with the menu: one made the
        moment a press lands has never revealed, so it shows its fallback for
        the few milliseconds the chunk takes — a flicker under the pointer.
        Revealed once, it holds the change instead. */}
    <Loading><Show when={menu()}>{anchor => <EngineMenu anchor={anchor().at} opening={anchor().opening} engines={roster.standings()}
      close={() => setMenu(null)} pick={agent => void start(agent)} />}</Show></Loading>
    <Show when={waiting()}>{wait =>
      <FetchingLine name={wait().name} fetching={wait().fetching} agent={props.node} />}</Show>
    {/* WHY NOTHING STARTED, and it STAYS. Not `SaidLine`: that line clears
        itself after six seconds (`@olai/web/client/saying.ts`), and the words
        a refused download comes back with — the index's own HTTP answer, Nix's
        own sentence — are the whole of what the person who pressed is owed.
        It carries the node as well, because two rows can be waiting. The next
        press takes it away ({@link ./starts.ts}). */}
    <Show when={refused()}>{why =>
      <p class="m-0 text-label text-alarm" data-testid={TESTID.chatStartTrouble} data-agent={props.node}
        data-tone="alarm" role="alert" aria-live="assertive">{why()}</p>}</Show>
  </>
}

/**
 * THE WORDS A STANDING IS MADE OF — the engine's mark, the tone's dot, the
 * one-word label, the time a busy agent has been out or an asleep one has
 * been quiet, and the sentence that says what the word means.
 *
 * A FRAGMENT AND NOT A CONTROL, so the same reading can be a button (a row's
 * fold, below) or a readout inside somebody else's button — the line at the
 * top of a note, whose press opens the conversation beside the page rather
 * than unfolding it here (`./NoteLine.tsx`). A button inside a button is not
 * a thing a browser will draw, and two spellings of *Asleep · 4m* would
 * drift the first time one of them learned a new standing.
 */
export function StandingWords(props: { readonly row: Row }) {
  const busy = () => props.row.standing === "working" || props.row.standing === "waking"
  const now = createNow(busy)
  const age = createTicking(MINUTE, () => props.row.standing === "asleep")
  const look = () => LOOK[props.row.standing]
  return <>
    <AgentMark id={props.row.engine} /><span class={`${DOT} ${look().dot}`} aria-hidden="true" />
    {look().label}
    <Show when={busy() && props.row.since}>{since => <span class="tabular-nums"> · {outFor(since(), now())}</span>}</Show>
    <Show when={props.row.standing === "asleep" && props.row.said}>{said => <span class="tabular-nums"> · {agoOf(said().at, age())}</span>}</Show>
    {/* WHAT THE STANDING MEANS, which the one-word label does not say —
        "Waiting" against "the agent asked you something". It was the
        `title`'s alone, so it rides the control's own name after the words
        a person reads. */}
    <span class="sr-only"> — {look().detail}</span>
  </>
}

/** How a chat stands, as one press that folds and unfolds it. `fold` is the
 *  fold it opens: the drawn row's own beside a row (not the chat row's id when
 *  a chat row elsewhere stands for this one). */
export function AgentStanding(props: { readonly row: Row; readonly fold: string }) {
  const wide = usePageWide()
  const look = () => LOOK[props.row.standing]
  // The mousedown preventDefault below keeps the pointer's press on this
  // button from blurring the editor so the fold stays where the reader types.
  return <Tip text={look().detail}>
    <button type="button" class={["inline-flex items-center gap-1 whitespace-nowrap rounded-control px-1.5 text-caption text-muted enabled:hover:bg-ink/5 enabled:hover:text-ink",
      { "text-doing": props.row.standing === "needs-you" }]}
      disabled={!talking(props.row)}
      data-testid={TESTID.agentStanding} data-agent={props.row.id} data-standing={props.row.standing}
      aria-expanded={talking(props.row) ? (unfolded(props.fold) ? "true" : "false") : undefined}
      onMouseDown={event => event.preventDefault()}
      onClick={event => {
        event.stopPropagation()
        if (wide()) revealRow(props.row.id)
        else if (unfolded(props.fold)) fold(props.fold)
        else unfold(props.fold)
      }}>
      <StandingWords row={props.row} />
    </button>
  </Tip>
}
