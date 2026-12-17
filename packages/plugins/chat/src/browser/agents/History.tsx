import { createEffect, createMemo, For, Show, untrack } from "solid-js"
import { TARGET } from "@olai/ui-primitives/touch.ts"
import { Schema } from "effect"
import { SessionInfo } from "olai-plugin-chat/wire"
import { createInlinePicker } from "@olai/web/client/inlinePicker.ts"
import { usePane } from "olai-plugin-navigation/pane"
import { historySeat } from "./history.ts"
import { LAYER } from "@olai/web/client/layer.ts"
import { Conversation } from "../chat/Conversation.tsx"
import type { Chat } from "../chat/state.ts"
import { whenOf } from "../chat/when.ts"
import { agentReadings } from "./reading.ts"
import { useAgents } from "./answered.tsx"
import { pastOf, successorIn } from "../../lineage.ts"
import { isPast as onEarlierChat } from "./past.ts"
import { TESTID } from "../../testids.ts"

/** The wire's own equality for one stored conversation. `untrack`ed because a
 *  comparison that reads the listing's proxies would subscribe the comparer to
 *  every field of both rows (`./table.ts` keeps the same rule). */
const sameSessionRow = Schema.toEquivalence(SessionInfo)
const sameSession = (a: SessionInfo, b: SessionInfo | undefined): boolean =>
  a === b || (b !== undefined && untrack(() => sameSessionRow(a, b)))

/** The conversation's fold line owns its picker; selecting a past pair changes
 * the reader, never the node's current binding. */
export function History(props: { readonly chat: Chat; readonly node: string }) {
  const agents = useAgents()
  // ...AND THE PANE IT HANGS IN, which is what its seat is kept per
  // (`./history.ts`): this node's conversation is drawn in its row's fold and
  // on its own page at once, and a list is one reader's gesture on ONE of them.
  const pane = usePane()
  const agent = () => agents.at(props.node)
  // THE LIST IS THE PANE'S, not this frame's: the seat is chat's activation
  // (`./history.ts`), so a panel rebuilt by a roster answer — a restart's
  // refusal moves the panel's address from the session to the node — comes
  // back with the list the reader opened still up.
  const picker = createInlinePicker<true>(
    { opening: () => true },
    historySeat(() => pane?.id ?? "screen", () => props.node),
  )
  // EVERY opening — a press, or a pane whose list the seat kept up — asks the
  // agent door again; the answer is what this list is a view of.
  createEffect(() => picker.open(), (open) => { if (open) agents.askChats() })
  /** THE EARLIER CHATS OF THIS ONE, compared by what the list SAYS rather than
   *  by the array the listing handed back: a re-ask answers with fresh objects
   *  for the same records, and an identity gate that never closes re-renders
   *  the whole list — and everything under it — on every answer. */
  const past = createMemo(() => {
    const row = agent()
    return row?.session == null ? [] : pastOf(agents.chats()?.sessions ?? [], row.engine, row.session)
  }, { equals: (was, now) => was.length === now.length && was.every((one, at) => sameSession(one, now[at])) })
  const visiting = () => agentReadings()?.visiting(props.node)
  const isPast = () => onEarlierChat(visiting(), agent())
  const opened = () => agents.chats()?.sessions.find(one => one.agent === (visiting()?.agent ?? agent()?.engine) && one.id === (visiting()?.session ?? agent()?.session))
  const count = () => past().every(one => one.messageCount !== null) ? past().reduce((sum, one) => sum + (one.messageCount ?? 0), 0) : null
  return <div class="relative flex flex-wrap items-center gap-2 border-b border-rule px-3 py-1.5 text-caption text-muted">
    <span class="font-semibold uppercase tracking-[0.08em]">Chat</span><span class="h-px min-w-2 flex-1 bg-rule" />
    <button type="button" ref={picker.setTrigger} class={`hover:text-ink ${TARGET} md:min-h-0`}
      data-testid={TESTID.chatSessions} data-count={past().length + 1} aria-expanded={picker.open() ? "true" : "false"} onClick={picker.toggle}>
      <Show when={isPast()} fallback={<>
        <Show when={whenOf(props.chat.state().session?.updatedAt ?? null)}>{date => <>Last {date()} · </>}</Show>
        <Show when={count() !== null} fallback={<>Earlier chats ↑</>}>{count()} earlier messages ↑</Show>
      </>}>
        Earlier chat<Show when={whenOf(opened()?.updatedAt ?? null)}>{date => <> · {date()}</>}</Show>
      </Show>
    </button>
    <Show when={isPast() && agent()?.session}>{session =>
      <button type="button" class={`hover:text-ink ${TARGET} md:min-h-0`} data-session-id={session()}
        onClick={() => { picker.shut(); const row = agent(); if (row?.session) props.chat.loadSession(row.engine, row.session) }}>Back to current chat ↩</button>
    }</Show>
    <Show when={picker.open()}>
      {/* A PAGE LAYER AND NOT A `WITHIN` ONE, because what this list hangs
          over is not only its own box: the pinned composer is a `sticky`
          wrapper at {@link LAYER.row} (`./Fold.tsx`, `./Page.tsx`), which is
          a stacking context of its own in the page's band — so a list in the
          single-digit band painted UNDER it, and with a short transcript the
          two overlap and the textarea took the presses meant for the list's
          top rows. The rule layer.ts states, read straight: anything hanging
          off a row over the page takes a page layer. `page` is the rung: over
          the composer, still under the strip, the drawers and the app bar. */}
      <ul ref={picker.listRef()} class={`absolute inset-x-3 top-full ${LAYER.page} mt-1 max-h-80 list-none overflow-x-hidden overflow-y-auto rounded-surface border border-rule/60 bg-panel p-1 shadow-raised`} data-testid={TESTID.chatSessionList}>
        <li class="px-2 py-1 text-label text-muted" data-testid={TESTID.chatPastSessions} data-count={past().length}>Earlier chats ({past().length})</li>
        <For each={past()} keyed={one => `${one.agent}\0${one.id}`}>{session => <li><Conversation session={session()}
          successor={successorIn(agents.chats()?.sessions ?? [], session())} current={(visiting()?.agent ?? agent()?.engine) === session().agent && (visiting()?.session ?? agent()?.session) === session().id}
          testid={TESTID.chatPastSession} onPick={() => { picker.shut(); props.chat.loadSession(session().agent, session().id) }} /></li>}</For>
      </ul>
    </Show>
  </div>
}
