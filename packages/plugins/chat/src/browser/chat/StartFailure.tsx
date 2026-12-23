/**
 * WHAT A CHAT SAYS WHEN IT DID NOT START, and could not tell anybody at the
 * time: a plugin's delivery woke a sleeping seat and the wake failed, or a
 * fresh start failed with no page on it. The seat stays alive with its
 * credential and whatever message was held for it; every reader that opens
 * the chat later reads this notice off the same state.
 *
 * The bound sentence is for a chat that already had a conversation to return
 * to; the unbound one is for a node that had none yet. Both retry by the
 * gesture their own face offers, so the sentence names it. The held line is
 * the second half of the same fact — the message is still on the seat.
 */
import { type Accessor, createMemo, For, Show } from "solid-js"
import type { ChatState } from "olai-plugin-chat/wire"
import { TESTID } from "../../testids.ts"
import { startFailureLines } from "./start-failure.ts"


export function StartFailureNotice(props: {
  readonly state: Accessor<ChatState>
  readonly where: "bound" | "unbound"
  readonly class?: string
}) {
  const lines = createMemo(() => startFailureLines(props.state(), props.where))
  return <Show when={lines().length > 0}>
    <div role="alert" data-testid={TESTID.chatTrouble} class={props.class}>
      <For each={lines()}>{line => <p class="m-0 text-label text-alarm">{line}</p>}</For>
    </div>
  </Show>
}
