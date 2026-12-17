import { useAgents } from "./answered.tsx"
import { createEffect, createSignal, createUniqueId, Show, untrack } from "solid-js"
import type { JSX } from "@solidjs/web"
import { agentIn } from "olai-plugin-chat/wire"
import { Link } from "olai-plugin-navigation/routing"
import { atNode } from "olai-plugin-navigation/routes"
import { AgentMark } from "../chat/AgentMark.tsx"
import { Model } from "../chat/Model.tsx"
import { usageOf } from "../chat/usage.ts"
import { LIVE_DOT } from "../chat/live.ts"
import { busyIn } from "../chat/busy.ts"
import { CloseAgent } from "./CloseAgent.tsx"
import { Identity } from "./Identity.tsx"
import { AgentAbove } from "./AgentAbove.tsx"
import { FreshStart } from "./FreshStart.tsx"
import type { Chat } from "../chat/state.ts"
import { TESTID } from "../../testids.ts"
import { Tip } from "@olai/web/client/Tip.tsx"
import { LAYER } from "@olai/web/client/layer.ts"
import { LINE_VERB } from "./verb.ts"
import { itemOf } from "@olai/format"
import { ChatBeside } from "./ChatBeside.tsx"

/**
 * `foot` is a chat page's STATUS BAR (`./ChatPage.tsx`): the same line drawn
 * between the conversation and the box somebody types in, on a desktop. There
 * it is FOLDED: the bar keeps the engine mark and name, the turn's words, the
 * context usage and one **Model & controls** button, and the panel that
 * button opens in the page holds everything else — the sign-in and the model,
 * the standing strips stacked (`../chat/Strips.tsx`'s `Strips`), the way
 * beside the item and to its outline, *Fresh start* and *Close*. Every other
 * drawing — a fold, a node's page, a note's line and a phone's chat page —
 * draws the whole line, never folded.
 */
export function AgentLine(props: {
  readonly chat: Chat
  readonly node: string
  readonly page?: boolean
  readonly own?: boolean
  readonly noBeside?: boolean
  readonly foot?: boolean
  readonly folded?: boolean
  readonly controls?: AgentLineControls
}) {
  const state = () => props.chat.state()
  const doing = () => busyIn(state())
  /** How the turn stands, in two words — `null` while there is nothing to say. */
  const turn = () => {
    const kind = doing()?.kind
    return kind === "working" ? "Working…" : kind === "waiting" ? "Waiting on you" : kind === "starting" && props.foot ? "Starting…" : null
  }
  const panelId = createUniqueId()
  return <div
    class={["relative flex flex-wrap items-center gap-2 border-rule bg-desk/50 px-3 py-1.5 text-label text-muted",
      { "border-t": props.foot === true, "border-b": props.foot !== true, "rounded-t-surface": props.page !== true }]}
    data-testid={props.foot ? TESTID.chatStatusBar : undefined}
  >
    <Show when={agentIn(state())}>{agent => <span class="inline-flex items-center gap-1" data-testid={TESTID.chatAgent} data-agent={agent().id}>
      <AgentMark id={agent().id} />{agent().name}
      {/* WHICH COPY IS RUNNING, for a person who downloaded it: the version is
          a fact about the program rather than about the conversation, so it
          rides the name quietly and says nothing at all for an agent olai did
          not download (`../../wire/members.ts` says when it is there). */}
      <Show when={agent().version}>{version => <>
        <span aria-hidden="true">·</span>
        <span class="text-muted/80" data-testid={TESTID.agentVersion}>{version()}</span>
      </>}</Show>
    </span>}</Show>
    <Show when={props.folded !== true}><AgentLineSettings chat={props.chat} /></Show>
    {/* WHAT THE NUMBER IS. The percentage alone names nothing, so the words
        ride an sr-only companion AFTER the chip — outside it, because a
        scenario reads the chip's own text — and the tip is the pointer's
        half of the same sentence. */}
    <Show when={usageOf(state().usage)}>{usage => <Tip text="Context used" say>
      <span data-testid={TESTID.chatUsage}>{usage()}</span>
    </Tip>}</Show>
    <Show when={turn()}>{words =>
      <span class="flex items-center gap-1 text-doing" data-testid={TESTID.chatWorking} aria-live="polite"><span class={LIVE_DOT} aria-hidden="true" />{words()}</span>
    }</Show>
    <span class="flex-1" />
    <Show when={props.folded === true} fallback={
      <AgentLineActions chat={props.chat} node={props.node} page={props.page} own={props.own} noBeside={props.noBeside} />
    }>
      <Show when={props.controls}><>
        <ControlsTrigger controls={props.controls!} panelId={panelId} />
        <Show when={props.controls!.open()}>
          <ControlsPanel id={panelId} controls={props.controls!} />
        </Show>
      </></Show>
    </Show>
  </div>
}

/** WHO, after the agent's name — and only for an agent that says
 *  (`../chat/identityChip.ts` has both rules) — and the model it runs on, or
 *  what stands in its place. Drawn on the line in the fold and the phone's
 *  head, and in the folded bar's panel. */
export function AgentLineSettings(props: { readonly chat: Chat }) {
  const state = () => props.chat.state()
  const doing = () => busyIn(state())
  return <>
    {/* Pressable exactly where the handshake offered a way in AND no sign-in
        row is already on screen: `signIn(null)` replaces that row with a
        chooser, which would hide a terminal login quietly waiting for its
        code. `/login` has the same hole and the chip is one click from the
        row, so the chip does not add one. */}
    <Show when={state().identity}>{identity => <Identity
      chat={props.chat}
      identity={identity}
      pressable={(agentIn(state())?.methods.length ?? 0) > 0 && state().signIn === null}
    />}</Show>
    <Show when={state().model || state().settings.length > 0} fallback={<Show when={doing() === null || doing()?.kind === "starting"}><span>{doing()?.kind === "starting" ? "Starting…" : state().status === "off" ? "Not set up" : state().status === "gone" ? "Not running" : "Ready"}</span></Show>}><Model chat={props.chat} name={state().model ?? "Settings"} /></Show>
  </>
}

/** THE VERBS BESIDE THE CONVERSATION: where it stands beside its item, the
 *  way to its outline, *Fresh start* and *Close*. Drawn on the full line and
 *  in the folded bar's panel. */
export function AgentLineActions(props: { readonly chat: Chat; readonly node: string; readonly page?: boolean; readonly own?: boolean; readonly noBeside?: boolean }) {
  const agents = useAgents()
  return <>
    <AgentAbove node={props.node} />
    {/* THIS CONVERSATION, BESIDE WHAT IT IS ABOUT — offered on every line
        drawn where the item itself is (a fold, a node's page, the line at the
        top of a note), and never on the chat's own page, whose head carries
        the opposite verb (`./ChatPage.tsx`'s item line, which is where the
        way back has to be: it is the one line that stays pinned on every
        screen). `own` is how that page says the line is its own. */}
    <Show when={!props.own && !props.noBeside}>
      <ChatBeside item={itemOf(props.node)} class={`hidden md:inline-flex ${LINE_VERB}`} />
    </Show>
    <Show when={!props.page}><Link route={atNode(props.node)} class={`inline-flex items-center ${LINE_VERB}`}>Show in outline ›</Link></Show>
    <Show when={agents.at(props.node)}>
      {agent => <>
        <FreshStart agent={agent()} page={props.page} />
        <CloseAgent node={props.node} />
      </>}
    </Show>
  </>
}

/** WHAT THE FOLDED BAR'S BUTTON OPENS: the controls of the conversation, as
 *  one panel, built where the conversation already is (`./Page.tsx`). */
export interface AgentLineControls {
  readonly open: () => boolean
  readonly toggle: () => void
  readonly setTrigger: (el: HTMLElement | undefined) => void
  readonly listRef: () => (el: HTMLElement) => void
  readonly Panel: () => JSX.Element
}

/** The button that opens the controls panel — its trigger is handed to the
 *  picker while the button is mounted, and cleared when it leaves. */
function ControlsTrigger(props: { readonly controls: AgentLineControls; readonly panelId: string }) {
  const [el, setEl] = createSignal<HTMLButtonElement>()
  createEffect(el, (node) => {
    if (node === undefined) return
    props.controls.setTrigger(node)
    return () => props.controls.setTrigger(undefined)
  })
  return <button type="button" ref={setEl}
    class="inline-flex shrink-0 items-center rounded-control px-1.5 text-label text-muted hover:bg-ink/5 hover:text-ink"
    data-testid={TESTID.chatModelControls}
    aria-expanded={props.controls.open() ? "true" : "false"}
    aria-controls={props.panelId}
    onClick={() => props.controls.toggle()}>Model &amp; controls</button>
}

/** The panel itself, hung from the bar's own box above the box a person types
 *  in. `listRef` is the picker's, made here inside the `<Show>` that draws the
 *  panel so the picker forgets the element when it leaves. */
function ControlsPanel(props: { readonly id: string; readonly controls: AgentLineControls }) {
  // The controls are the page's one object for as long as it stands, so they
  // are read once here rather than tracked through the prop.
  const controls = untrack(() => props.controls)
  const bind = controls.listRef()
  return (
    <div id={props.id} ref={bind}
      class={`absolute inset-x-0 bottom-full ${LAYER.page} mb-1 rounded-surface border border-rule bg-paper p-3 text-ink shadow-raised`}
      data-testid={TESTID.chatControlsPanel}>
      {controls.Panel()}
    </div>
  )
}
