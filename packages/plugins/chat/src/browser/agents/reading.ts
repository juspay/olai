import { type Accessor, createEffect, createMemo, createRoot, createSignal, createStore, getOwner, mapArray, onCleanup, runWithOwner } from "solid-js"
import { createNewChat } from "./new-chat.ts"
import { createPreviews } from "../chat/previews.ts"
import { heldService } from "@olai/ui-primitives/held.ts"
import type { PanelAddress } from "../../wire/session.ts"
import type { Conversing } from "../../sessions.ts"
import { createConversationUI } from "../chat/ui.tsx"
import { createChat, type Chat } from "../chat/state.ts"
import { createAsked } from "../chat/attention/asked.ts"
import type { Roster } from "./answered.tsx"
import { createPageOwners } from "./page-owners.ts"
import type { PageSession } from "./Page.tsx"
import { sendable } from "./roster.ts"
import { createFreshStarts } from "./fresh-starts.ts"
import type { UnsentWords } from "../chat/unsent.ts"

/** The address every awake chat is held by: one spelling, since the lease,
 *  a page following the chat and the quick send share a reading only by it. */
export const keptAddress = (to: Conversing): PanelAddress => ({ ...to, current: true, kept: true })

/** `unsent` is the same activation's unsent words, which a fresh start that
 *  stops at a sign-in hands its held words to. */
export const createAgentReadings = (agents: Roster, unsent: UnsentWords) => {
  const newChat = createNewChat()
  const page = createPageOwners<PageSession>()
  const previews = createPreviews()
  /** One view of a node: the reading it draws, and the one it is moving to —
   *  the same reading, except while the one it moves to has not answered yet
   *  (`./conversation-reading.ts`). */
  type View = { node: () => string; chat: () => Chat | null; asked: () => Chat | null; shown: () => boolean }
  const [views, setViews] = createSignal<readonly View[]>([])
  const isShown = (chat: Chat) => views().some(view => view.chat() === chat && view.shown())
  /** THE CONVERSATION OF A NODE AGENT THAT THE PAGE IS SHOWING, if any: the
   *  node's bound session, and a reading of it that is on screen.
   *
   *  ONE QUESTION WITH ONE ANSWER. The attention circuit asks it to know whether
   *  a question is being watched, and the palette asks it to name the node a
   *  *Tidy memory* row would act on; both used to assemble it from the same four
   *  terms, in two files, which is the disagreement this exists to end. */
  const shownChat = (node: string): Chat | undefined => {
    const current = agents.at(node)
    if (current?.session == null) return undefined
    return [...(readings().get(node) ?? [])].find(chat =>
      isShown(chat) && chat.state().session?.id === current.session)
  }
  // TWO HOMES, MADE UP FRONT, for what this activation caches by key: the
  // conversation UIs (`ui`, and the wait that keeps a busy one) and the
  // conversations themselves. An entry is built when something first asks
  // for it — a page drawing, the awake-chat lease below, a conversation's own
  // build asking for its `ui` — and must outlive that asker, so it is not
  // built under the asker's owner. Nor under this activation's owner itself:
  // the asker is running BELOW that owner, and Solid does not let running
  // code create a node on its own ancestor (RUN_WITH_ANCESTOR_OWNER). So each
  // cache gets a child owner of its own here, before anything runs, and
  // builds under it — Solid's stated shape. Both are children of this
  // activation's owner, so every entry still ends when the activation ends,
  // and each entry's own `dispose` still ends it sooner. Two, not one,
  // because a conversation's build asks for its `ui`: with one home, that
  // build would be running below the home it creates the `ui` on.
  const uiHome = createRoot(() => getOwner())
  const conversationHome = createRoot(() => getOwner())
  const cache = new Map<string, { to: PanelAddress; value: ReturnType<typeof createConversationUI>; dispose: () => void }>()
  const conversations = new Map<string, { value: Chat; dispose: () => void; leases: number }>()
  const awaitingEmpty = new Map<ReturnType<typeof createConversationUI>, () => void>()
  const joined = new Map<ReturnType<typeof createConversationUI>, number>()
  /** A visit as the store keeps it: the same two fields {@link Conversing}
   *  has, written leaf by leaf, so the pair is a container the store owns
   *  rather than one a caller hands in whole. */
  type Visited = { agent: string; session: string }
  /** WHICH CONVERSATION A NODE IS LOOKING AT, as leaves rather than a fresh
   *  pair: a visit moving to another session of the same agent changes one of
   *  the two, and dropping a new object in the slot would wake every reader of
   *  that node's visit for the one field that moved. */
  const said = (all: Record<string, Visited | undefined>, node: string, to: Conversing): void => {
    const held = all[node]
    if (held === undefined) { all[node] = { agent: to.agent, session: to.session }; return }
    held.agent = to.agent
    held.session = to.session
  }
  const [visits, setVisits] = createStore<Record<string, Visited | undefined>>({})
  const [resumed, setResumed] = createStore<Record<string, Visited | undefined>>({})
  let alive = true
  onCleanup(() => { alive = false; for (const entry of conversations.values()) entry.dispose(); conversations.clear(); for (const stop of [...awaitingEmpty.values()]) stop(); for (const entry of cache.values()) entry.dispose(); cache.clear() })
  const ui = (to: PanelAddress) => {
    const key = JSON.stringify("session" in to ? [to.agent, to.session] : ["node", to.node])
    let entry = cache.get(key)
    if (entry === undefined) {
      const address: PanelAddress = "session" in to ? { agent: to.agent, session: to.session } : { node: to.node }
      entry = runWithOwner(uiHome, () => createRoot(dispose => ({ to: address, value: createConversationUI(previews), dispose })))
      cache.set(key, entry)
    }
    return entry.value
  }
  const emptyUI = (value: ReturnType<typeof createConversationUI>) =>
    ![...value.messages.values()].some(([read]) => read().text !== "") &&
    ![...value.holding.values()].some(bin => bin.pending().length > 0 || bin.sending() > 0) &&
    value.drafts.empty() && value.pendingSends[0]() === 0 && value.starting[0]() === 0 &&
    value.folds.empty() && value.armed.armedNodes().length === 0 &&
    value.previewing.previewing() === null && value.refused[0]() === null
  const evictUI = (value: ReturnType<typeof createConversationUI>) => {
    for (const [key, entry] of cache) if (entry.value === value) {
      cache.delete(key)
      entry.dispose()
    }
  }
  const belongs = (value: ReturnType<typeof createConversationUI>) => {
    const entry = [...cache.values()].find(entry => entry.value === value)
    if (!entry) return false
    const to = entry.to
    if ("node" in to) return agents.at(to.node) !== undefined
    if (agents.rows().some(row => row.engine === to.agent && row.session === to.session)) return true
    const listed = agents.chats()
    // A missing or refused listing is not evidence that the session is gone.
    return listed === null || listed.unreachable.some(row => row.agent === to.agent)
      || listed.sessions.some(row => row.agent === to.agent && row.id === to.session)
  }
  const releaseUI = (value: ReturnType<typeof createConversationUI>) => {
    if (!alive) { evictUI(value); return }
    const count = (joined.get(value) ?? 1) - 1
    if (count > 0) { joined.set(value, count); return }
    joined.delete(value)
    // An address handover acquires its replacement within the same update.
    // Give that owner a chance to lease the same UI before considering eviction.
    queueMicrotask(() => {
    if (!alive || joined.has(value) || awaitingEmpty.has(value)) return
    if (emptyUI(value) || !belongs(value)) { evictUI(value); return }
    // A dispatched upload/send can finish after its last page leaves. Its UI
    // stays until that work clears, then releases without needing another visit.
    runWithOwner(uiHome, () => createRoot(dispose => {
      awaitingEmpty.set(value, dispose)
      onCleanup(() => awaitingEmpty.delete(value))
      createEffect(() => emptyUI(value) || !belongs(value), gone => {
        if (!gone || joined.has(value)) return
        dispose()
        evictUI(value)
      })
    }))
    })
  }
  const retainUI = (value: ReturnType<typeof createConversationUI>) => {
    awaitingEmpty.get(value)?.()
    joined.set(value, (joined.get(value) ?? 0) + 1)
    let held = true
    return () => { if (held) { held = false; releaseUI(value) } }
  }
  /** A FRESH START IN FLIGHT, kept here so every door onto the chat it
   *  replaces obeys it ({@link ./fresh-starts.ts}). Made before the first
   *  conversation, which is handed it. */
  const fresh = createFreshStarts({
    at: agents.at, ui, retainUI, unsent,
    lease: (to) => conversation(keptAddress(to), to),
  })

  /** EVERY READING A VIEW OF A NODE DRAWS, OR IS MOVING TO: what is said
   *  about the node's chat as it stands after a gesture (a fresh start's
   *  refusal) must be on the reading drawn now and on the one about to be. */
  const readings = createMemo(() => {
    const result = new Map<string, Set<Chat>>()
    for (const view of views()) {
      const node = view.node()
      for (const chat of [view.chat(), view.asked()]) {
        if (!chat) continue
        const members = result.get(node) ?? new Set<Chat>()
        members.add(chat)
        result.set(node, members)
      }
    }
    return result
  }, { name: "agents.readings" })
  /** ONE LEASE ON ONE CONVERSATION, for as long as the caller's owner lives —
   *  the page that draws it ({@link ./conversation-reading.ts}), or the lease
   *  below that keeps an awake chat loaded. The last lease to go disposes it:
   *  its three subscriptions and every row it held. */
  const conversation = (to: PanelAddress, expected: Conversing | null): Chat => {
    // FOLLOWED AND VISITED ARE TWO READINGS of one pair, since the server
    // answers them differently; the `ui` below stays keyed by the pair, so
    // a draft stays with the conversation whichever way it is read.
    const key = JSON.stringify("session" in to ? [to.agent, to.session, to.current === true, to.kept === true] : ["node", to.node])
    let entry = conversations.get(key)
    if (entry === undefined) {
      entry = runWithOwner(conversationHome, () => createRoot(dispose => {
        const value = createChat(to, { expected, ui: ui(to), replacing: fresh.replacing })
        value.ui.question.bind(createAsked(value))
        return { value, dispose, leases: 0 }
      }))
      conversations.set(key, entry)
    }
    const held = entry
    held.leases++
    onCleanup(() => {
      if (--held.leases !== 0 || conversations.get(key) !== held) return
      conversations.delete(key)
      held.dispose()
    })
    return held.value
  }
  /**
   * EVERY AWAKE CHAT STAYS LOADED, whether or not anything draws it.
   *
   * A press on a chat used to wait for its conversation: the page it left
   * dropped the last lease, the conversation was disposed, and the page it
   * went to subscribed afresh and was sent its newest rows again. So this
   * activation holds one lease of its own per awake chat, asked for by the
   * same key a page following that chat asks for its rows by — the node's
   * CURRENT session, KEPT — so the page finds it held and is sent nothing.
   *
   * A KEEPER, NOT A READER. What the server does for a kept address, and what
   * it does not, is `../../wire/session.ts`'s `PanelAddress`: this lease asks
   * by one and so keeps the rows loaded and nothing more. What keeps an agent
   * awake is a page showing it (`./conversation-reading.ts`).
   *
   * TAKEN when the roster says the agent is awake and has a session, and
   * RELEASED when it is not any more: it went to sleep, it was closed, or its
   * row went. A fresh start is a new session and so a new key: the old lease
   * goes as the new one is taken. Withdrawing chat disposes this activation's
   * root, which ends every lease with it. At most eight agents are awake at
   * once, so this is bounded by the scheduler and not by the list.
   *
   * A pair as a string key, so the list compares by value and a roster frame
   * that moved no awake chat's session takes and releases nothing.
   */
  const awakePairs = createMemo(() => agents.rows()
    .filter(sendable)
    .map((row) => JSON.stringify([row.engine, row.session])),
  { name: "agents.awakePairs", equals: (a, b) => a.length === b.length && a.every((one, at) => one === b[at]) })
  const awakeLeases = mapArray(awakePairs, (pair) => {
    const [agent, session] = JSON.parse(pair) as [string, string]
    conversation(keptAddress({ agent, session }), { agent, session })
  })
  createEffect(awakeLeases, () => {}, { name: "agents.awakeLeases" })
  return {
    agents, ui, page, newChat, retainUI, conversation, fresh,
    visiting: (node: string) => visits[node],
    visit: (node: string, to?: Conversing) => {
      setVisits((all) => { if (to === undefined) delete all[node]; else said(all, node, to) })
      setResumed((all) => { delete all[node] })
    },
    resume: (node: string, to: Conversing) => {
      setVisits((all) => { delete all[node] })
      setResumed((all) => { said(all, node, to) })
    },
    resuming: (node: string) => resumed[node],
    at: (node: string) => readings().get(node),
    shownChat,
    /** One view of a node's conversation, for as long as it is drawn — and the
     *  answer takes it out again ({@link joinConversation}, which owns the
     *  lifetime so that the readings this view belongs to is a tracked read). */
    addView: (view: View) => {
      setViews(all => [...all, view])
      return () => setViews(all => all.filter(one => one !== view))
    },
  }
}
/** The whole of what this activation reads and keeps for the conversations it
 *  can see — named here, where it is made, so a consumer imports the name. */
export type AgentReadings = ReturnType<typeof createAgentReadings>
const held = heldService<AgentReadings>()
export const holdAgentReadings = held.hold
export const agentReadings = held.read

/**
 * A VIEW OF ONE NODE'S CONVERSATION, joined to whichever readings are held.
 *
 * Two registrations, each an effect whose compute does every reactive read —
 * the readings themselves included — and whose apply hands back the
 * withdrawal: the view the panel is, and the lease on its conversation's UI.
 * A banner's press is NOT one of them: the request is the node's and the
 * transcript reads it where it is kept (`./reveals.ts`), rather than a panel
 * being handed it by an effect.
 */
export const joinConversation = (
  readings: Accessor<AgentReadings | undefined>,
  node: () => string,
  chat: () => Chat | null,
  visible: () => boolean,
  asked: () => Chat | null = chat,
): void => {
  const view = { node, chat, asked, shown: visible }
  createEffect(() => readings(), held => {
    if (held === undefined) return
    const withdraw = held.addView(view)
    return withdraw
  })
  createEffect(() => ({ held: readings(), current: chat() }), seen => {
    if (seen.held === undefined || seen.current === null) return
    const release = seen.held.retainUI(seen.current.ui)
    return release
  })
}
