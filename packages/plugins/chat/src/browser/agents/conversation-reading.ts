import { createEffect, createMemo, untrack, type Accessor } from "solid-js"
import { useMaybeRouter } from "olai-plugin-navigation/routing"
import type { Conversing } from "../../sessions.ts"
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

/** One reading a view belongs to: the shared conversation, the node it is
 *  for, and how it was asked for — what a second lease on it asks by. */
type Belonging = {
  readonly shared: Chat
  readonly node: string
  /** The past session the node is being read at, as `agent/session`, or
   *  `null` while it is read at its current chat. */
  readonly visit: string | null
  /** The roster's binding for the node, as `engine/session`, or `null`. */
  readonly bound: string | null
  /** The readings it was asked of: a replaced activation's are disposed. */
  readonly held: AgentReadings
  readonly at: PanelAddress
  /** The bound pair asked for, or `null` where the node itself is. */
  readonly to: Conversing | null
}
/** The same conversation drawn for the same node: what the drawing, and the
 *  lease on what is drawn, are about. */
const sameBelonging = (a: Belonging | null, b: Belonging | null): boolean =>
  a === b || (a !== null && b !== null && a.shared === b.shared && a.node === b.node)
/** ...and under the same binding: what {@link oneChat} compares, so a
 *  binding that moves is seen even where the conversation asked for does not. */
const sameReading = (a: Belonging | null, b: Belonging | null): boolean =>
  sameBelonging(a, b) && (a === b || a?.bound === b?.bound)
/** Whether two readings are one chat asked for two ways: the same node, at the
 *  same visit, bound by the roster to the same session, of the same readings,
 *  once by its bound session and once by the node itself. */
const oneChat = (a: Belonging, b: Belonging): boolean =>
  a.node === b.node && a.visit === b.visit && a.bound === b.bound && a.held === b.held &&
  (a.to === null) !== (b.to === null)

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
  const belonging = createMemo<Belonging | null>(() => {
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
    const visited = held.visiting(node())
    const visit = visited === undefined ? null : `${visited.agent}/${visited.session}`
    const row = held.agents.at(node())
    const bound = row?.session == null ? null : `${row.engine}/${row.session}`
    return untrack(() => ({ shared: held.conversation(at, to), node: node(), visit, bound, held, at, to }))
  }, { equals: sameReading })
  /**
   * THE READING THE VIEW DRAWS, which is the one it asks for ({@link
   * belonging}) once that one has answered — and until then, the one it was
   * drawing. The rule the outline reader keeps (`olai-plugin-outlines`'
   * `browser/reading.tsx`): the last answer STANDS while the next one is in
   * flight. A reading with no frame yet is `CHAT_OFF`, which the panel draws
   * as a chat that is not set up; moving to it at once drew that over a chat
   * whose bound session had just been refused, the moment the roster said so
   * and the view moved to the node's own reading, for as long as that reading
   * took to answer.
   *
   * ONLY FOR ONE CHAT ASKED FOR TWO WAYS: the node's current chat, read once
   * by its bound session and once by the node itself, while the roster binds
   * the node to that same session — which is the move the roster makes when
   * it learns the session was refused, and back when the refusal is lifted.
   * Another node's chat is never drawn under this one; neither is another
   * CONVERSATION — a past session the person opened, or a session the node
   * was bound to since, refused or not — whose composer would take what is
   * typed into the wrong chat; nor a reading of a replaced activation. A view with nothing drawn yet starts on what it asks for. Whatever
   * the new reading answers with — opened, another refusal, a wait for a seat
   * — is drawn the moment it arrives.
   *
   * A derivation over its own last value, not a copy: nothing is written.
   */
  const drawn = createMemo<Belonging | null>((prev) => {
    const next = belonging()
    if (next === null || prev == null || prev.shared === next.shared || !oneChat(prev, next)) return next
    return next.shared.answered() ? next : prev
  }, { equals: sameReading })
  /** What {@link drawn} puts on screen, without the binding beside it: a
   *  binding that moves under the same conversation redraws nothing. */
  const onScreen = createMemo(drawn, { equals: sameBelonging })
  /**
   * THE DRAWN READING'S LEASE, so the reading still on screen stays alive and
   * usable — its Try again included — after {@link belonging} has let it go.
   * Taken when the view starts drawing a reading (while `belonging` still
   * holds it, so the same reading is leased rather than a new one made), and
   * given back when the view draws another or goes: this computation's
   * owner is the view's.
   */
  const drawnLease = createMemo(() => {
    const current = onScreen()
    if (current !== null) untrack(() => current.held.conversation(current.at, current.to))
  })
  createEffect(drawnLease, () => {}, { name: "chat.drawnLease" })
  const chat = createMemo<Chat | null>(() => {
    const current = onScreen()
    if (current === null) return null
    const held = reading()
    if (held === undefined) return null
    const view: Chat = { ...current.shared, loadSession: (agent, session) => held.visit(current.node, { agent, session }) }
    return view
  })
  /**
   * THE PAGE SAYS IT IS READING — WHILE IT IS DRAWN, IN THE FRONT LANE. The
   * rows above are the followed pair's kept reading (what that asks of the
   * server is `../../wire/session.ts`'s `PanelAddress`); this is the same
   * pair asked for as the node's current chat, which opens or wakes it and
   * holds its seat. A seat is held by a chat on screen,
   * and a view that is not on screen gives the claim up and keeps the rows:
   * a fold folded shut, and a view behind another pane. A Chats press opens a
   * page for every chat it goes to, and a seat held by each of them would keep
   * every chat a person has visited awake and fill the eight; so would every
   * conversation folded under its row on the page in front. Opening the fold
   * or coming back to the page takes the claim again, which wakes a chat that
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
  // The view names the reading it is moving to beside the one it draws, so
  // what is said about this node's chat reaches both (`./reading.ts`).
  joinConversation(reading, node, chat, shown, () => belonging()?.shared ?? null)
  return { pair, chat }
}
