import { linkPreviews } from "olai-plugin-navigation/contract"
import { noteLine } from "olai-plugin-markdown/contract"
import { agentLine, nowChat, nowRunning } from "olai-plugin-now/contract"
import { NowSeat } from "./browser/agents/NowSeat.tsx"
import { NowChat } from "./browser/agents/NowChat.tsx"
import { NoteLine } from "./browser/agents/NoteLine.tsx"
import { BESIDE, type BesideDoor } from "./beside.ts"
import { ChatLinkPreview, previewNode } from "./browser/LinkPreview.tsx"
import { Landings } from "@olai/plugin-api"
import { holdLandings } from "./browser/landings.ts"
import { SESSION_KIND } from "./binding.ts"
import { browserManagement } from "@olai/surface/management"
import { holdPluginRoster } from "./browser/plugin-roster.ts"
/**
 * Chat owns the activation roster, per-conversation UI, and tab-local folds.
 * Outlines owns the row and page slots; sidebar and navigation own their
 * surfaces. Each mounted fold acquires its keyed wire reading and releases it
 * when its row or slot leaves. No layout shell service is held here.
 *
 * Wired and Faces are held under this activation for chat's internal modules.
 * Cross-plugin live readings are declared services or scoped contributions;
 * naming an unused service would leave this component waiting for no reader.
 */
import type {} from "olai-plugin-navigation/slots"
import type {} from "olai-plugin-outlines/slots"
import type {} from "olai-plugin-sidebar/slots"
import { slotContracts } from "./slots.ts"
import { chatState, type Attention, type AttentionRow } from "./attention.ts"
import type { Route } from "olai-plugin-navigation/routes"
import { itemOf } from "@olai/format"
import {Clocks} from "@olai/plugin-api"
import {fileAccess} from "olai-plugin-vault/contract"
import { definePlugin, Faces, Slots, Wired, Offers } from "@olai/plugin-api"
import { Effect } from "effect"

import { Standing } from "./browser/agents/Standing.tsx"
import { createFolding, holdFolding } from "./browser/agents/folding.ts"
import { createCloses, holdCloses } from "./browser/agents/closing.ts"
import { createDrawnTitles, holdDrawnTitles } from "./browser/agents/called.ts"
import { createHistory, holdHistory } from "./browser/agents/history.ts"
import { Chats } from "./browser/agents/Agents.tsx"
import { followAsleepFold } from "./browser/agents/asleep-fold.ts"
import { ChatsRail } from "./browser/agents/ChatsRail.tsx"
import { railEntries } from "olai-plugin-sidebar/contract"
import { AgentsProvider, createAgents } from "./browser/agents/answered.tsx"
import { rowVerbs } from "./browser/verbs.tsx"
import { agentAboveOf } from "./browser/agents/above.ts"
import { besideItem, focusAgent, goToNextNeeding } from "./browser/agents/focus.ts"
import { CrumbMark } from "./browser/agents/AgentAbove.tsx"
import { trackCamera } from "./browser/chat/camera.ts"
import { Fold } from "./browser/agents/Fold.tsx"
import { PageHead, PageFoot } from "./browser/agents/Page.tsx"
import { ChatPage } from "./browser/agents/ChatPage.tsx"
import { chatPage } from "./browser/agents/route.ts"
import { defineSelfDrawnPage, defineSelfDrawnRoute } from "olai-plugin-navigation/routes"
import { rooms } from "olai-plugin-layout/contract"
import { ChatsPage } from "./browser/agents/ChatsPage.tsx"
import { chatsOf, needingYou } from "./browser/agents/chats-order.ts"
import { browserState as outlineBrowser } from "olai-plugin-outlines/contract"
import { holdPages } from "./browser/pages.ts"
import { agentReadings, createAgentReadings, holdAgentReadings } from "./browser/agents/reading.ts"
import { createUnsentWords, holdUnsentWords } from "./browser/chat/unsent.ts"
import { createSentMarks, holdSentMarks } from "./browser/agents/sent.ts"
import { createChatsLanding, holdChatsLanding } from "./browser/agents/landing.ts"
import { createReveals, holdReveals } from "./browser/agents/reveals.ts"
import { rendererSlots } from "olai-plugin-ui-renderer/contract"
import { createAgentPalette } from "./browser/agents/AgentPalette.ts"
import { openSay } from "./browser/agents/say.tsx"
import { navigation as navigationService, paletteAdapters, paletteControl } from "olai-plugin-navigation/contract"
import { holdDrawnChats, holdNavigation, holdPalette, navigation as heldNavigation } from "./browser/navigation.ts"
import { drawnChats } from "./browser/agents/drawn.ts"
import { holdFaces } from "./browser/faces.ts"
import { readings } from "olai-plugin-search/reading"
import { holdReading } from "./browser/search.ts"
import { references as outlineReferences } from "olai-plugin-outlines/references"
import { holdReferences } from "./browser/references.ts"
import { holdServed, servedDirectory } from "./browser/vault.ts"
import { holdKindReader } from "./browser/kinds.ts"
import { deployment as appDeployment } from "olai-plugin-layout/contract"
import { holdDeployment } from "./browser/deployment.ts"
import { enginesService } from "./browser/engines.tsx"
import { type ChatClient, holdChatWire } from "./browser/wire.ts"


/** THE WIRE IDENTITY, on this door too — and `surface` is the load-bearing
 *  half of it. The tab builds its sibling map out of what each browser half
 *  EXPORTS (`@olai/web`'s `client/wire.ts`), so a half that names no surface is
 *  read as an ENGINE — a plugin that composes no sibling because what it
 *  contributes travels on somebody else's cell — and is mounted without being
 *  dialled. For a plugin that HAS members that is not a smaller tab: its own
 *  client is `null`, and the first face to read one throws inside a render.
 *  `@olai/bundle`'s `composition.test.ts` holds the two doors equal. */
export { name, surface } from "./wire.ts"
import { name } from "./wire.ts"

/** THE SIDEBAR'S HEADING, in this plugin's words. Core keeps the region, the
 *  heading's type and the column's height budget; what a plugin brings is what
 *  it is called and what is under it. */
const SECTION = "Chats"

export default definePlugin({
  name,
  needs: [Landings, Faces, Slots, Wired, Offers, fileAccess, Clocks, rendererSlots],
  apply: Effect.gen(function*() {
    const landingTable = yield* Landings
    yield* Effect.acquireRelease(Effect.sync(() => holdLandings(landingTable)), stop => Effect.sync(stop))
    const slots = yield* Slots
    const faces = yield* Faces
    const wired = yield* Wired
    // The served directory the composer completes a path out of, held for this
    // activation (`./browser/vault.ts`).
    const served = yield* fileAccess
    yield* Effect.acquireRelease(Effect.sync(() => holdServed(served)), stop => Effect.sync(stop))
    // ...and what each kind of file is drawn with, so a chat about a file
    // wears its file's mark (`./browser/kinds.ts`).
    const renderer = yield* rendererSlots
    yield* Effect.acquireRelease(Effect.sync(() => holdKindReader(renderer.read)), stop => Effect.sync(stop))

    // THIS PLUGIN'S OWN MEMBERS, held for the thirty modules that read them at
    // module scope — see `./browser/wire.ts`.
    yield* holdChatWire(() => wired.client() as ChatClient)
    // ...AND WHAT OTHER PLUGINS HUNG, for the two slots this panel is the
    // reader of — for THIS activation, cleared by identity when it stops.
    yield* holdFaces(faces)
    const state = yield* Effect.acquireRelease(Effect.sync(() => runWithOwner(null, () => createRoot(dispose => {
      const agents = createAgents()
      const folding = createFolding()
      // CHATS' UNSENT WORDS that no conversation holds yet, and their moves
      // to and from a conversation's draft (`./browser/chat/unsent.ts`). The
      // readings hand a fresh start's words to them when it stops at a sign-in.
      const unsent = createUnsentWords()
      return {
        dispose, agents, engines: enginesService(agents), readings: createAgentReadings(agents, unsent), folding, history: createHistory(),
        unsent,
        // ...a chat's row saying **Sent** for a moment, where a door lands on
        // the Chats list, and the banner presses a transcript is to answer
        // (`./browser/agents/sent.ts`, `landing.ts`, `reveals.ts`).
        sent: createSentMarks(), landing: createChatsLanding(), reveals: createReveals(),
        // WHICH CHATS THIS READER CLOSED, for the page that would otherwise
        // offer a person their own press back (`./browser/agents/closing.ts`).
        closes: createCloses(),
        // ...and what the chat pages drawn in this tab know a node is called,
        // lent to a label that has no owner to ask with
        // (`./browser/agents/called.ts`).
        titles: createDrawnTitles(),
        // WHICH PAGE A CHAT IS ABOUT, for a tab's dot: chat's own reading of
        // which item a page is (`./browser/agents/here.ts`).
        isCurrent: isCurrentHere,
      }
    }))), state => Effect.sync(state.dispose))
    yield* Effect.acquireRelease(Effect.sync(() => holdAgentReadings(state.readings)), stop => Effect.sync(stop))
    yield* Effect.acquireRelease(Effect.sync(() => holdUnsentWords(state.unsent)), stop => Effect.sync(stop))
    yield* Effect.acquireRelease(Effect.sync(() => holdSentMarks(state.sent)), stop => Effect.sync(stop))
    yield* Effect.acquireRelease(Effect.sync(() => holdChatsLanding(state.landing)), stop => Effect.sync(stop))
    yield* Effect.acquireRelease(Effect.sync(() => holdReveals(state.reveals)), stop => Effect.sync(stop))
    yield* Effect.acquireRelease(Effect.sync(() => holdFolding(state.folding)), stop => Effect.sync(stop))
    yield* Effect.acquireRelease(Effect.sync(() => holdCloses(state.closes)), stop => Effect.sync(stop))
    yield* Effect.acquireRelease(Effect.sync(() => holdDrawnTitles(state.titles)), stop => Effect.sync(stop))
    // ...and the history list's own open/shut, the same owner and the same
    // lifetime as the fold beside it (`./browser/agents/history.ts`).
    yield* Effect.acquireRelease(Effect.sync(() => holdHistory(state.history)), stop => Effect.sync(stop))
    // `chat.state`, as its static door names it (`./attention.ts`): the value
    // is the whole activation state, and it must keep satisfying that shape.
    yield* (yield* Offers).own("state", () => state satisfies Attention)

    yield* Effect.acquireRelease(Effect.sync(trackCamera), stop => Effect.sync(stop))
    yield* slots.register("outline.row.fold", props => <AgentsProvider value={state.agents}><Fold {...props} /></AgentsProvider>, {
      children: [slotContracts["conversation.wake"], slotContracts["tool.reply"], slotContracts["delivery.mark"]],
    })
    yield* slots.register("outline.page.head", props => <AgentsProvider value={state.agents}><PageHead {...props} /></AgentsProvider>)
    // The fold registration above owns the shared conversation locations for
    // this activation. Page faces consume them too; claiming them twice would
    // refuse the activation. Reverse cleanup removes the page before that owner.
    yield* slots.register("outline.page.foot", props => <AgentsProvider value={state.agents}><PageFoot {...props} /></AgentsProvider>)
    // A CONVERSATION'S OWN PAGE, as a self-drawn route — the address every
    // door that opens a chat goes to (`./browser/agents/route.ts`). It is
    // registered on this row rather than in a component of its own because
    // the page is the roster's reader: with chat off there is no page, which
    // is the same sentence the seat and the fold say.
    yield* slots.register(
      "app.route",
      defineSelfDrawnPage(chatPage, props => <AgentsProvider value={state.agents}><ChatPage item={props.value} /></AgentsProvider>),
    )
    const chatsPage = defineSelfDrawnRoute<{}>({
      claims: [{ kind: "exact", path: "/chats" }],
      parse: (pathname) => pathname === "/chats" ? {} : null,
      href: () => "/chats",
      breadcrumb: () => "Chats",
      narrowable: false,
    })
    yield* slots.register(
      "app.route",
      defineSelfDrawnPage(chatsPage, () => <AgentsProvider value={state.agents}><ChatsPage /></AgentsProvider>),
    )
    yield* slots.register("app.palette", {
      id: "nav-chats",
      label: "Go to Chats",
      hint: "The list of conversations",
      search: "go to chats conversations agents list",
      href: "/chats",
    })
    // THE CHATS, FIRST AMONG THE SECTIONS: every chat holding a seat, and the
    // rest folded under them (`./browser/agents/Agents.tsx`). Above the pins
    // and the files, because it is where a person running several
    // conversations goes between them; its count is the column's alarm for an
    // agent waiting on an answer.
    yield* slots.register("sidebar.section", { said: SECTION, place: "top", body: () => <AgentsProvider value={state.agents}><Chats /></AgentsProvider> })
    // ...and whether its **Asleep** line is folded, followed for as long as this
    // activation stands (`./browser/agents/asleep-fold.ts`).
    yield* Effect.acquireRelease(Effect.sync(followAsleepFold), stop => Effect.sync(stop))
    // THE SAME CHATS ON THE FOLDED STRIP, one mark each with its dot, for as
    // long as this activation stands (`./browser/agents/ChatsRail.tsx`).
    yield* (yield* rendererSlots).contribute(railEntries, () => <AgentsProvider value={state.agents}><ChatsRail /></AgentsProvider>)
    // `Cmd`/`Ctrl` + `J`, AND ITS PALETTE ROW: the next chat that needs you,
    // after the one in front, in the list's order. A command rather than a
    // face, so it works with the sidebar off and goes with chat.
    yield* slots.register("app.command", {
      id: "chat-next-needing",
      label: "Go to the next chat that needs you",
      hint: "A chat waiting on your answer",
      search: "next chat needs you waiting question answer agent",
      chord: { key: "j", whileEditing: true },
      run: () => {
        const nav = heldNavigation()
        if (nav !== undefined) goToNextNeeding(nav, state.agents, state.isCurrent)
      },
    })
    // `Cmd`/`Ctrl` + `U`: SAY TO A CHAT, the palette's quick send, opened at
    // its choosing step with nothing chosen (`./browser/agents/say.tsx`).
    // Works while typing, and goes with chat; the shortcuts sheet lists it
    // under what plugins add.
    yield* slots.register("app.keys", { key: "u", whileEditing: true, said: "Say to a chat", press: () => openSay() })
    // The palette is handed the roster it reads. A provider around it would
    // not do: Solid 2 reads a provider's children only where they are drawn,
    // and these are drawn nowhere.
    const palette = yield* Effect.acquireRelease(Effect.sync(() => runWithOwner(null, () => createRoot(dispose => ({
      value: createAgentPalette(state.agents), dispose,
    })))), owner => Effect.sync(owner.dispose))
    yield* (yield* rendererSlots).contribute(linkPreviews, {
      priority: 100,
      matches: route => {
        // THE KEY IS THE ITEM'S, a node's id or a note's path, because a chat
        // page is addressed by either (`./browser/LinkPreview.tsx`).
        const key = previewNode(route)
        const agent = key === undefined ? undefined : state.agents.chatOf(itemOf(key))
        return agent?.session != null
      },
      Preview: props => <ChatLinkPreview route={props.route} roster={state.agents} />,
    })
    yield* (yield* rendererSlots).contribute(paletteAdapters, palette.value)
    // THE LINE AT THE TOP OF A NOTE, filled for this activation's life: how
    // the note's chat stands and the way into it beside the page, or the box
    // that starts one. Chat off, and the line is gone and the page whole
    // (`olai-plugin-markdown/contract`'s `noteLine`, which markdown's own
    // document page places).
    yield* (yield* rendererSlots).contribute(noteLine,
      props => <AgentsProvider value={state.agents}><NoteLine path={props.path} /></AgentsProvider>)
    // THIS PLUGIN'S WRITTEN KEY IS NOT DRAWN AS A PROPERTY. The tie is what a
    // chat IS, and it is already on screen as itself — the row's own face.
    // Drawn as a chip as well it is the same fact twice, spelled as machinery
    // (`chat-agent-session claude:sess-…`). The aside reads the activation
    // roster once per row; only opening a fold acquires a conversation.
    // Unbound rows offer a start gesture.
    yield* slots.register("outline.row.placement", SESSION_KIND, { inRows: false })
    yield* slots.register("outline.row.aside", props => <AgentsProvider value={state.agents}><Standing {...props} /></AgentsProvider>)
    // THE MARK A BOUND ANCESTOR'S CRUMB WEARS — outlines draws this per crumb
    // in every trail it owns, and search's place line draws it too, so the
    // pill's door is also the one that starts a journey. It goes when chat
    // goes: no face, no mark, crumbs exactly as they were.
    yield* slots.register("outline.crumb.aside", props => <AgentsProvider value={state.agents}><CrumbMark {...props} /></AgentsProvider>)
    // THE VERBS ON A ROW'S `•••`, as a READING rather than a list — the count
    // is one per installed engine plus the ask, and the roster that decides it
    // arrives after this fiber does (`./browser/verbs.tsx` argues both).
    yield* slots.register("outline.row.action", node => rowVerbs(node, state.agents, id => agentAboveOf(id, state.agents), (row) => {
      const nav = heldNavigation()
      if (nav === undefined) return "Can't open this right now"
      focusAgent(nav, row)
    }))
    // THE STANDING TABLE, AS A DECLARED BROWSER SERVICE — one row per mounted
    // engine, live, keyed to this activation's own roster cell
    // (`./browser/engines.tsx` argues the shape). Published the way
    // `alerts.channel` is: an `own` service under this plugin's namespace, so
    // an engine plugin that draws its row in the plugins panel holds it for
    // exactly as long as chat's fiber is up — chat off means nothing is
    // probing, and the row component pends rather than guessing.
    yield* (yield* Offers).own("engines", () => state.engines)
  }),
})

/** The speaker waits for identity without taking the conversation away. */
import { speaker } from "./browser/viewer.ts"
import { alertsChannel } from "olai-plugin-alerts/contract"
import { configurationPanel } from "olai-plugin-plugin-inspector/contract"
import { holdPluginsDoor } from "./browser/plugins-door.ts"
import { createAttention } from "./browser/chat/attention/attention.ts"
import { createRoot, runWithOwner, Show } from "solid-js"
import { shell as appShell, thumbs as thumbSeats } from "olai-plugin-layout/contract"
import { ChatsThumb } from "./browser/agents/ChatsThumb.tsx"
import { isCurrentHere } from "./browser/agents/here.ts"
import { holdShell } from "./browser/shell.ts"
function ChatsGlyph() {
  return <svg viewBox="0 0 16 16" class="size-5" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round">
    <path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" />
  </svg>
}

export const components = {
  /** THE CHATS ROOM: its order, its address, its glyph and its waiting count. */
  room: definePlugin({ name: "room", needs: [rendererSlots], apply: Effect.gen(function*() {
    const renderer = yield* rendererSlots
    const roster = () => agentReadings()?.agents
    const waiting = () => {
      const agents = roster()
      return agents === undefined ? 0 : needingYou(chatsOf(agents).seated).length
    }
    yield* renderer.contribute(rooms, {
      id: "chats",
      order: 30,
      label: "Chats",
      home: "/chats",
      holds: (href) => href === "/chats" || href.startsWith("/chat/"),
      Glyph: ChatsGlyph,
      count: waiting,
      said: () => {
        const count = waiting()
        return count === 0 ? undefined : count === 1 ? "Chats, 1 needs you" : `Chats, ${count} need you`
      },
      data: () => ({ "data-waiting": String(waiting()) }),
    })
  }) }),
  /** THE PHONE'S THUMB, DECLARED — a component of its own because it needs
   *  the shell (to open the drawer) and nothing else of this row's does. */
  thumb: definePlugin({ name: "thumb", needs: [appShell, rendererSlots], apply: Effect.gen(function*() {
    const geometry = yield* appShell
    const renderer = yield* rendererSlots
    const roster = () => agentReadings()?.agents
    yield* renderer.contribute(thumbSeats, {
      order: 30,
      // KEYED, because the roster is a CONTEXT VALUE: a provider reads its
      // value once, in its own body, so handing it the `<Show>`'s narrowed
      // accessor is a read that never updates. Keyed, the callback is given
      // the roster itself and the subtree is rebuilt when a replacement
      // activation installs one — which is what a new context value is.
      body: () => <Show when={roster()} keyed>{agents => <AgentsProvider value={agents}><ChatsThumb reveal={geometry.revealSidebar} /></AgentsProvider>}</Show>,
    })
  }) }),
  /** THIS ROW'S PART OF THE NOW PAGE'S LINE, DECLARED — both halves of it:
   *  which agent updates that page, how its chat stands and its model, and the
   *  way into that chat, whose address is this plugin's own
   *  (`./browser/agents/NowSeat.tsx`).
   *
   *  A component of its own, on the service Now stands behind for as long as
   *  it runs (`olai-plugin-now/contract`'s `nowRunning`), because the
   *  seat is that page's: with the Now row off there is no page and no
   *  `agentLine` to sit in, and a contribution made anyway waits in the
   *  renderer for a location nobody declares — which the tab reads as a part
   *  of chat that never started. Chat off instead, and the page says no agent
   *  is set up. The roster is read the way the thumb's is, and keyed for the
   *  same reason. */
  now: definePlugin({ name: "now", needs: [nowRunning, rendererSlots], apply: Effect.gen(function*() {
    yield* nowRunning
    const renderer = yield* rendererSlots
    const roster = () => agentReadings()?.agents
    yield* renderer.contribute(agentLine, props =>
      <Show when={roster()} keyed>{agents =>
        <AgentsProvider value={agents}><NowSeat item={props.item} draws={props.draws} /></AgentsProvider>}</Show>)
    // ...AND THE CONVERSATION ITSELF, in the seat the page keeps for it: the
    // card that draws and talks to the agent which updates the page. The same
    // roster gate and the same provider, because it is the same conversation
    // drawn a second way.
    yield* renderer.contribute(nowChat, props =>
      <Show when={roster()} keyed>{agents =>
        <AgentsProvider value={agents}><NowChat item={props.item} /></AgentsProvider>}</Show>)
  }) }),
  /** THE SHELL'S BREAKPOINT, DECLARED — a component of its own, so the chat
   *  page keeps drawing under another layout (`./browser/shell.ts`). Below
   *  `md` the panes are a strip of tabs, which is what the page's own door
   *  reads it for. */
  shell: definePlugin({ name: "shell", needs: [appShell], apply: Effect.gen(function*() {
    const geometry = yield* appShell
    yield* Effect.acquireRelease(Effect.sync(() => holdShell(geometry)), stop => Effect.sync(stop))
  }) }),
  /** What this deployment is called, DECLARED — a component of its own so a
   *  notification is raised with the bare word rather than not at all when the
   *  shell is absent (`./browser/deployment.ts`). */
  deployment: definePlugin({ name: "deployment", needs: [appDeployment], apply: Effect.gen(function*() {
    const named = yield* appDeployment
    yield* Effect.acquireRelease(Effect.sync(() => holdDeployment(named)), stop => Effect.sync(stop))
  }) }),
  /** THE ROUTER'S DOORS INTO THIS ROW, and the one this row offers back over
   *  it: `chat.beside` (`./beside.ts`), which puts a conversation in the pane
   *  beside the page a press came from. Offered HERE because it is a router
   *  call, so a consumer that declares it waits for exactly what the gesture
   *  waits for. */
  navigation: definePlugin({ name: "navigation", needs: [navigationService, paletteControl, Offers], apply: Effect.gen(function*() {
    const control = yield* paletteControl
    yield* Effect.acquireRelease(Effect.sync(() => holdPalette(control)), stop => Effect.sync(stop))
    const router = yield* navigationService
    yield* Effect.acquireRelease(Effect.sync(() => holdNavigation(router)), stop => Effect.sync(stop))
    // WHICH PANE DRAWS EACH CHAT, kept once for the page and told to a row
    // only when its own key's pane moves (`./browser/agents/drawn.ts`). Its
    // root is this component's, let go with it.
    const drawn = yield* Effect.acquireRelease(Effect.sync(() => drawnChats(router)), made => Effect.sync(made.dispose))
    yield* Effect.acquireRelease(Effect.sync(() => holdDrawnChats(drawn)), stop => Effect.sync(stop))
    yield* (yield* Offers).own(BESIDE, () => ({
      open: ({ item, from }) => {
        // THE PANES ARE READ WHERE THE GESTURE IS. This door is a VERB, called
        // from a press (`vault-plugins`' *Ask for a change…*) and from a page's
        // own setup (its `Beside` line, `onSettled`): both are events, and a
        // read at an event is a read of the panes as they are at that event.
        // Nothing here is kept, so there is nothing here to go stale.
        //
        // THE DRAWN-ONCE RULE, as every face in this row reads it
        // (`./browser/agents/focus.ts`'s `besideItem`): a pane that already
        // has this conversation is focused rather than a second one opened —
        // including the pane the press came from, which is already there.
        besideItem(router, item, from)
      },
    } satisfies BesideDoor))
  }) }),
  /** The matcher, DECLARED — a component of its own so the panel, the
   *  transcript and the roster keep working with no matcher mounted
   *  (`./browser/search.ts`). */
  matcher: definePlugin({ name: "matcher", needs: [readings], apply: Effect.gen(function*() {
    const reading = yield* readings
    yield* Effect.acquireRelease(Effect.sync(() => holdReading(reading)), stop => Effect.sync(stop))
  }) }),
  /** The outline's naming of a node, DECLARED — a component of its own so the
   *  transcript keeps its chips (as ids) when the outline row leaves
   *  (`./browser/references.ts`). */
  references: definePlugin({ name: "references", needs: [outlineReferences], apply: Effect.gen(function*() {
    const value = yield* outlineReferences
    yield* Effect.acquireRelease(Effect.sync(() => holdReferences(value)), stop => Effect.sync(stop))
  }) }),
  pages: definePlugin({ name: "pages", needs: [outlineBrowser], apply: Effect.gen(function*() {
    const value = yield* outlineBrowser
    yield* Effect.acquireRelease(Effect.sync(() => holdPages(value.readings)), stop => Effect.sync(stop))
  }) }),
  /** WHETHER THIS TAB IS FOLLOWING A PLUGIN CHANGE, DECLARED — a component of
   *  its own so every other face of this row keeps drawing on a serve with no
   *  management door, and so a level that has to know asks through a service
   *  rather than reaching into `@olai/web` (`./browser/plugin-roster.ts`). */
  recomposing: definePlugin({ name: "recomposing", needs: [browserManagement], apply: Effect.gen(function*() {
    const management = yield* browserManagement
    yield* Effect.acquireRelease(Effect.sync(() => holdPluginRoster(management)), stop => Effect.sync(stop))
  }) }),
  /** WHAT A PRESS ON A "NEEDS YOU" NOTIFICATION DOES, and the chime and the
   *  count before it (`./browser/chat/attention/attention.ts`). The press is
   *  `Cmd`/`Ctrl` + `J`'s door, so it reads which chat the page in front is
   *  about from the row's own state, declared as `chat.state`. That makes the
   *  whole of attention wait on it: without `chat.state`, the chime and the
   *  badge are down too, not only the press. */
  attention: definePlugin({ name: "attention", needs: [alertsChannel, navigationService, chatState], apply: Effect.gen(function*() {
    const router = yield* navigationService
    const channel = yield* alertsChannel
    const chats = yield* chatState
    yield* Effect.acquireRelease(Effect.sync(() => runWithOwner(null, () => createRoot(dispose => {
      createAttention(router, channel, chats.isCurrent)
      return dispose
    }))), dispose => Effect.sync(dispose))
  }) }),
  /** The plugins panel's opener, DECLARED — a component of its own so the
   *  engine pickers keep working with no inspector mounted; they then offer no
   *  door (`./browser/plugins-door.ts`). */
  plugins: definePlugin({ name: "plugins", needs: [configurationPanel], apply: Effect.gen(function*() {
    const panel = yield* configurationPanel
    yield* Effect.acquireRelease(Effect.sync(() => holdPluginsDoor(panel)), stop => Effect.sync(stop))
  }) }),
  speaker,
}
