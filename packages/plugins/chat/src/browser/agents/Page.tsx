import { itemOf, memoryOf, nodeChatTitle, UsageFailure } from "@olai/format"
import { usePageWide } from "@olai/ui-primitives/wide.ts"
import { Result } from "effect"
import { type Accessor, createEffect, createMemo, createRoot, createSignal, onCleanup, runWithOwner, Show } from "solid-js"
import { usePane } from "olai-plugin-navigation/pane"
import { useShown } from "olai-plugin-navigation/routing"
import { runAsync } from "@olai/web/client/run.ts"
import { TESTID } from "../../testids.ts"
import type { Conversing } from "../../sessions.ts"
import { type Chat } from "../chat/state.ts"
import { ConversationUIProvider } from "../chat/ui.tsx"
import { AroundRows } from "../chat/Around.tsx"
import { draftKeyOf, keepMessage } from "../chat/message-draft.ts"
import { pageReadings } from "../pages.ts"
import { chatWire } from "../wire.ts"
import { useAgents } from "./answered.tsx"
import { agentReadings } from "./reading.ts"
import { rowUnsent, unsentWords } from "../chat/unsent.ts"
import { createConversation, useFront } from "./conversation-reading.ts"
import { AgentLine, AgentLineActions, AgentLineSettings, type AgentLineControls } from "./AgentLine.tsx"
import { createInlinePicker } from "@olai/web/client/inlinePicker.ts"
import { Strips } from "../chat/Strips.tsx"
import { AgentAbove } from "./AgentAbove.tsx"
import { Conversation, FOOT } from "./Fold.tsx"
import { AskBox } from "./AskBox.tsx"
import { ChatBeside, useBeside, useMargin } from "./ChatBeside.tsx"

export interface PageSession {
  readonly chat: Accessor<Chat | null>
  readonly draft: Accessor<string>
  readonly setDraft: (text: string) => void
  readonly starting: Accessor<boolean>
  readonly failure: Accessor<string | null>
  readonly start: (engine: string) => Promise<void>
}
const same = (a: Conversing | null | undefined, b: Conversing | null | undefined) =>
  a?.agent === b?.agent && a?.session === b?.session

/** The opening gesture belongs to the page, so replacing its plain composer
 * with the conversation cannot dispose the message waiting for that open.
 *
 * `shown` is handed in rather than read here: the session is held by a lease
 * (`./page-owners.ts`), so it is made outside every drawing's owner and reads
 * no drawing's context. */
function createPageSession(node: string, shown: Accessor<boolean>, front: Accessor<boolean>): PageSession {
  const reading = agentReadings()!
  let alive = true
  const waits = new Set<() => void>()
  onCleanup(() => { alive = false; for (const stop of [...waits]) stop() })
  // PINNED TO THE ACTIVATION THAT MADE IT, which is what the guards below
  // already say: a session that outlived its readings answers for nothing, so
  // the accessor is this one rather than whichever is held later.
  const { pair, chat } = createConversation(() => reading, () => node, shown, front)
  // THE CHAT'S UNSENT WORDS are the activation's, not this session's
  // (`../chat/unsent.ts`): a seat is taken down and put back whenever one
  // roster frame cannot read the chat on its note, and a start waiting at a
  // sign-in spends several, so words held here would die with the session.
  const words = unsentWords()!
  const unsent = rowUnsent(node)
  const draft = () => words.read(unsent)
  const setDraft = (text: string) => words.set(unsent, text)
  /** Words put in front of what the box already holds. */
  const before = (text: string) => words.before(unsent, text)
  const [starting, setStarting] = createSignal(false)
  const [failure, setFailure] = createSignal<string | null>(null)
  // THE WORDS GO INTO THE CONVERSATION the moment there is one to put them in
  // — the plain composer's unsent draft, and the words a door's start left for
  // this row when it stopped at a sign-in (`./send-about.ts`'s `sendAbout`).
  //
  // INTO THE CHAT'S OWN MEMORY (`value.ui`), and not before it is OPEN. A
  // start held at a sign-in has a conversation that could not be opened: its
  // row names no session (or is marked `unopened`), nobody is reading it, and
  // the UI that answers for that pair is evicted the moment the sign-in
  // replaces it (`./reading.ts`'s `belongs`). Words moved into that one are
  // words the composer that finally opens never sees.
  //
  // THE ROSTER NAMING THE OPENED CHAT IS WHAT WAKES THIS — its pair, and the
  // row no longer `unopened` — and not the conversation's own state. A
  // composer drawing this chat keys its words by that state, so a handover
  // woken by the same state would land a frame after the composer had drawn
  // the empty box (Solid's EFFECT_RELAY_TEAR); woken by the roster, the
  // words are in the chat's memory whichever of the two arrives first.
  //
  // WHAT THAT RELIES ON: a session is written to the row only after an open
  // has succeeded — a fresh start writes its binding once the agent answered
  // with a session, and a start that stopped at a sign-in leaves the row
  // naming none (or `unopened`). A row that named a session before its open
  // succeeded would hand the words to a conversation that may never open.
  //
  // The words are read as a fact in the apply (`../chat/unsent.ts`'s `now`,
  // which `enter` reads) rather than tracked in the compute. They are what
  // this effect CLEARS: reading them was reading its own input, so the clear
  // woke it a second time and the frame between the two had the same words in
  // the box and in the composer below it (Solid's EFFECT_WRITES_OWN_SOURCE).
  createEffect(() => {
    const value = chat()
    const to = pair()
    if (value === null || to === null || reading.agents.at(node)?.unopened === true) return null
    return { ui: value.ui, to }
  }, handover => {
    if (handover === null) return
    words.enter(unsent, handover.ui.messages, handover.to)
  }, { name: "chat.page.handover" })
  const ready = (to: Conversing): Promise<Chat | null> => new Promise(resolve => {
    if (!alive) { resolve(null); return }
    runWithOwner(null, () => createRoot(dispose => {
      const stop = () => { waits.delete(stop); dispose(); resolve(null) }
      waits.add(stop)
      createEffect(() => ({ value: chat(), now: pair() }), ({ value, now }) => {
        if (value === null) return
        waits.delete(stop)
        dispose()
        resolve(same(now, to) ? value : null)
      })
    }))
  })
  const deliver = async (to: Conversing, text: string, later: string) => {
    const ui = reading.ui(to)
    // The send is work that keeps this conversation's UI, whoever is reading.
    const releaseUI = reading.retainUI(ui)
    try {
      const key = draftKeyOf(to)
      keepMessage(ui.messages, key, later)
      const value = await ready(to)
      if (value === null) {
        ui.refused[1](new UsageFailure({ reason: "The chat changed, so this didn't happen. Try again." }))
        keepMessage(ui.messages, key, text, true)
      } else if (!await value.send(text, [], [])) keepMessage(ui.messages, key, text, true)
    } finally { releaseUI() }
  }
  const start = async (engine: string) => {
    const text = draft()
    if (starting() || text.trim() === "") return
    setStarting(true)
    setFailure(null)
    setDraft("")
    try {
      const result = await runAsync(chatWire().procedures.conversation.startAgentSession({ node, agent: engine }))
      if (agentReadings() !== reading) return
      if (Result.isFailure(result)) {
        // After the await: the words and the refusal appear together.
        before(text)
        setFailure(result.failure.message)
        return
      }
      const to = result.success
      if (to === null) { setDraft(text); return }
      const later = draft()
      setDraft("")
      await deliver(to, text, later)
    } finally { setStarting(false) }
  }
  return { chat, draft, setDraft, starting, failure, start }
}

/** The page session of a chat row, held for the pane this is drawn in — a
 *  node's or note's own page, and the chat's own page
 *  (`./ChatPage.tsx`).
 *
 *  THE NODE IS READ HERE AND HANDED DOWN, like `shown` beside it. The lease
 *  mints its session in a detached root (`./page-owners.ts`), and nothing is
 *  tracked in there: a `node()` left inside the factory is a read with no
 *  observer to pull its memo forward, so a pane moving from one chat to the
 *  next leased a slot under the new node and filled it with a session for the
 *  one it just left — the panel went on drawing the previous conversation and
 *  the new one was never opened. Both the key and the session come off the
 *  SAME read, in this compute, where the read is tracked. */
export function usePage(node: Accessor<string>) {
  const pane = usePane()
  // Read in this drawing, handed to a session that outlives it: whether the
  // page is drawn, and whether the tab it stands in is in front.
  const shown = useShown()
  const front = useFront(shown)
  return createMemo(() => {
    const id = node()
    return pane === undefined ? undefined : agentReadings()?.page(pane, id, () => createPageSession(id, shown, front))
  })
}

/** The agent line and, under it, what the conversation has standing. The
 * strips are HERE rather than above the transcript because the page's head is
 * what the pane's scroll cannot carry away (`../chat/Strips.tsx`).
 *
 * `own` is the chat's own page saying the line is ITS OWN — handed in by that
 * page (`./ChatPage.tsx`) and by nothing else. A line there draws no *Open
 * beside* of its own (the page's item line above it carries the way back),
 * where every other line offers the conversation beside the item it is drawn
 * under.
 *
 * `bar` is that page on a desktop, where the agent line is the status bar on
 * its composer instead (`PageFoot`'s `bar`): the head then draws only what
 * stands in for a conversation — the one line saying it is beside, or the
 * agent above while there is none. */
export function PageHead(props: { readonly node: string; readonly own?: boolean; readonly bar?: boolean }) {
  const beside = useBeside(() => props.node)
  // THE ONE LINE INSTEAD OF THE CONVERSATION, and the page session with it:
  // `<Show>` disposes what it is not drawing, so a page whose chat is in the
  // pane next door holds no lease on it (`./beside.ts`, `./page-owners.ts`).
  return <Show when={beside() === null} fallback={
    <div class="flex items-center gap-2 text-label text-muted" data-testid={TESTID.chatBesideLine} data-agent={props.node}>
      <ChatBeside item={itemOf(props.node)} />
    </div>
  }>
    <PageAgentLine node={props.node} own={props.own} bar={props.bar} />
  </Show>
}

function PageAgentLine(props: { readonly node: string; readonly own?: boolean; readonly bar?: boolean }) {
  const page = usePage(() => props.node)
  const margin = useMargin(() => props.node)
  return <Show when={page()?.chat()} fallback={<AgentAbove node={props.node} line />}>{current =>
    <Show when={!props.bar} fallback={<AgentAbove node={props.node} />}>
      <div data-testid={TESTID.agentPageHead} data-agent={props.node}>
        <AgentLine chat={current()} node={props.node} page own={props.own} noBeside={margin()} />
        <Show when={page()?.chat()} keyed>{chat => <ConversationUIProvider value={chat.ui}>
          <Strips chat={chat} />
        </ConversationUIProvider>}</Show>
      </div>
    </Show>
  }</Show>
}

/** The conversation itself — drawn where the head says it is, and nowhere
 *  else: with a pane on this chat the head carries the whole of what this
 *  page says about it, so there is no second line here to press. `bar` puts
 *  the agent line on its composer (`PageHead`'s `bar`). */
export function PageFoot(props: { readonly node: string; readonly bar?: boolean; readonly folded?: boolean }) {
  const beside = useBeside(() => props.node)
  const margin = useMargin(() => props.node)
  const agents = useAgents()
  const wide = usePageWide()
  // On a wide page a row's chat belongs to the margin or a pane beside it:
  // its foot face draws nothing there, leaving the outline page's foot slot
  // and every other plugin's face drawn at every width.
  return <Show when={!(wide() && agents.chatOf({ kind: "node", id: props.node }) !== undefined)}>
    <Show when={beside() === null}>
      <Show
        when={!margin()}
        fallback={
          <div class="my-6 flex items-center gap-2 text-label text-muted" data-testid={TESTID.chatMarginLine} data-agent={props.node}>
            Shown in the margin
          </div>
        }
      >
        <PageConversation node={props.node} bar={props.bar} folded={props.folded} />
      </Show>
    </Show>
  </Show>
}

function PageConversation(props: { readonly node: string; readonly bar?: boolean; readonly folded?: boolean }) {
  const page = usePage(() => props.node)
  const chat = () => page()?.chat() ?? null
  const at = () => ({ session: chat()?.state().session?.id, model: chat()?.state().model })
  const controls = createInlinePicker({
    opening: at,
    // A session arriving for the first time is the conversation becoming
    // readable, not the thing the panel was opened over being replaced.
    stale: (was) => {
      const is = at()
      return was.session !== undefined && is.session !== was.session
    },
  })
  const controlsPanel: AgentLineControls = {
    open: controls.open,
    toggle: controls.toggle,
    setTrigger: controls.setTrigger,
    listRef: controls.listRef,
    Panel: () => (
      <Show when={chat()} fallback={<AgentAbove node={props.node} line />}>{(held) =>
        <div class="flex flex-col gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <AgentLineSettings chat={held()} />
            <AgentLineActions chat={held()} node={props.node} page own />
          </div>
          <Strips chat={held()} />
        </div>
      }</Show>
    ),
  }
  return <Show when={page()}>{owner =>
    // THE PINNED BOX REACHES THROUGH THE PAGE'S PADDING ONLY WHILE THIS IS THE
    // PAGE'S LAST THING (`olai-plugin-layout/clearance`'s `FOOT_CLEARANCE`).
    // Another plugin's face hung at a node page's foot after this one
    // (`outline.page.foot`) would be pulled up under the box by the reach; so
    // while anything follows, this box takes the reach to nought for itself,
    // and touches nothing that is not its own.
    <div class="mt-6 [&:not(:last-child)]:[--page-foot:0px]" data-testid={TESTID.agentPageFoot} data-agent={props.node}>
      <Show when={owner().chat()} keyed fallback={<PlainComposer node={props.node} page={owner()} />}>{chat =>
        <AroundRows chat={chat}><Conversation chat={chat} node={props.node} page bar={props.bar} folded={props.folded} controls={controlsPanel} /></AroundRows>
      }</Show>
    </div>
  }</Show>
}

function PlainComposer(props: { readonly node: string; readonly page: PageSession }) {
  const pane = usePane()
  const agents = useAgents()
  /** WHAT THE BOX IS ABOUT, and its own equality: the answer is an object and
   *  the page's reading hands back a fresh one on every frame of the outline,
   *  so a memo over it stops nothing by default — the box's name, its note and
   *  the attributes under them would be rewritten for a title and a count that
   *  never moved (Solid's UNSTABLE_MEMO_OUTPUT). */
  const metadata = createMemo(() => {
    const page = pane === undefined ? undefined : pageReadings()?.at(pane.id)?.shows
    return page?.kind === "node" && page.zoomed.kind === "node" && page.zoomed.shows.node.id === props.node
      // THE ROW'S TITLE, BY THE CHAT'S OWN NAMING RULE: a row written as one
      // markdown link is called by its label wherever a chat is named, and
      // `Ask about [plan](/notes/plan.md)…` is the raw text of a title
      // nobody wrote to be read aloud (`@olai/format`'s `nodeChatTitle`, the
      // rule the roster titles a row with).
      ? { title: nodeChatTitle(page.zoomed.shows.node.title), memory: page.zoomed.under } : null
  }, { equals: (was, now) => was?.title === now?.title && was?.memory === now?.memory })
  // PINNED AS THE CONVERSATION'S FOOT IS (`./Fold.tsx`'s `FOOT`), around the
  // box rather than on it: the box keeps its own dashed edge and padding, and
  // what reaches the page's bottom and clears the bars is the band it stands in.
  return <Show when={metadata()}>{node =>
    <div class={FOOT}>
      <AskBox name={node().title} draft={props.page.draft} setDraft={props.page.setDraft}
        starting={props.page.starting} failure={props.page.failure}
        send={engine => void props.page.start(engine)}
        fixed={agents.at(props.node)?.engine}
        note={<>Sending starts an agent here · Memory: {memoryOf(node())}</>}
        testid={TESTID.agentPlainComposer} />
    </div>
  }</Show>
}
