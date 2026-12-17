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
import { createEffect, createMemo, createSignal, Show, untrack } from "solid-js"
import type { AgentItem } from "@olai/format"
import { usePane } from "olai-plugin-navigation/pane"
import { usePaneId } from "olai-plugin-navigation/routing"

import { TESTID } from "../../testids.ts"
import { AroundRows } from "../chat/Around.tsx"
import { type Chat } from "../chat/state.ts"
import { AgentLine } from "./AgentLine.tsx"
import { useAgents } from "./answered.tsx"
import { currentMarginClaims, marginOwner } from "./beside.ts"
import { StandingWords } from "./Standing.tsx"
import { BesideLine, useBeside } from "./ChatBeside.tsx"
import { Conversation } from "./Fold.tsx"
import { createNodeConversation } from "./conversation.ts"

export function Margin(props: { readonly node?: string; readonly file?: string }) {
  const agents = useAgents()
  const item = createMemo<AgentItem>(() =>
    props.node !== undefined
      ? { kind: "node", id: props.node }
      : { kind: "note", path: props.file ?? "" },
  )
  const row = createMemo(() => agents.chatOf(item())?.id)
  return (
    <Show when={row()} keyed>
      {(id) => <Stood item={item()} id={id} />}
    </Show>
  )
}

/** The card, or the one line saying the conversation is in another pane or
 *  asleep (its standing line, woken only by a press). */
function Stood(props: { readonly item: AgentItem; readonly id: string }) {
  const agents = useAgents()
  const beside = useBeside(() => props.id)
  const [pressed, setPressed] = createSignal(false)
  const row = () => agents.at(props.id)
  const asleep = () => row()?.standing === "asleep"
  return (
    <Show
      when={beside() === null}
      fallback={<BesideLine item={props.item} id={props.id} />}
    >
      <Show when={!asleep() || pressed()} fallback={
        <button type="button"
          class="inline-flex items-center gap-1 rounded-control border border-rule bg-panel px-2 py-1 text-label text-muted hover:bg-ink/5"
          data-testid={TESTID.chatMarginAsleep} data-agent={props.id} data-standing={row()?.standing}
          onMouseDown={event => event.preventDefault()} onClick={() => setPressed(true)}>
          <Show when={row()}>{(held) => <StandingWords row={held()} />}</Show>
        </button>
      }>
        <Present id={props.id} />
      </Show>
    </Show>
  )
}

/** The conversation itself, over the page's own session. */
function Present(props: { readonly id: string }) {
  const agents = useAgents()
  const { chat: page } = createNodeConversation(() => props.id)
  // The card fills the window under its own top edge: the page may put a
  // heading or filter above the grid, so the available height is measured
  // against the card's actual position rather than assuming the bar's.
  const [card, setCard] = createSignal<HTMLElement>()
  const fit = (el: HTMLElement) => {
    const top = Math.max(el.getBoundingClientRect().top, 0)
    const height = Math.max(160, window.innerHeight - top - 4)
    const next = `${height}px`
    if (el.style.height !== next) el.style.height = next
  }
  createEffect(() => card(), el => {
    if (el === undefined) return
    const measure = () => fit(el)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(document.documentElement)
    window.addEventListener("resize", measure)
    window.addEventListener("scroll", measure, { passive: true })
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", measure)
      window.removeEventListener("scroll", measure)
    }
  })
  const pane = usePaneId()
  const here = usePane()
  const index = () => here?.index ?? 0
  // THE ACTIVATION'S CLAIMS, read once for this mount: the slot face is
  // withdrawn with the activation that holds them, so the holder is this
  // margin's for as long as it is drawn. Reading it in the effect made the
  // holder's own swap (a plugin change with a page open) both a cause of the
  // memo reading the claim and a cause of the effect writing it, so every
  // `useMargin` reader saw the new holder with the stale (empty) claim for a
  // frame and ran again when this effect filled it (Solid's EFFECT_RELAY_TEAR).
  const claims = untrack(currentMarginClaims)
  // One token per mount; the claim follows the mounted margin and leaves with
  // it. The activation's claims are held in beside.ts, beside the rule that
  // reads them.
  createEffect(
    () => ({ pane: pane(), index: index(), id: props.id }),
    (seen) => {
      const token = {}
      claims?.hold(token, seen.pane, seen.index, seen.id)
      return () => claims?.release(token)
    },
  )
  const owns = () => {
    const held = claims?.claims()
    return held !== undefined && marginOwner(held, props.id)?.pane === pane()
  }
  return (
    <Show when={page()} keyed>
      {(current: Chat) => (
        <Show when={owns()} fallback={
          <div class="rounded-surface border border-rule bg-panel px-3 py-1.5 text-label text-muted"
            data-testid={TESTID.chatMarginLine} data-agent={props.id}>Shown in the margin</div>
        }>
          <section
            ref={setCard}
            class="flex flex-col rounded-surface border border-rule bg-panel shadow-raised"
            data-testid={TESTID.chatMargin}
            data-agent={props.id}
            aria-label={agents.at(props.id)?.title}
          >
            <AgentLine chat={current} node={props.id} />
            <AroundRows chat={current}>
              <Conversation chat={current} node={props.id} fill />
            </AroundRows>
          </section>
        </Show>
      )}
    </Show>
  )
}
