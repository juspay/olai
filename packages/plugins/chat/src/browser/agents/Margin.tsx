/**
 * THE PAGE'S RIGHT MARGIN — the conversation of the row in front, drawn once.
 *
 * Given a node or a file, it resolves the chat the roster holds for that item.
 * With none it draws nothing. With the conversation already drawn in another
 * pane it draws the one line that says where it is. Otherwise it claims
 * `(pane, key)` for as long as it is mounted and draws the page session, the
 * agent line and the conversation — no page prop, because the margin is not a
 * page.
 */
import { createEffect, createMemo, Show } from "solid-js"
import { type AgentItem, itemKey } from "@olai/format"
import { usePaneId } from "olai-plugin-navigation/routing"

import { TESTID } from "../../testids.ts"
import { AroundRows } from "../chat/Around.tsx"
import { type Chat } from "../chat/state.ts"
import { AgentLine } from "./AgentLine.tsx"
import { useAgents } from "./answered.tsx"
import { currentMarginClaims } from "./beside.ts"
import { ChatBeside, useBeside } from "./ChatBeside.tsx"
import { Conversation } from "./Fold.tsx"
import { usePage } from "./Page.tsx"

export function Margin(props: { readonly node?: string; readonly file?: string }) {
  const agents = useAgents()
  const item = createMemo<AgentItem>(() =>
    props.node !== undefined
      ? { kind: "node", id: props.node }
      : { kind: "note", path: props.file ?? "" },
  )
  const row = createMemo(() => agents.at(itemKey(item()))?.id)
  return (
    <Show when={row()} keyed>
      {(id) => <Stood item={item()} id={id} />}
    </Show>
  )
}

/** The card, or the one line saying the conversation is in another pane. */
function Stood(props: { readonly item: AgentItem; readonly id: string }) {
  const beside = useBeside(() => props.id)
  return (
    <Show
      when={beside() === null}
      fallback={
        <div
          class="flex items-center gap-2 rounded-surface border border-rule bg-panel px-3 py-1.5 text-label text-muted"
          data-testid={TESTID.chatBesideLine}
          data-agent={props.id}
        >
          <ChatBeside item={props.item} />
        </div>
      }
    >
      <Present id={props.id} />
    </Show>
  )
}

/** The conversation itself, over the page's own session. */
function Present(props: { readonly id: string }) {
  const page = usePage(() => props.id)
  const pane = usePaneId()
  // One token per mount; the claim follows the mounted margin and leaves with
  // it. The activation's claims are held in beside.ts, beside the rule that
  // reads them.
  createEffect(
    () => ({ claims: currentMarginClaims(), pane: pane(), id: props.id }),
    (seen) => {
      const token = {}
      seen.claims?.hold(token, seen.pane, seen.id)
      return () => seen.claims?.release(token)
    },
  )
  return (
    <Show when={page()?.chat()} keyed>
      {(current: Chat) => (
        <section
          class="rounded-surface border border-rule bg-panel shadow-raised"
          data-testid={TESTID.chatMargin}
          data-agent={props.id}
        >
          <AgentLine chat={current} node={props.id} />
          <AroundRows chat={current}>
            <Conversation chat={current} node={props.id} />
          </AroundRows>
        </section>
      )}
    </Show>
  )
}
