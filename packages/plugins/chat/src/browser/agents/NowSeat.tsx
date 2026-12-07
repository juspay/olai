/**
 * THE AGENT'S PART OF THE NOW PAGE'S LINE — what chat draws in the seat the
 * Now page keeps for it (`olai-plugin-dashboard/contract`'s `agentLine`):
 * the agent's mark and name, how its chat stands, and — once pressed — the
 * model it runs on and how full its conversation is.
 *
 * Like the line at the top of a note, it is drawn out of the roster and wakes
 * nothing: the model list takes the conversation's lease only once somebody
 * presses **Model**, because changing the model is a verb of the conversation
 * and a page somebody merely looks at must not start an agent.
 */
import { createMemo, createSignal, Show } from "solid-js"
import type { AgentItem } from "@olai/format"

import { TESTID } from "../../testids.ts"
import { Model } from "../chat/Model.tsx"
import { usageOf } from "../chat/usage.ts"
import { AgentMark } from "../chat/AgentMark.tsx"
import { useAgents } from "./answered.tsx"
import { createNodeConversation } from "./conversation.ts"
import { StandingWords } from "./Standing.tsx"

export function NowSeat(props: { readonly item: AgentItem }) {
  const agents = useAgents()
  const row = createMemo(() => agents.chatOf(props.item))
  const [wanted, setWanted] = createSignal(false)
  return (
    <Show when={row()}>{(chat) =>
      <span class="inline-flex flex-wrap items-center gap-2 text-label text-muted" data-testid={TESTID.chatNowSeat} data-agent={chat().engine}>
        <span class="inline-flex items-center gap-1 text-ink"><AgentMark id={chat().engine} />
          {agents.engines().find((one) => one.id === chat().engine)?.name ?? chat().engine}</span>
        <span class="inline-flex items-center gap-1 whitespace-nowrap text-caption">
          <StandingWords row={chat()} />
        </span>
        <Show when={wanted()} fallback={
          <button type="button" class="rounded-control px-1.5 text-label text-muted hover:bg-ink/5 hover:text-ink"
            data-testid={TESTID.chatNowModel} onClick={() => setWanted(true)}>Change model</button>
        }>
          <Leased id={chat().id} />
        </Show>
      </span>
    }</Show>
  )
}

/** The model list, over the conversation's lease, held while it is drawn. */
function Leased(props: { readonly id: string }) {
  const { chat } = createNodeConversation(() => props.id)
  return (
    <Show when={chat()} fallback={<span>Starting…</span>}>
      {(current) => <>
        <Model chat={current()} name={current().state().model ?? "Model"} />
        <Show when={usageOf(current().state().usage)}>{(usage) => <span data-testid={TESTID.chatUsage}>{usage()}</span>}</Show>
      </>}
    </Show>
  )
}
