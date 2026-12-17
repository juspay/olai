/**
 * THE CHATS IN MOTION ON NOW — every chat working, waking or waiting on you,
 * in the Chats list's own order and words: its engine mark, its name, how it
 * stands and the last
 * thing its agent said, on one line. A chat waiting on a person is a link to
 * its page and nothing more: Now takes no answer here.
 */
import { itemOf, itemKey } from "@olai/format"
import { createMemo, For, Show } from "solid-js"

import { chatAddressOf } from "../../chat-address.ts"
import { AgentMark } from "../chat/AgentMark.tsx"
import { useAgents } from "./answered.tsx"
import { chatsOf } from "./chats-order.ts"
import { type Row, LOOK } from "./roster.ts"
import { NOTE } from "olai-plugin-now/contract"
import { REGION_LABEL } from "olai-plugin-layout/entry"

const SHAPE = "flex min-h-11 w-full items-center gap-2 rounded-control px-2 py-1 text-body leading-snug no-underline md:min-h-7 md:py-0.5"

function RowLine(props: { readonly row: Row }) {
  const agents = useAgents()
  return (
    <>
      <AgentMark id={props.row.engine} />
      <span class="min-w-0 truncate text-ink">{agents.named(props.row).name}</span>
      <span class="shrink-0 text-caption text-muted">{LOOK[props.row.standing].label}</span>
      <Show when={props.row.said}>{(words) =>
        <span class="min-w-0 flex-1 truncate text-caption text-muted">{words().text}</span>}</Show>
    </>
  )
}

export function NowMotion() {
  const agents = useAgents()
  const nowChat = itemKey({ kind: "note", path: NOTE })
  const rows = createMemo(() => chatsOf(agents).seated.filter((row) =>
    row.id !== nowChat && (row.standing === "needs-you" || row.standing === "working" || row.standing === "waking")), {
    name: "now.motion",
    equals: (a, b) => a.length === b.length && a.every((row, at) => row === b[at]),
  })
  return (
    <Show when={rows().length > 0}>
      <section class="now-motion mb-3">
        <h2 class={`${REGION_LABEL} mb-1`}>In motion</h2>
        <ul class="m-0 list-none p-0">
          <For each={rows()} keyed={(row) => row.id}>{(row) =>
            <li>
              <Show when={row().standing === "needs-you"} fallback={
                <div class={SHAPE} data-agent={row().id}><RowLine row={row()} /></div>
              }>
                <a class={`${SHAPE} text-ink hover:bg-ink/5`} href={chatAddressOf(itemOf(row().id))} data-agent={row().id}>
                  <RowLine row={row()} />
                </a>
              </Show>
            </li>}
          </For>
        </ul>
      </section>
    </Show>
  )
}
