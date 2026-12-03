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
import { CLEARANCE } from "olai-plugin-layout/clearance"
import { ConversationUIProvider } from "../chat/ui.tsx"
import { createNodeConversation } from "./conversation.ts"
import { useAgents } from "./answered.tsx"
import { unfolded } from "./folding.ts"
import { itemOf } from "@olai/format"
import { ChatBeside, useBeside } from "./ChatBeside.tsx"
import { type Chat } from "../chat/state.ts"
import { TESTID } from "../../testids.ts"
import { History } from "./History.tsx"
import { AgentLine } from "./AgentLine.tsx"
import { Strips } from "../chat/Strips.tsx"
import { Transcript } from "../chat/Transcript.tsx"
import { Preview } from "../chat/Preview.tsx"
import { Busy } from "../chat/Busy.tsx"
import { Composer } from "../chat/Composer.tsx"
import { DropTarget } from "../chat/DropTarget.tsx"
import { createHolding } from "../chat/holding.ts"
import { ElapsedProvider } from "../chat/elapsing.tsx"
import { Unopened } from "../chat/Unopened.tsx"
import { SignIn } from "../chat/SignIn.tsx"
import { Fetching } from "../chat/Fetching.tsx"

/** THE FOLD DOES NOT CLIP. A card wants its corners, and `overflow-hidden`
 *  is the cheap way to get them — but an overflow-hidden box is a scroll
 *  container to `scrollIntoView`, and the model list hangs off the agent line
 *  OVER the rows below it, taller than the fold: a walk down that list
 *  scrolled the fold itself, and the line slid up under the resting pointer,
 *  whose `pointerenter` then took the cursor back. The line rounds its own
 *  top corners instead (`./AgentLine.tsx`). */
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
  const shown = () => parentShown() && open() && beside() === null
  return <ShownProvider shown={shown}>
    <Show when={open() && beside() !== null && chatRow()} keyed>{id =>
      <div class="my-2 flex items-center gap-2 rounded-surface border border-rule bg-panel px-3 py-1.5 text-label text-muted"
        data-testid={TESTID.chatBesideLine} data-agent={id}>
        <ChatBeside item={itemOf(id)} />
      </div>
    }</Show>
    <Show when={beside() === null && started() && chatRow()} keyed>{id => {
    const { chat: conversation } = createNodeConversation(() => id)
    return <Show when={conversation()}>{current =>
    <section style={{ display: open() ? undefined : "none" }} class="my-2 rounded-surface border border-rule bg-panel shadow-raised" data-testid={TESTID.agentFold} data-agent={props.node} data-chat={id} aria-label={agents.at(id)?.title}>
      <AgentLine chat={current()} node={id} />
      <Show when={conversation()} keyed>{chat => <ConversationUIProvider value={chat.ui}>
        <Conversation chat={chat} node={id} />
      </ConversationUIProvider>}</Show>
    </section>
    }</Show>
  }}</Show></ShownProvider>
}

/** A page's foot, pinned to the bottom of whatever scrolls the page. */
const FOOT = `sticky bottom-0 ${LAYER.row} bg-paper ${CLEARANCE}`

/** `page` is the node page's face: the pane is the scroll, so the transcript is
 * uncapped, the composer pins to the bottom, and the standing strips are drawn
 * in the page's pinned head instead of here.
 *
 * `bar` is a chat page on a desktop (`./ChatPage.tsx`): the agent line, with
 * its strips as chips, is pinned on the composer as the page's status bar, in
 * the Busy strip's place — it says the same *Working…*, beside the controls. */
export function Conversation(props: { readonly chat: Chat; readonly page?: boolean; readonly bar?: boolean; readonly node: string }) {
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
  const live = () => props.chat.state().status === "thinking" || props.chat.state().watching.length > 0
  return <div class="flex min-h-0 flex-col" data-testid={TESTID.chatPanel}
    data-drawn={props.page === true ? "page" : "fold"}
    data-session-id={props.chat.state().session?.id} data-session-title={props.chat.state().session?.title ?? undefined} data-status={props.chat.state().status} data-pending-sends={props.chat.pendingSends()}>
    <ElapsedProvider live={live()}>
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
        <Preview chat={props.chat} page={props.page} /><Transcript chat={props.chat} page={props.page} node={props.node} />
        <div class={{ [FOOT]: props.page === true, contents: props.page !== true }}>
          <Show when={props.bar} fallback={<Busy chat={props.chat} />}><AgentLine chat={props.chat} node={props.node} page own foot /></Show>
          <Composer chat={props.chat} holding={holding} onInsert={write => { insert = write; return () => { if (insert === write) insert = undefined } }} />
        </div>
      </DropTarget>}>{unopened => <>
        <Unopened chat={props.chat} unopened={unopened()} node={props.node} />
        {/* A CONVERSATION THAT DID NOT OPEN still has its agent line — its
            *Fresh start* and *Close* are the ways out of a refusal. */}
        <Show when={props.bar}><div class={FOOT}><AgentLine chat={props.chat} node={props.node} page own foot /></div></Show>
      </>}</Show>
    </ElapsedProvider>
  </div>
}
