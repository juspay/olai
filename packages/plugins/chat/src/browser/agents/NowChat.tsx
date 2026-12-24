/**
 * THE NOW PAGE'S CHAT, IN THE PLACE THE PAGE KEEPS FOR IT — one card in the seat
 * `olai-plugin-now/contract`'s `nowChat` declares, drawing the
 * conversation of `_olai/Now.md` with the parts every other fold draws it with
 * and no part of its own.
 *
 * A PAGE SESSION, an agent line, the conversation in its fold face: the same
 * three things a fold under a row is made of (`./Fold.tsx`), because this is
 * that fold — the conversation of one note, drawn where the note is. It is
 * SELF-SCROLLING and capped at 24rem (`../chat/Transcript.tsx`), because the
 * page around it is the scroll: a tall chat may not push the Agenda off the
 * bottom, and it may not grow with the day's updates.
 *
 * DRAWN ONCE, by the same rule as every other face that shows a conversation
 * next to its item (`./beside.ts`): with a pane already on this chat, the seat
 * draws the one **Shown beside** line instead and holds no lease on it. The
 * page draws nothing of chat's beyond the seat's bounds, and this component
 * names no page of the Now plugin's.
 *
 * WITH NO CHAT FOR THE ITEM IT DRAWS NOTHING — not a composer, not a picker.
 * The page asks for an agent in its own line, and the first update opens this
 * chat; a card that offered to start one would be a second, quieter way to
 * pick, with a different set of words.
 */
import { createMemo, Show } from "solid-js"
import { type AgentItem, itemKey } from "@olai/format"

import { TESTID } from "../../testids.ts"
import { AroundRows } from "../chat/Around.tsx"
import { type Chat } from "../chat/state.ts"
import { AgentLine } from "./AgentLine.tsx"
import { useAgents } from "./answered.tsx"
import { ChatBeside, useBeside } from "./ChatBeside.tsx"
import { Conversation } from "./Fold.tsx"
import { usePage } from "./Page.tsx"

export function NowChat(props: { readonly item: AgentItem }) {
  const agents = useAgents()
  const id = itemKey(props.item)
  const row = createMemo(() => agents.chatOf(props.item))
  // A TIE WITHOUT A SESSION IS A CHAT NOBODY HAS STARTED: no conversation to
  // draw, and the page's own line is where a person picks an agent.
  return <Show when={row()?.session === undefined || row()?.session === null ? undefined : id} keyed>{(key) =>
    <Stood item={props.item} id={key} />
  }</Show>
}

/** The card, or the one line saying it is already beside the page. */
function Stood(props: { readonly item: AgentItem; readonly id: string }) {
  const beside = useBeside(() => props.id)
  return <Show when={beside() === null} fallback={
    <div class="flex items-center gap-2 rounded-surface border border-rule bg-panel px-3 py-1.5 text-label text-muted"
      data-testid={TESTID.chatBesideLine} data-agent={props.id}>
      <ChatBeside item={props.item} />
    </div>
  }>
    <Present item={props.item} id={props.id} />
  </Show>
}

/** The conversation itself, over the page's own session: the agent line, what
 *  it has standing, the rows and the box, in the fold face (no `page`). */
function Present(props: { readonly item: AgentItem; readonly id: string }) {
  const page = usePage(() => props.id)
  return <Show when={page()?.chat()} keyed>{(current: Chat) =>
    <section class="rounded-surface border border-rule bg-panel shadow-raised"
      data-testid={TESTID.chatNowCard} data-agent={props.id}>
      <AgentLine chat={current} node={props.id} />
      <AroundRows chat={current} about={props.item.kind}><Conversation chat={current} node={props.id} /></AroundRows>
    </section>
  }</Show>
}
