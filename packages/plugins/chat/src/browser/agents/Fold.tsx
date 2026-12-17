import { createEffect, createMemo, createSignal, Show } from "solid-js"
import { ShownProvider, useShown } from "olai-plugin-navigation/routing"
import { documentBox } from "@olai/web/client/carry.ts"
import { carriedNodes } from "olai-plugin-outlines/carry"
import { carriedText } from "../../carry.ts"
import { carriedPath } from "olai-plugin-files/carry"
import { landings } from "../landings.ts"
import { quoted, type Insertion } from "../chat/insertion.ts"
import { inserted } from "../chat/completion.ts"
import { LAYER } from "@olai/web/client/layer.ts"
import { FOOT_CLEARANCE } from "olai-plugin-layout/clearance"
import { AroundRows } from "../chat/Around.tsx"
import { createNodeConversation } from "./conversation.ts"
import { useAgents } from "./answered.tsx"
import { unfolded } from "./folding.ts"
import { itemOf } from "@olai/format"
import { ChatBeside, useBeside, useMargin } from "./ChatBeside.tsx"
import { type Chat } from "../chat/state.ts"
import { usePageWide } from "@olai/ui-primitives/wide.ts"
import { TESTID } from "../../testids.ts"
import { History } from "./History.tsx"
import { AgentLine, type AgentLineControls } from "./AgentLine.tsx"
import { Strips } from "../chat/Strips.tsx"
import { Transcript } from "../chat/Transcript.tsx"
import { Preview } from "../chat/Preview.tsx"
import { Busy, FootLine } from "../chat/Busy.tsx"
import { desktop } from "../shell.ts"
import { Composer } from "../chat/Composer.tsx"
import { DropTarget } from "../chat/DropTarget.tsx"
import { createHolding } from "../chat/holding.ts"
import { Unopened } from "../chat/Unopened.tsx"
import { SignIn } from "../chat/SignIn.tsx"
import { Fetching } from "../chat/Fetching.tsx"
import { LIVE_DOT } from "../chat/live.ts"
import { TARGET } from "@olai/ui-primitives/touch.ts"

/** THE FOLD DOES NOT CLIP. A card wants its corners, and `overflow-hidden`
 *  is the cheap way to get them — but an overflow-hidden box is a scroll
 *  container to `scrollIntoView`, and the model list hangs off the agent line
 *  OVER the rows below it, taller than the fold: a walk down that list
 *  scrolled the fold itself, and the line slid up under the resting pointer,
 *  whose `pointerenter` then took the cursor back. The line rounds its own
 *  top corners instead (`./AgentLine.tsx`). */
/** The fold's conversation, mounted only when this row is where it is drawn:
 *  hidden pages, the margin and a page joined beside all leave it unmounted. */
function FoldedChat(props: { readonly node: string; readonly id: string; readonly open: boolean }) {
  const agents = useAgents()
  const { chat: conversation } = createNodeConversation(() => props.id)
  return <Show when={conversation()}>{current =>
    <section style={{ display: props.open ? undefined : "none" }} class="my-2 rounded-surface border border-rule bg-panel shadow-raised" data-testid={TESTID.agentFold} data-agent={props.node} data-chat={props.id} aria-label={agents.at(props.id)?.title}>
      <AgentLine chat={current()} node={props.id} />
      <Show when={conversation()} keyed>{chat => <AroundRows chat={chat}>
        <Conversation chat={chat} node={props.id} />
      </AroundRows>}</Show>
    </section>
  }</Show>
}

export function Fold(props: { readonly node: string; readonly record?: string }) {
  const agents = useAgents()
  const parentShown = useShown()
  const open = createMemo(() => unfolded(props.record ?? props.node))
  const started = createMemo<boolean>((was = false) => was || open())
  /** THE CHAT AT THIS ROW — a node's chat is its own row's. */
  const chatRow = createMemo(() => agents.at(props.node)?.id)
  /** ...and the pane that is already drawing it, which is where this fold's
   *  conversation went (`./beside.ts`). The lease goes with it: a fold that
   *  draws one line reads nothing. */
  const beside = useBeside(() => chatRow() ?? "")
  const margin = useMargin(() => chatRow() ?? "")
  const wide = usePageWide()
  const shown = () => parentShown() && open() && beside() === null && !margin() && !wide()
  return <ShownProvider shown={shown}>
    <Show when={margin() && chatRow()} keyed>{id =>
      <div class="my-2 flex items-center gap-2 text-label text-muted" data-testid={TESTID.chatMarginLine} data-agent={id}>
        Shown in the margin
      </div>
    }</Show>
    <Show when={open() && beside() !== null && chatRow()} keyed>{id =>
      <div class="my-2 flex items-center gap-2 rounded-surface border border-rule bg-panel px-3 py-1.5 text-label text-muted"
        data-testid={TESTID.chatBesideLine} data-agent={id}>
        <ChatBeside item={itemOf(id)} />
      </div>
    }</Show>
    <Show when={started() ? chatRow() : undefined} keyed>{id => (
      <Show when={beside() === null && !margin() && !wide()}>
        <FoldedChat node={props.node} id={id} open={open()} />
      </Show>
    )}</Show></ShownProvider>
}

/** A page's foot, pinned to the bottom of whatever scrolls the page — and
 *  reaching that bottom at the end of the page too, through the page's own
 *  clearance (`FOOT_CLEARANCE`), so it does not slide over the last stretch of
 *  a scroll. The plain composer is pinned the same way (`./Page.tsx`). */
export const FOOT = `sticky bottom-0 ${LAYER.row} bg-paper ${FOOT_CLEARANCE}`

/**
 * THE WAY BACK TO THE NEWEST WORDS, while the reader on screen has scrolled
 * away from them (`../chat/Transcript.tsx` says so, through the
 * conversation's own memory). It floats just above the foot, over the last
 * lines, so it takes no room and moves nothing; it carries the live dot once
 * anything has arrived since the reader left. A press is an arrival:
 * following again, at the end, at once.
 */
function Latest(props: { readonly chat: Chat }) {
  const [, press] = props.chat.ui.latest
  // TWO YES-OR-NO READINGS, not the reading's object: each read of it is a
  // fresh one, and a condition on it would never close its gate.
  const away = () => props.chat.ui.away.value() !== null
  const arrived = () => props.chat.ui.away.value()?.arrived === true
  return <Show when={away()}>
    <button type="button"
      class={`absolute bottom-full left-1/2 mb-2 inline-flex h-8 -translate-x-1/2 items-center gap-1.5 rounded-control border border-rule bg-paper px-3 text-label text-ink shadow-raised hover:border-accent ${TARGET} md:min-h-0`}
      data-testid={TESTID.chatLatest} data-arrived={arrived() ? "true" : undefined}
      onClick={() => press(ticket => ticket + 1)}>
      <Show when={arrived()}><span class={LIVE_DOT} aria-hidden="true" /></Show>
      Latest <span aria-hidden="true">↓</span>
      <Show when={arrived()}><span class="sr-only"> — new words below</span></Show>
    </button>
  </Show>
}

/** `page` is the node page's face: the pane is the scroll, so the transcript is
 * uncapped, the composer pins to the bottom, and the standing strips are drawn
 * in the page's pinned head instead of here.
 *
 * `bar` is a chat page on a desktop (`./ChatPage.tsx`): the folded agent line
 * is pinned on the composer as the page's status bar, in the Busy strip's
 * place — it says the same *Working…*, beside the one **Model & controls**
 * button whose panel holds the rest. */
export function Conversation(props: {
  readonly chat: Chat
  readonly page?: boolean
  readonly bar?: boolean
  readonly folded?: boolean
  readonly controls?: AgentLineControls
  readonly fill?: boolean
  readonly node: string
}) {
  let box: HTMLDivElement | undefined
  let insert: ((text: Insertion) => void) | undefined
  const [carrying, setCarrying] = createSignal<string | null>(null)
  createEffect(() => landings(), table => {
    if (!table) return
    const forget = table.register({
      lift: value => props.chat.state().unopened || !(carriedNodes(value) || carriedText(value) || carriedPath(value)) ? null : documentBox(box),
      aim: value => setCarrying(carriedNodes(value) ? `Drop to ask about ${value.ids.length === 1 ? "it" : "them"}` : carriedText(value) ? "Drop to quote it" : "Drop to mention it"),
      leave: () => setCarrying(null),
      drop: async value => {
        if (props.chat.state().unopened || !documentBox(box)) return null
        if (carriedNodes(value)) for (const id of value.ids) props.chat.ui.armed.armNode(id)
        else if (carriedText(value)) insert?.(before => quoted(value.text, before))
        else if (carriedPath(value)) insert?.(inserted(value.path))
        return null
      },
    })
    return forget
  })
  const holding = createHolding(props.chat)
  /** A page's pinned foot below `md`: one status line for the strip and the
   *  composer's notes. */
  const oneLine = () => props.page === true && !desktop()
  return <div class={props.fill ? "flex min-h-0 flex-1 flex-col" : "flex min-h-0 flex-col"} data-testid={TESTID.chatPanel}
    data-drawn={props.page === true ? "page" : "fold"}
    data-session-id={props.chat.state().session?.id} data-session-title={props.chat.state().session?.title ?? undefined} data-status={props.chat.state().status} data-pending-sends={props.chat.pendingSends()}>
    {/* A page's strips are in its pinned head, where its scroll cannot
        carry them off (`../chat/Strips.tsx`). */}
    <Show when={!props.page}><Strips chat={props.chat} /></Show>
    <History chat={props.chat} node={props.node} />
    {/* A SIGN-IN IS THE PANEL'S, not the conversation's, and it is drawn HERE
        for exactly that reason: an agent that refused to OPEN a conversation
        because nobody is signed in has no session, so the body below is the
        face that says the open failed and there is no transcript to put a row
        in. Above the branch, it is on screen either way — and above the
        scroll rather than under it, because a control a person has to press
        may not be something they have to find (`../chat/SignIn.tsx`). */}
    <SignIn chat={props.chat} />
    {/* ...AND THE WAIT BEFORE THERE IS A CONVERSATION AT ALL, drawn beside
        the sign-in and for its reason: the agent is still being downloaded
        and checked, so neither face below is the one that could carry it
        (`../chat/Fetching.tsx`). */}
    <Fetching chat={props.chat} />
    <Show when={props.chat.state().unopened} fallback={<DropTarget ref={element => { box = element }} carrying={carrying()} onFiles={files => void holding.take(files)}>
      <Preview chat={props.chat} page={props.page} /><Transcript chat={props.chat} page={props.page} node={props.node} fill={props.fill} />
      <div class={{ [FOOT]: props.page === true, "relative shrink-0": props.page !== true }}>
        <Latest chat={props.chat} />
        {/* A PAGE'S FOOT BELOW `md` SAYS IT ON ONE LINE: the strip and the
            composer's own notes share it (`../chat/Busy.tsx`'s `FootLine`). */}
        <Show when={props.bar} fallback={<Show when={oneLine()} fallback={<Busy chat={props.chat} />}><FootLine chat={props.chat} holding={holding} /></Show>}><AgentLine chat={props.chat} node={props.node} page own foot folded={props.folded} controls={props.controls} /></Show>
        <Composer chat={props.chat} holding={holding} notesInFoot={oneLine()} onInsert={write => { insert = write; return () => { if (insert === write) insert = undefined } }} />
      </div>
    </DropTarget>}>{unopened => <>
      <Unopened chat={props.chat} unopened={unopened()} node={props.node} />
      {/* A CONVERSATION THAT DID NOT OPEN still has its agent line — its
          *Fresh start* and *Close* are the ways out of a refusal. */}
      <Show when={props.bar}><div class={FOOT}><AgentLine chat={props.chat} node={props.node} page own foot folded={props.folded} controls={props.controls} /></div></Show>
    </>}</Show>
  </div>
}
