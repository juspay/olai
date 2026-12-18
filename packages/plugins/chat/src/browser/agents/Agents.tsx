/**
 * THE CHATS LIST — the list beside a chat's page and the page at `/chats`, and
 * the way a person running several conversations moves between them.
 *
 * Every chat holding a seat is in it (awake, or not running), grouped **Needs
 * you**, **Working** and **Idle**, by the name it shows inside a group
 * (`./chats-order.ts`); a group holding no chat draws no heading. Each row
 * says how its chat stands: the dot, the name in bold while something it said
 * is unread, a muted line under the name with the last thing its agent said,
 * and for an outline row the file's name beside its name. Under the groups one
 * folded line, **Asleep**, holds the rest. Beside the heading, a count of the
 * chats that need you is the door to the next one.
 *
 * A press goes to the chat's own page (`./focus.ts`'s `focusAgent`); `Alt` +
 * click, or *Open beside* in the row's `•••`, puts the conversation in the pane
 * to the right instead (`besideAgent`).
 *
 * THE ROW'S HREF IS THE CHAT'S OWN PAGE. The browser's own gestures for a
 * link — `Cmd`/`Ctrl` + click and a middle button — follow that href in a
 * browser tab, and the plain press goes through `focusAgent`, which finds the
 * pane that already holds this chat.
 */
import { ChatName } from "./ChatName.tsx"
import { sentMarks } from "./sent.ts"
import { openSay } from "./say.tsx"
import { SHOWN_WITHOUT_HOVER } from "@olai/ui-primitives/touch.ts"
import { NewChat, NewChatSaid } from "./NewChat.tsx"
import { createMemo, For, Match, Show, Switch } from "solid-js"
import { createMembership } from "@olai/ui-primitives/membership.ts"
import { CHIP_QUIET } from "olai-plugin-layout/chip"
import { ENTRY_INK, ENTRY_SHAPE, QUIET_INK, REGION, REGION_HEAD, REGION_LABEL } from "olai-plugin-layout/entry"
import { PAGE_TITLE } from "@olai/web/client/look.ts"
import { useShown, useRouter } from "olai-plugin-navigation/routing"
import { isCurrentHere } from "./here.ts"
import { DOT } from "@olai/web/client/readout.ts"
import { Tip } from "@olai/web/client/Tip.tsx"
import { agoOf, createNow } from "@olai/web/client/ago.ts"
import { createNow as createTicking, outFor } from "../chat/elapsed.ts"
import { TESTID } from "../../testids.ts"
import { AgentMark } from "../chat/AgentMark.tsx"
import { useAgents } from "./answered.tsx"
import { besideAgent, focusAgent, focusNextNeeding } from "./focus.ts"
import { chatRouteOf } from "./route.ts"
import { navigation } from "../navigation.ts"
import { intentOf } from "@olai/surface"
import { lastHeard, LOOK, seated, sendable, type Row } from "./roster.ts"
import { ChatRowMenu } from "./ChatRowMenu.tsx"
import { chatsOf, needingYou } from "./chats-order.ts"
import { asleepFolded, setAsleepFolded } from "./asleep-fold.ts"
import { itemOf, nameOf } from "@olai/format"
import { servedDirectory } from "../vault.ts"

/** THE ROW IN FRONT, decided once per navigation for the whole list: the chats
 *  whose page the front pane shows, compared by membership so a navigation
 *  that changes nothing here wakes nothing here either. */
const createCurrent = () => {
  const agents = useAgents()
  const router = useRouter()
  const ids = createMemo(() => {
    const route = router.route()
    return new Set(agents.rows().filter((row) => isCurrentHere(route, row)).map((row) => row.id))
  }, { equals: (a, b) => a.size === b.size && [...a].every((id) => b.has(id)), name: "chats.current" })
  return { ids, has: createMembership(ids) }
}

/** A press on a row: a plain one goes to the chat's own page, `Alt` + click to
 *  the pane on the right, `Alt` + `Shift` to a pane of its own. All three are
 *  the app's, and all three are spelled here rather than left to the href —
 *  the href is the chat's own page, and the two `Alt` gestures ask for the
 *  conversation beside. What is left is the browser's: a middle button,
 *  `Cmd`/`Ctrl` + click, which open that page in a tab of their own. */
const press = (event: MouseEvent, row: Row): void => {
  const nav = navigation()
  const intent = intentOf(event)
  if (nav === undefined || intent === null) return
  event.preventDefault()
  if (intent === "go") focusAgent(nav, row)
  else besideAgent(nav, row, intent === "new-pane")
}

/** WHAT MATTERS FOR THIS STANDING, at the row's right: how long it has been
 *  working, how many questions wait, that it is not running, or else how long
 *  ago it last said something. */
function RowState(props: { readonly row: Row; readonly ago: () => number; readonly ticking: () => number }) {
  const said = () => lastHeard(props.row)
  return <Switch fallback={<Show when={said()}>{(at) =>
    <span class="shrink-0 tabular-nums text-caption text-muted" data-testid={TESTID.agentAgo}>{agoOf(at(), props.ago())}</span>}</Show>}>
    {/* SENT, FOR A MOMENT, after a quick send to this chat from the palette
        (`./say.tsx`) — then its state again, as it changes. */}
    <Match when={sentMarks()?.sent(props.row.id)}>
      <span class="shrink-0 text-caption font-medium text-ink" data-testid={TESTID.agentSent}>Sent</span>
    </Match>
    <Match when={props.row.standing === "waking"}>
      <span class="shrink-0 text-caption text-muted">{LOOK.waking.label}</span>
    </Match>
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
  /** THE CHAT'S OWN PAGE, spelled by the router so a browser tab opened from
   *  this row lands where a plain press does. */
  const href = () => router.routes.href(chatRouteOf(itemOf(props.row.id)))
  /** THE FILE AN OUTLINE CHAT'S ROW IS IN, its suffix dropped: named beside
   *  the chat's name so a person knows which outline the row belongs to —
   *  unless that would repeat the chat's own name word for word. */
  const fileOf = () => {
    if (props.row.kind !== "node") return undefined
    const claims = servedDirectory()?.claims()
    if (claims === undefined) return undefined
    const file = nameOf(claims, props.row.file)
    return file === agents.named(props.row).name ? undefined : file
  }
  // WHERE NOTHING HOVERS, THE ROW KEEPS ROOM FOR ITS CONTROLS. Say (and the
  // `•••` where it is drawn) are on all the time there (`SHOWN_WITHOUT_HOVER`),
  // and laid over the row's right end they covered how long ago the chat last
  // spoke; there they stand beside the link instead, in the row's own flow, and
  // Say is a finger's height (`TARGET`'s `min-h-11`). With a hover nothing
  // changes: they are laid over the row, and shown on the hover.
  return <li class="group/chat relative [@media(hover:none)]:min-h-11">
    {/* THE WHOLE TITLE under the pointer, because the row truncates it. */}
    <Tip text={agents.named(props.row).name}>
    <a href={href()} class={`${ENTRY_SHAPE} ${ENTRY_INK} w-full gap-2 text-left [@media(hover:none)]:items-start [@media(hover:none)]:pb-14`}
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
      <span class="flex min-w-0 flex-1 flex-col">
        <span class="flex min-w-0 items-center gap-1.5">
          {/* THE NAME IS THE ROW'S WORD, and the file and time are the lesser
              facts beside it. The file takes only the width the name leaves
              and gives all of it up before the name is cut: its shrink factor
              is far above the name's, so an overflowing line cuts the file to
              nothing first. The time stays whole. */}
          <ChatName row={props.row} class={["min-w-0 shrink truncate", { "font-semibold": props.row.unread }]} />
          <Show when={fileOf()}>{(file) =>
            <span class="min-w-0 shrink-[10000] truncate text-caption text-muted" data-testid={TESTID.agentRowFile}>{file()}</span>}</Show>
          <Show when={props.row.unread}><span class="sr-only"> Unread</span></Show>
          <span class="ml-auto flex shrink-0"><RowState row={props.row} ago={props.ago} ticking={props.ticking} /></span>
        </span>
        <Show when={props.row.said}>{(said) =>
          <span class="truncate text-caption text-muted [@media(hover:none)]:pr-20" data-testid={TESTID.agentRowSaid}>{said().text}</span>}</Show>
      </span>
    </a>
    </Tip>
    {/* THE `•••`, beside the row rather than inside it: a control inside an
        anchor is a control whose activation is also a navigation. Revealed on
        hover or focus, and drawn on a screen with no hover
        (`./ChatRowMenu.tsx`). */}
    <div class="absolute right-1 top-1/2 flex -translate-y-1/2 items-center gap-1 [@media(hover:none)]:bottom-1 [@media(hover:none)]:top-auto [@media(hover:none)]:translate-y-0">
      {/* **SAY**: the palette's quick send, aimed at this chat — an awake one
          only, since the box offers no other (`./say.tsx`). Revealed as the
          `•••` is, and drawn on a screen with no hover, the phone's drawer
          included. */}
      <Show when={sendable(props.row)}>
        <button type="button"
          class={["inline-flex h-6 items-center rounded-control bg-desk px-2 text-caption text-muted opacity-0 shadow-raised hover:text-ink focus-visible:opacity-100 group-hover/chat:opacity-100",
            SHOWN_WITHOUT_HOVER, "[@media(hover:none)]:min-h-11"]}
          data-testid={TESTID.chatSayButton} data-agent={props.row.id}
          aria-label={`Say to ${agents.named(props.row).name}`}
          onClick={(event) => { event.preventDefault(); openSay(props.row.id) }}>
          Say
        </button>
      </Show>
      <ChatRowMenu row={props.row} />
    </div>
  </li>
}

export function Chats(props: { readonly page?: boolean } = {}) {
  const agents = useAgents()
  const shown = useShown()
  const current = createCurrent()
  const list = createMemo(() => chatsOf(agents), { name: "chats.list" })
  const needing = createMemo(() => needingYou(list().seated).length, { name: "chats.needing" })
  const ago = createNow()
  const ticking = createTicking(() => list().seated.some((row) => row.standing === "working"))
  /** THE COUNT'S PRESS: the next chat that needs you after the one in front. */
  const goToNext = () => {
    const nav = navigation()
    if (nav !== undefined) focusNextNeeding(nav, list().seated, (row) => current.has(row.id))
  }
  return <section class={REGION} data-testid={TESTID.agentRoster}>
    <div class={props.page === true ? "mb-2 flex items-center gap-2" : REGION_HEAD}>
      {props.page === true ? <h1 class={`${PAGE_TITLE} min-w-0 flex-1`}>Chats</h1> : <h2 class={REGION_LABEL}>Chats</h2>}
      <Show when={props.page !== true}><span class="flex-1" /></Show>
      <Show when={needing() > 0}>
        <Tip text="Go to the next chat that needs you">
          <button type="button" class={`${CHIP_QUIET} cursor-pointer text-doing`} data-testid={TESTID.agentNeedCount}
            data-count={needing()}
            onClick={() => goToNext()}>
            {needing() === 1 ? "1 needs you" : `${needing()} need you`}
          </button>
        </Tip>
      </Show>
      <NewChat />
    </div>
    <NewChatSaid />
    <Show when={props.page === true && list().seated.length === 0 && list().asleepCount === 0}>
      <p class="m-0 px-2 py-3 text-body text-muted">No chats yet. Press + to start one.</p>
    </Show>
    <For each={list().groups} keyed={(group) => group.key}>{group =>
      <div>
        <h3 class={REGION_LABEL} data-testid={TESTID.agentGroup} data-group={group().key}>
          {group().said} <span class="tabular-nums">{group().rows.length}</span>
        </h3>
        <ul class="m-0 list-none p-0"><For each={group().rows} keyed={(row) => row.id}>{row =>
          <ChatRow row={row()} current={current.has(row().id)} ago={ago} ticking={ticking} />}</For></ul>
      </div>
    }</For>
    <Show when={list().asleepCount > 0}>
      {/* ONE FOLDED LINE for every chat holding no seat, remembered per
          browser (`./asleep-fold.ts`).

          HOW MANY OF THEM ARE UNREAD, folded or open: the rows' own mark,
          summed over all of them (`./chats-order.ts`), in the weight an
          unread row's name has. The ten drawn when open may not be all of
          them, so the line says it either way. None unread, nothing said. */}
      <button type="button" class={`${ENTRY_SHAPE} ${QUIET_INK} w-full gap-2 text-left`} data-testid={TESTID.agentAsleepFold}
        data-count={list().asleepCount} data-unread={list().asleepUnread > 0 ? list().asleepUnread : undefined}
        aria-expanded={asleepFolded() ? "false" : "true"}
        onClick={() => setAsleepFolded(!asleepFolded())}>
        <svg viewBox="0 0 16 16" class={["size-3.5 shrink-0 transition-transform duration-100", { "rotate-90": !asleepFolded() }]}
          aria-hidden="true" fill="currentColor">
          <path d="M6.22 3.22a.75.75 0 0 1 1.06 0l4 4a.75.75 0 0 1 0 1.06l-4 4a.75.75 0 1 1-1.06-1.06L9.44 8 6.22 4.28a.75.75 0 0 1 0-1.06z" />
        </svg>
        <span class="min-w-0 flex-1 truncate">Asleep</span>
        <Show when={list().asleepUnread > 0}>
          <span class="shrink-0 font-semibold text-caption">{list().asleepUnread} unread</span>
        </Show>
        <span class="shrink-0 tabular-nums text-caption">{list().asleepCount}</span>
      </button>
      <Show when={!asleepFolded()}>
        <ul class="m-0 list-none p-0"><For each={list().asleep} keyed={row => row.id}>{row =>
          <ChatRow row={row()} current={current.has(row().id)} ago={ago} ticking={ticking} />}</For></ul>
      </Show>
    </Show>
  </section>
}
