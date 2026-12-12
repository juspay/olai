/** THE `+` ON THE CHATS HEADING — the sidebar's way to a new conversation.
 *  With an engine that can start, it opens the palette already at New chat's
 *  where level (`./new-chat-level.ts`) through navigation's declared palette
 *  service; without one, it opens the engine menu (`./EngineMenu.tsx`) under
 *  itself — one quiet line and the plugins panel's door. A real button: Tab
 *  reaches it, Enter and Space press it, and the menu hands focus back to it
 *  on Escape. */
import { LAYER } from "@olai/web/client/layer.ts"
import { TESTID } from "../../testids.ts"
import { createSignal, lazy, Loading, Show } from "solid-js"
import type { MenuOpening } from "@olai/web/client/menu-focus.ts"
import { HEAD_ACTION } from "olai-plugin-layout/entry"
import { SaidLine } from "@olai/web/client/SaidLine.tsx"
import { Tip } from "@olai/web/client/Tip.tsx"
import { palette } from "../navigation.ts"
import { useAgents } from "./answered.tsx"
import { agentReadings } from "./reading.ts"
import { NEW_CHAT_ROW } from "./new-chat-level.ts"
const EngineMenu = lazy(() => import("./EngineMenu.tsx"))

export function NewChat() {
  const agents = useAgents()
  /** THE CHAT BEING MADE, read where it is used rather than taken once: the
   *  reading is this activation's and arrives (and leaves) with it. */
  const creation = () => agentReadings()?.newChat
  const busy = () => {
    const made = creation()
    return made === undefined ? undefined : made.pending() ? "true" : "false"
  }
  const [menu, setMenu] = createSignal<{ readonly at: HTMLElement; readonly opening: MenuOpening } | null>(null)
  // A press on the `+` while its menu is up is the menu's outside-press: it
  // has shut by the time the click lands, and must not open again.
  let shutting = false
  return <>
    <Tip text="New chat">
    <button type="button" class={HEAD_ACTION} data-testid={TESTID.chatNew}
      aria-label="New chat" aria-haspopup={agents.engines().length === 0 ? "menu" : "dialog"}
      aria-expanded={menu() !== null ? "true" : "false"} aria-busy={busy()}
      onPointerDown={() => { shutting = menu() !== null }}
      onClick={event => {
        // Deliberately LET the click bubble: the sidebar body puts the phone
        // drawer away, which is what a new chat wants — the palette opens over
        // the page the drawer was covering. The engine menu is portalled and
        // anchored to this button's last box, so it stays.
        if (shutting) { shutting = false; setMenu(null); return }
        // `detail` 0 is an activation no pointer made, which is the
        // keyboard's: it wants the caret on the first entry.
        if (agents.engines().length === 0) {
          setMenu({ at: event.currentTarget, opening: event.detail === 0 ? "first" : "pointer" })
          return
        }
        const control = palette()
        const made = creation()
        if (control === undefined || made === undefined) { made?.say({ tone: "alarm", text: "Chat isn't available" }); return }
        made.say(undefined)
        control.showAt([NEW_CHAT_ROW])
      }}>
      <svg viewBox="0 0 16 16" class="size-3.5" aria-hidden="true" fill="currentColor">
        <path d="M8 2.75a.75.75 0 0 1 .75.75v3.75h3.75a.75.75 0 0 1 0 1.5H8.75v3.75a.75.75 0 0 1-1.5 0V8.75H3.5a.75.75 0 0 1 0-1.5h3.75V3.5A.75.75 0 0 1 8 2.75z" />
      </svg>
    </button>
    </Tip>
    {/* THE BOUNDARY IS DRAWN WITH THE BUTTON, not with the menu: one that is
        made the moment the press lands has never revealed, so it shows its
        fallback for the few milliseconds the chunk takes — a flicker under the
        pointer. Revealed once, it holds the change instead. */}
    <Loading><Show when={menu()}>{anchor => <EngineMenu layer={LAYER.over} anchor={anchor().at} opening={anchor().opening} engines={agents.standings()}
      close={() => setMenu(null)} pick={() => setMenu(null)} />}</Show></Loading>
  </>
}

/** What the `+` could not do, said under the heading it sits on. */
export function NewChatSaid() {
  return <Show when={agentReadings()?.newChat.said()}>{said => <SaidLine said={said()} testid={TESTID.agentRefused} class="px-2.5 text-label" />}</Show>
}
