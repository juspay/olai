import { createMemo, For, Show } from "solid-js"
import type { Route } from "olai-plugin-navigation/contract"
import { Markdown } from "@olai/markdown-ui/Markdown.tsx"
import { awake } from "../attention.ts"
import type { Roster } from "./agents/answered.tsx"
import type { Chat } from "./chat/state.ts"
import { servedDirectory } from "./vault.ts"
import { LOOK } from "./agents/roster.ts"
import { itemKey } from "@olai/format"
import { chatPage } from "./agents/route.ts"
import { agentReadings } from "./agents/reading.ts"
import { leaseChat } from "./agents/held-chat.ts"
import { lastTwoTurns } from "./agents/say-line.ts"

/** WHOSE CONVERSATION A LINK IS ABOUT: a chat's own page (`/chat/<item>`,
 *  which is where every door that opens a chat goes), or a node's page, which
 *  draws that node's chat at its foot. The answer is the ITEM KEY, which is
 *  what the wire and the roster are both keyed by. */
export const previewNode = (route: Route) => {
  const chat = chatPage.value(route)
  if (chat !== null) return itemKey(chat)
  return route.kind === "at" && (route.address?.kind === "node" || route.address?.kind === "row")
    ? route.address.id : undefined
}

/**
 * A HOVER READS WHAT IS ALREADY HELD, and asks the server nothing. The card
 * says where the chat lives, its name and how it stands, all of it the
 * roster's. For an awake chat it adds the last two turns, read off the
 * conversation chat's activation keeps for every awake chat
 * (`./agents/held-chat.ts`): no reader, so a hover neither wakes a chat nor
 * keeps one awake, and no conversation UI, visit or composer is taken. A
 * sleeping chat holds nothing, so its card has no words from it.
 */
export function ChatLinkPreview(props: { readonly route: Route; readonly roster: Roster }) {
  // LinkPreview.Preview guarantees one immutable route per mount. A node's
  // chat is the node's own, so the row the preview reads is the node itself.
  const node = previewNode(props.route)!
  const row = () => props.roster.at(node)
  return <>
    <div class="text-xs text-muted">{row()?.file} › Chat</div>
    <strong>{(() => { const at = row(); return at === undefined ? `#${node}` : props.roster.named(at).name })()}</strong>
    <Show when={row()}>{at => <span class="ml-2 rounded border border-rule/60 px-1 text-xs">{LOOK[at().standing].label}</span>}</Show>
    <Show when={row() !== undefined && awake(row()!.standing)}>
      <HeldTurns roster={props.roster} node={node} />
    </Show>
  </>
}

/** An awake chat's last two turns, as the quick send box counts them
 *  (`./agents/say-line.ts`'s `lastTwoTurns`), from the held conversation. */
function HeldTurns(props: { readonly roster: Roster; readonly node: string }) {
  const chat = leaseChat(agentReadings, props.roster, props.node)
  return <Show when={chat()} keyed>{(held) => <Turns chat={held} />}</Show>
}

function Turns(props: { readonly chat: Chat }) {
  const kindOf = (key: string) => props.chat.entry(key)()?.kind
  const keys = createMemo(() => lastTwoTurns(props.chat.rows(), kindOf, props.chat.earlier()).keys
    .filter((key) => { const kind = kindOf(key); return kind === "user" || kind === "agent" }))
  return <>
    <div class="mt-2 space-y-2"><For each={keys()}>{key => {
      const entry = props.chat.entry(key)
      const text = () => { const said = entry(); return said?.kind === "user" || said?.kind === "agent" ? said.text : "" }
      return <div class="text-sm"><span class="text-xs text-muted">{entry()?.kind === "user" ? "You" : "Agent"}</span>
        <Markdown claims={servedDirectory()?.claims()} names={servedDirectory()?.names()} from="" source={text()} class="olai-md-compact line-clamp-3" />
      </div>
    }}</For></div>
    <Show when={keys().length === 0}><p class="text-sm text-muted">No turns yet.</p></Show>
  </>
}
