/**
 * THE SIDEBAR'S **CHATS** — the first list in the column, and the way a
 * person running several conversations moves between them.
 *
 * Every chat holding a seat is in it (awake, or not running), by the name it
 * shows, in an order no change of state moves (`./chats-order.ts`). Each row
 * says how its chat stands: the dot, the name in bold while something it said
 * is unread, and on the right what matters for that standing. Under them one
 * folded line, **Asleep**, holds the rest. Beside the heading, a count of the
 * chats that need you is the door to the next one.
 *
 * A press goes to the chat's own tab (`./focus.ts`'s `focusAgent`); `Alt` +
 * click, or *Open beside* in the row's `•••`, puts the conversation in the pane
 * to the right instead (`besideAgent`).
 */
import { ChatName } from "./ChatName.tsx"
import { surfaceOf } from "./reading.ts"
import { NewChat, NewChatSaid } from "./NewChat.tsx"
import { createMemo, For, Match, Show, Switch } from "solid-js"
import { createMembership } from "@olai/ui-primitives/membership.ts"
import { CHIP_QUIET } from "olai-plugin-layout/chip"
import { ENTRY_SHAPE, REGION, REGION_HEAD, REGION_LABEL } from "olai-plugin-layout/entry"
import { useShown, useRouter } from "olai-plugin-navigation/routing"
import { isCurrent } from "./here.ts"
import { servedDirectory } from "../vault.ts"
import { DOT } from "@olai/web/client/readout.ts"
import { Tip } from "@olai/web/client/Tip.tsx"
import { agoOf, createNow } from "@olai/web/client/ago.ts"
import { createNow as createTicking, outFor } from "../chat/elapsed.ts"
import { TESTID } from "../../testids.ts"
import { AgentMark } from "../chat/AgentMark.tsx"
import { useAgents } from "./answered.tsx"
import { besideAgent, focusAgent, focusNextNeeding } from "./focus.ts"
import { drawnIn } from "./beside.ts"
import { chatRouteOf } from "./route.ts"
import { navigation } from "../navigation.ts"
import { intentOf } from "@olai/surface"
import { LOOK, seated, type Row } from "./roster.ts"
import { awake } from "../../attention.ts"
import { ChatRowMenu } from "./ChatRowMenu.tsx"
import { chatsList, needingYou } from "./chats-order.ts"
import { asleepFolded, setAsleepFolded } from "./asleep-fold.ts"
import { unfolded } from "./folding.ts"
import { itemOf } from "@olai/format"

/** THE ROW IN FRONT, decided once per navigation for the whole list: the chats
 *  whose page the front pane shows, compared by membership so a navigation
 *  that changes nothing here wakes nothing here either. */
const createCurrent = () => {
  const agents = useAgents()
  const router = useRouter()
  const ids = createMemo(() => {
    const route = router.route()
    return new Set(agents.rows().filter((row) => isCurrent(servedDirectory()?.claims(), route, row, unfolded(row.id))).map((row) => row.id))
  }, { equals: (a, b) => a.size === b.size && [...a].every((id) => b.has(id)), name: "chats.current" })
  return { ids, has: createMembership(ids) }
}

/** A press on a row: a plain one goes to the chat's own tab, `Alt` + click to
 *  the pane on the right. Any other press — a middle button, a modifier the
 *  browser keeps — is the link's own. */
const press = (event: MouseEvent, row: Row): void => {
  const nav = navigation()
  const intent = intentOf(event)
  if (nav === undefined || (intent !== "go" && intent !== "right")) return
  event.preventDefault()
  if (intent === "go") focusAgent(nav, row)
  else besideAgent(nav, row)
}

/** WHAT MATTERS FOR THIS STANDING, at the row's right: how long it has been
 *  working, how many questions wait, that it is not running, or else how long
 *  ago it last said something. */
function RowState(props: { readonly row: Row; readonly ago: () => number; readonly ticking: () => number }) {
  const said = () => props.row.said?.at ?? props.row.changed
  return <Switch fallback={<Show when={said()}>{(at) =>
    <span class="shrink-0 tabular-nums text-caption text-muted">{agoOf(at(), props.ago())}</span>}</Show>}>
    <Match when={props.row.standing === "working" && props.row.since}>{(since) =>
      <span class="shrink-0 tabular-nums text-caption text-muted" data-testid={TESTID.agentWorkingFor}>{outFor(since(), props.ticking())}</span>}</Match>
    <Match when={props.row.standing === "needs-you"}>
      <span class={CHIP_QUIET} data-testid={TESTID.agentWaiting}>{props.row.waiting}</span>
    </Match>
    <Match when={props.row.standing === "gone"}>
      <span class="shrink-0 text-label text-muted">Not running</span>
    </Match>
  </Switch>
}

/** ONE ROW: the chat's page as the link, the controls beside it. */
function ChatRow(props: {
  readonly row: Row
  readonly current: boolean
  readonly ago: () => number
  readonly ticking: () => number
}) {
  const agents = useAgents()
  const router = useRouter()
  return <li class="group/chat relative">
    {/* THE WHOLE TITLE under the pointer, because the row truncates it. */}
    <Tip text={agents.named(props.row).name}>
    <a href={router.routes.href(chatRouteOf(itemOf(props.row.id)))} class={`${ENTRY_SHAPE} w-full gap-2 text-left`}
      data-testid={TESTID.agentRow} data-agent={props.row.id} data-engine={props.row.engine}
      data-standing={props.row.standing} aria-current={props.current ? "page" : undefined}
      data-unread={props.row.unread ? "true" : undefined}
      onClick={(event) => press(event, props.row)}>
      <AgentMark id={props.row.engine} /><span class="sr-only">{props.row.engine}</span>
      {/* THE DOT SAYS HOW A SEATED CHAT STANDS, from the one table
          (`./roster.ts`'s `LOOK`), and is named for a reader who cannot see
          the colour. An asleep chat wears none: it is a thing that is there,
          not a thing that is doing something. */}
      <Show when={seated(props.row.standing)}>
        <span class={`${DOT} ${LOOK[props.row.standing].dot}`} role="img" aria-label={LOOK[props.row.standing].label} />
      </Show>
      <ChatName row={props.row} class={["min-w-0 flex-1 truncate", { "font-semibold": props.row.unread }]} />
      <Show when={props.row.unread}><span class="sr-only"> Unread</span></Show>
      <RowState row={props.row} ago={props.ago} ticking={props.ticking} />
    </a>
    </Tip>
    {/* THE `•••`, beside the row rather than inside it: a control inside an
        anchor is a control whose activation is also a navigation. Revealed on
        hover or focus, and drawn on a screen with no hover
        (`./ChatRowMenu.tsx`). */}
    <div class="absolute right-1 top-1/2 flex -translate-y-1/2 items-center gap-1">
      <ChatRowMenu row={props.row} />
    </div>
  </li>
}

export function Chats() {
  const agents = useAgents()
  const shown = useShown()
  const current = createCurrent()
  const list = createMemo(() => chatsList(agents.rows(), (row) => agents.named(row).name), { name: "chats.list" })
  const needing = createMemo(() => needingYou(list().seated).length, { name: "chats.needing" })
  const ago = createNow()
  const ticking = createTicking(() => list().seated.some((row) => row.standing === "working"))
  /** HOW MANY AWAKE CHATS HAVE THEIR PAGE DRAWN in some lane, in front or
   *  kept hidden — the count a scenario waits on for restored tabs to finish
   *  being drawn ahead of time (`data-drawn-chats`). */
  const drawnChats = createMemo(() => {
    const pages = (navigation()?.lanes() ?? []).flatMap((lane) => lane.panes().map((pane) => pane.route()))
    return agents.rows().filter((row) => awake(row.standing) && drawnIn(pages, row.id) !== null).length
  }, { name: "chats.drawn" })
  /** THE COUNT'S PRESS: the next chat that needs you after the one in front. */
  const goToNext = () => {
    const nav = navigation()
    if (nav !== undefined) focusNextNeeding(nav, list().seated, (row) => current.has(row.id))
  }
  // `tabindex={-1}` so a door can put the caret here (`./ChatsThumb.tsx`), which
  // scrolls the list into view; Tab still walks its rows. A `ref` callback has
  // no owner in Solid 2: the surface registers here, and the ref keeps the
  // element.
  let surface: HTMLElement | undefined
  surfaceOf(() => surface, shown)
  return <section ref={element => { surface = element }} class={REGION} data-testid={TESTID.agentRoster} tabindex={-1}
    data-drawn-chats={drawnChats()}>
    <div class={REGION_HEAD}>
      <h2 class={REGION_LABEL}>Chats</h2>
      <span class="flex-1" />
      <Show when={needing() > 0}>
        <Tip text="Go to the next chat that needs you">
          <button type="button" class={`${CHIP_QUIET} cursor-pointer text-doing`} data-testid={TESTID.agentNeedCount}
            data-count={needing()}
            onClick={(event) => { event.stopPropagation(); goToNext() }}>
            {needing() === 1 ? "1 needs you" : `${needing()} need you`}
          </button>
        </Tip>
      </Show>
      <NewChat />
    </div>
    <NewChatSaid />
    <ul class="m-0 list-none p-0"><For each={list().seated} keyed={row => row.id}>{row =>
      <ChatRow row={row()} current={current.has(row().id)} ago={ago} ticking={ticking} />}</For></ul>
    <Show when={list().asleepCount > 0}>
      {/* ONE FOLDED LINE for every chat holding no seat, remembered per
          browser (`./asleep-fold.ts`). A press is not leaving, so it stops
          here: the sidebar body puts the phone's drawer away on anything
          that reaches it. */}
      <button type="button" class={`${ENTRY_SHAPE} w-full gap-2 text-left text-muted`} data-testid={TESTID.agentAsleepFold}
        data-count={list().asleepCount} aria-expanded={asleepFolded() ? "false" : "true"}
        onClick={(event) => { event.stopPropagation(); setAsleepFolded(!asleepFolded()) }}>
        <svg viewBox="0 0 16 16" class={["size-3.5 shrink-0 transition-transform duration-100", { "rotate-90": !asleepFolded() }]}
          aria-hidden="true" fill="currentColor">
          <path d="M6.22 3.22a.75.75 0 0 1 1.06 0l4 4a.75.75 0 0 1 0 1.06l-4 4a.75.75 0 1 1-1.06-1.06L9.44 8 6.22 4.28a.75.75 0 0 1 0-1.06z" />
        </svg>
        <span class="min-w-0 flex-1 truncate">Asleep</span>
        <span class="shrink-0 tabular-nums text-caption">{list().asleepCount}</span>
      </button>
      <Show when={!asleepFolded()}>
        <ul class="m-0 list-none p-0"><For each={list().asleep} keyed={row => row.id}>{row =>
          <ChatRow row={row()} current={current.has(row().id)} ago={ago} ticking={ticking} />}</For></ul>
      </Show>
    </Show>
  </section>
}
