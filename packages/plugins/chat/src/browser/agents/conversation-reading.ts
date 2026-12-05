import { createMemo, untrack, type Accessor } from "solid-js"
import { useMaybeRouter } from "olai-plugin-navigation/routing"
import type { PanelAddress } from "../../wire/session.ts"
import type { Chat } from "../chat/state.ts"
import { isPast } from "./past.ts"
import { type AgentReadings, joinConversation, keptAddress } from "./reading.ts"
import { talking } from "./roster.ts"
import { chatWire } from "../wire.ts"

/** WHETHER THIS VIEW'S TAB IS IN FRONT, the half of the seat rule a view
 *  reads from around it: the router's own reading where there is one, and
 *  where there is none (a drawing no router stands over) whether the view
 *  itself is drawn. Called in the drawing, handed to
 *  {@link createConversation} as its `front`. */
export const useFront = (shown: Accessor<boolean>): Accessor<boolean> => useMaybeRouter()?.shown ?? shown

/** A page's lease follows its live binding or its explicit history visit, and
 *  its address says which: a pair the node is bound to is asked for as the
 *  node's CURRENT chat, which the server serves only while it still is — so a
 *  page whose roster is a frame behind starts nothing for the chat just
 *  replaced — and an earlier chat is asked for as a visit.
 *
 *  `shown` is whether this view is drawn (a folded fold is not); `front` is
 *  whether the tab it stands in is the one in front. The two together decide
 *  the seat ({@link claim}). */
export const createConversation = (
  reading: Accessor<AgentReadings | undefined>,
  node: Accessor<string>,
  shown: Accessor<boolean>,
  front: Accessor<boolean>,
) => {
  const pair = createMemo(() => {
    const held = reading()
    const agent = held?.agents.at(node())
    const visited = held?.visiting(node())
    if (visited !== undefined) return { agent: visited.agent, session: visited.session }
    // A refused fresh start still has the previous binding on disk. Its
    // sign-in/retry belongs to the unbound node, not that previous session.
    const resumed = held?.resuming(node())
    if (agent?.session == null || (agent.unopened === true
      && (resumed?.agent !== agent.engine || resumed.session !== agent.session))) return null
    return { agent: agent.engine, session: agent.session }
  }, { equals: (a, b) => a?.agent === b?.agent && a?.session === b?.session })
  const hasPanel = createMemo(() => talking(reading()?.agents.at(node())))
  /** Whether the pair in hand is the node's chat rather than an earlier one —
   *  the one question {@link isPast} answers, asked of the visit if there is
   *  one; with none, the pair is the roster's own and so the node's. */
  const following = createMemo(() => {
    const held = reading()
    return !isPast(held?.visiting(node()), held?.agents.at(node()))
  })
  const address = createMemo<PanelAddress>(() => {
    const visited = reading()?.visiting(node())
    return visited === undefined ? { node: node() } : { agent: visited.agent, session: visited.session }
  }, { equals: (a, b) => "node" in a ? "node" in b && a.node === b.node : "session" in b && a.agent === b.agent && a.session === b.session })
  /**
   * THE CONVERSATION A VIEW BELONGS TO, which is not the view's own value.
   *
   * `reading.conversation` answers the shared `Chat` for one engine/session
   * (or one node while unbound), and that object is stable while a reader
   * holds it. The view below is a thin wrapper — it adds `loadSession` bound
   * to this node — and used to be recreated on every recompute, so a tick of
   * `pair`/`hasPanel` that left the conversation alone still changed the
   * value the fold's keyed `<Show>` watches: the panel (and its history
   * picker) remounted under an open list. The pair below is what those
   * observers are actually about, so it is what the memo compares.
   */
  const belonging = createMemo(() => {
    const held = reading()
    if (!held || !hasPanel()) return null
    const to = pair()
    // Once bound, the session pair is the subscription identity. Switching
    // from a node address to the same history entry keeps the same reading.
    // Whether that pair is followed or visited is part of it: the server
    // answers the two differently, so a page whose answer flips takes a new
    // subscription. A FOLLOWED pair's rows are the KEPT reading, the one the
    // activation already holds for an awake chat (`./reading.ts`), so the page
    // is handed rows it has; the page's own claim to be reading is {@link claim}.
    const at = to === null ? address() : following() ? keptAddress(to) : to
    return untrack(() => ({ shared: held.conversation(at, to), node: node() }))
  }, {
    equals: (a, b) => a === b || (a !== null && b !== null && a.shared === b.shared && a.node === b.node),
  })
  const chat = createMemo<Chat | null>(() => {
    const current = belonging()
    if (current === null) return null
    const held = reading()
    if (held === undefined) return null
    const view: Chat = { ...current.shared, loadSession: (agent, session) => held.visit(current.node, { agent, session }) }
    return view
  })
  /**
   * THE PAGE SAYS IT IS READING — WHILE IT IS DRAWN, IN THE TAB IN FRONT. The
   * rows above are the followed pair's kept reading (what that asks of the
   * server is `../../wire/session.ts`'s `PanelAddress`); this is the same
   * pair asked for as the node's current chat, which opens or wakes it and
   * holds its seat. A seat is held by a chat on screen,
   * and a view that is not on screen gives the claim up and keeps the rows:
   * a fold folded shut, and a view in a tab behind. A Chats press makes a tab
   * for every chat it goes to, and a seat held by each of them would keep
   * every chat a person has visited awake and fill the eight; so would every
   * conversation folded under its row on the page in front. Opening the fold
   * or coming back to the tab takes the claim again, which wakes a chat that
   * slept meanwhile, as opening its page does. Only its state is subscribed,
   * and nothing reads it: its subscription is the claim.
   */
  const claim = createMemo<PanelAddress | null>(() => {
    const to = pair()
    return to !== null && shown() && front() && reading() !== undefined && hasPanel() && following() ? { ...to, current: true } : null
  }, {
    name: "chat.claim",
    equals: (a, b) => a === b || (a !== null && b !== null && "session" in a && "session" in b && a.agent === b.agent && a.session === b.session),
  })
  chatWire().streams.state.use(claim)
  joinConversation(reading, node, chat, shown)
  return { pair, chat }
}
