import { ChatName } from "./ChatName.tsx"
import { surfaceOf } from "./reading.ts"
import { NewChat, NewChatSaid } from "./NewChat.tsx"
import { createMemo, For, Show } from "solid-js"
import { createMembership } from "@olai/ui-primitives/membership.ts"
import { CHIP_QUIET } from "olai-plugin-layout/chip"
import { ENTRY_SHAPE, REGION, REGION_HEAD, REGION_LABEL } from "olai-plugin-layout/entry"
import { useShown, useRouter } from "olai-plugin-navigation/routing"
import { isCurrent } from "./here.ts"
import { servedDirectory } from "../vault.ts"
import { DOT } from "@olai/web/client/readout.ts"
import { Tip } from "@olai/web/client/Tip.tsx"
import { SHOWN_WITHOUT_HOVER } from "@olai/ui-primitives/touch.ts"
import { agoOf, createNow } from "@olai/web/client/ago.ts"
import { TESTID } from "../../testids.ts"
import { AgentMark } from "../chat/AgentMark.tsx"
import { useAgents } from "./answered.tsx"
import { focusAgent, visitAgent } from "./focus.ts"
import { drawnIn } from "./beside.ts"
import { chatRouteOf } from "./route.ts"
import { navigation } from "../navigation.ts"
import { intentOf } from "@olai/surface"
import { LOOK, type Row } from "./roster.ts"
import { awake } from "../../attention.ts"
import { ChatRowMenu } from "./ChatRowMenu.tsx"
import { needing } from "./attention-order.ts"
import { byActivity } from "./activity-order.ts"
import { unfolded } from "./folding.ts"
import { useChatBeside } from "./ChatBeside.tsx"
import { itemOf } from "@olai/format"
import { listen } from "@olai/ui-primitives/listen.ts"

/** THE DOOR A ROW IS: the chat's own page as the link's address, and a plain
 *  press that goes to the chat's desk (`./focus.ts`). Any other press — `Alt`,
 *  a middle button, a modifier the browser keeps — is the link's own. */
const createFocus = () => {
  const router = useRouter()
  return {
    href: (row: Row) => router.routes.href(chatRouteOf(itemOf(row.id))),
    press: (event: MouseEvent, row: Row) => {
      const nav = navigation()
      if (nav === undefined || intentOf(event) !== "go") return
      event.preventDefault()
      focusAgent(nav, row)
    },
    visit: visitAgent,
  }
}

export function NeedsYou() {
  const shown = useShown()
  const agents = useAgents()
  const focus = createFocus()
  const rows = () => needing(agents.rows())
  // A `ref` callback has no owner in Solid 2: the surface registers itself
  // here, where its cleanup belongs, and the ref only keeps the element.
  let surface: HTMLElement | undefined
  surfaceOf("needs", () => surface, shown)
  return <Show when={rows().length > 0}>
    <section ref={element => { surface = element }} class={REGION} data-testid={TESTID.agentNeedsYou} data-agent-needs-you tabindex={-1}>
      <div class={REGION_HEAD}><h2 class={REGION_LABEL}>Needs you</h2></div>
      <ul class="m-0 list-none p-0"><For each={rows()} keyed={row => row.id}>{row => <li>
        <a href={focus.href(row())} class={`${ENTRY_SHAPE} w-full gap-2 text-left text-doing`} data-testid={TESTID.agentNeedRow}
          data-agent={row().id} data-standing={row().standing} onClick={event => focus.press(event, row())}
          ref={listen("olai-navigated", () => focus.visit(row()))}>
          <span class={`${DOT} ${LOOK[row().standing].dot}`} aria-hidden="true" />
          <ChatName row={row()} />
          <Show when={row().standing === "gone"} fallback={<span class={CHIP_QUIET} data-testid={TESTID.agentWaiting}>{row().waiting}</span>}>
            <span class="shrink-0 text-label text-muted">Not running</span>
          </Show>
        </a>
      </li>}</For></ul>
    </section>
  </Show>
}

export function Chats() {
  const agents = useAgents()
  const focus = createFocus()
  const router = useRouter()
  const now = createNow()
  const shown = useShown()
  /** THE CAP COMES AFTER THE ORDER, which is what makes it safe: the awake
   *  rows are already at the top (`./activity-order.ts`), so ten sleeping
   *  chats can never hide the agent that is waiting on an answer. */
  const rows = () => byActivity(agents.rows()).slice(0, 10)
  /** WHICH ROWS ARE CURRENT, decided once per navigation for the whole list and
   *  handed to each row through a selector: a route read inside every row put
   *  all ten on the router's clock, re-running them all to move one wash. The
   *  set is compared by membership, so a navigation that changes nothing here
   *  wakes nothing here either. */
  const currentIds = createMemo(() => {
    const route = router.route()
    return new Set(agents.rows().filter((row) => isCurrent(servedDirectory()?.claims(), route, row, unfolded(row.id))).map((row) => row.id))
  }, { equals: (a, b) => a.size === b.size && [...a].every((id) => b.has(id)) })
  const current = createMembership(currentIds)
  /** HOW MANY AWAKE CHATS HAVE THEIR PAGE DRAWN in some lane, in front or
   *  kept hidden — the count a scenario waits on for restored tabs to finish
   *  being drawn ahead of time (`data-drawn-chats`). */
  const drawnChats = createMemo(() => {
    const pages = (navigation()?.lanes() ?? []).flatMap((lane) => lane.panes().map((pane) => pane.route()))
    return agents.rows().filter((row) => awake(row.standing) && drawnIn(pages, row.id) !== null).length
  }, { name: "chats.drawn" })
  // `tabindex={-1}` so a door can put the caret here, which scrolls the list
  // into view below the files (`./ChatsThumb.tsx`); Tab still walks its rows.
  let surface: HTMLElement | undefined
  surfaceOf("roster", () => surface, shown)
  return <section ref={element => { surface = element }} class={REGION} data-testid={TESTID.agentRoster} tabindex={-1}
    data-drawn-chats={drawnChats()}>
    <div class={REGION_HEAD}>
      <h2 class={REGION_LABEL}>Chats</h2>
      <NewChat />
    </div>
    <NewChatSaid />
    <ul class="m-0 list-none p-0"><For each={rows()} keyed={row => row.id}>{row => <li class="group/chat relative">
      {/* THE WHOLE TITLE under the pointer, because the row truncates it. It
          is a convenience and nothing more: the same words are the anchor's
          own text, so a reader who never hovers already has them. */}
      <Tip text={agents.named(row()).name}>
      <a href={focus.href(row())} class={`${ENTRY_SHAPE} w-full gap-2 text-left`} data-testid={TESTID.agentRow}
        data-agent={row().id} data-engine={row().engine} data-standing={row().standing} aria-current={current(row().id) ? "page" : undefined}
        data-unread={row().unread ? "true" : undefined}
        onClick={event => focus.press(event, row())}
        ref={listen("olai-navigated", () => focus.visit(row()))}>
        <AgentMark id={row().engine} /><span class="sr-only">{row().engine}</span>
        {/* THE DOT SAYS WHETHER THIS CHAT IS AWAKE, and nothing finer: the
            four awake standings wear their own colour from the one table
            (`./roster.ts`), and an asleep, unbound or stopped row wears
            nothing — a list of chats is a list of what is there, and only the
            live ones are holding a seat. It is the answer to the question the
            column could not answer before: a ninth agent is refused for want
            of a seat, and WHICH EIGHT have one is now visible from here. Named
            for a reader who cannot see the colour; the exact standing is still
            `data-standing` on the row. */}
        <Show when={awake(row().standing)}>
          <span class={`${DOT} ${LOOK[row().standing].dot}`} role="img" aria-label={LOOK[row().standing].label} />
        </Show>
        <ChatName row={row()} class={["min-w-0 flex-1 truncate", { "font-semibold": row().unread }]} />
        <Show when={row().unread}><span class="sr-only"> Unread</span></Show>
        <Show when={row().said?.at ?? row().changed}>{at => <span class="shrink-0 tabular-nums text-caption text-muted">{agoOf(at(), now())}</span>}</Show>
      </a>
      </Tip>
      {/* THE CONTROLS, beside the row rather than inside it: a control inside
          an anchor is a control whose activation is also a navigation (the
          pins' rule). Revealed on hover or focus, over the row's right edge on
          the column's own ground — and on a screen with no hover to offer,
          simply drawn (`@olai/ui-primitives`'s `SHOWN_WITHOUT_HOVER`). The
          `•••` is always there — every row has verbs — and the beside door
          only above `md`, where there are panes side by side to put a
          conversation in; below it the panes are a strip of tabs, one at a
          time, and "beside" names nothing a reader would see. */}
      <div class="absolute right-1 top-1/2 flex -translate-y-1/2 items-center gap-1">
        <BesideDoor id={row().id} name={agents.named(row()).name} />
        <ChatRowMenu row={row()} />
      </div>
    </li>}</For></ul>
  </section>
}

/** THE TWO-COLUMN BUTTON on a Chats row: this chat's page in the pane to the
 *  right of the focused one, or — while a pane already has it — that pane
 *  focused, which is the drawn-once rule every *Open beside* obeys
 *  (`./ChatBeside.tsx`). */
function BesideDoor(props: { readonly id: string; readonly name: string }) {
  const { beside, press } = useChatBeside(() => itemOf(props.id))
  return (
    <Tip text={beside() === null ? "Open beside" : "Shown beside"}>
    <button type="button"
      class={`hidden size-6 items-center justify-center rounded-control bg-desk text-muted opacity-0 shadow-raised hover:text-ink focus-visible:opacity-100 group-hover/chat:opacity-100 md:inline-flex ${SHOWN_WITHOUT_HOVER}`}
      data-testid={TESTID.chatBeside} data-agent={props.id} data-item={props.id}
      data-beside={String(beside() !== null)}
      aria-label={beside() === null ? `Open ${props.name} beside` : `${props.name} is shown beside`}
      onClick={(event) => { event.stopPropagation(); press() }}>
      <svg viewBox="0 0 16 16" class="size-3.5" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5">
        <rect x="2" y="3" width="12" height="10" rx="1.5" />
        <path d="M9.5 3v10" />
      </svg>
    </button>
    </Tip>
  )
}
