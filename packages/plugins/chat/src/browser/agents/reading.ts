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

/** WHO UNSENT WORDS ARE FOR: a chat (its page's plain composer, and the chat
 *  a door's start left waiting at sign-in), or one door's box on an item —
 *  the line at the top of a note and a chat page's are two boxes
 *  (`./Door.tsx`), each keyed by the item it is about. */
export type Unsent =
  | { readonly kind: "row"; readonly node: string }
  | { readonly kind: "door"; readonly where: "line" | "page"; readonly item: string }

/** ...the first of them, by the chat's node. */
export const rowUnsent = (node: string): Unsent => ({ kind: "row", node })

/** The address every awake chat is held by: one spelling, since the lease,
 *  a page following the chat and the quick send share a reading only by it. */
export const keptAddress = (to: Conversing): PanelAddress => ({ ...to, current: true, kept: true })

/** How long a chat's row says **Sent** after a quick send, before it goes back
 *  to saying how the chat stands. */
export const SENT_MS = 2500

export const createAgentReadings = (agents: Roster) => {
  const newChat = createNewChat()
  const page = createPageOwners<PageSession>()
  const previews = createPreviews()
  /** THE REVEAL REQUESTS THIS ACTIVATION HAS HEARD, one ticket number per
   *  node, written where the press is ({@link createAgentReadings.reveal}).
   *
   *  A PRESS IS NOT ADDRESSED TO A PANEL. The banner names a node, and whether
   *  anything is drawing that node's conversation yet is not a fact about the
   *  request: the panel is being opened by the same press, and its rows land
   *  later still. Kept here, the request outlives all of that and whichever
   *  transcript draws the node reads it ({@link ../chat/Transcript.tsx}) and
   *  marks the number it has answered beside it. It used to be parked in a
   *  plain set and handed on by an effect that wrote the panel's own signal,
   *  which ran that transcript twice for one frame of rows (Solid's
   *  EFFECT_RELAY_TEAR). */
  const [reveals, setReveals] = createStore<Record<string, number | undefined>>({})
  type View = { node: () => string; chat: () => Chat | null; shown: () => boolean }
  const [views, setViews] = createSignal<readonly View[]>([])
  /** UNSENT WORDS THAT HAVE NO CONVERSATION YET, owned by the activation and
   *  kept by who they are for ({@link Unsent}). A page or a line is drawn and
   *  taken down for reasons that have nothing to do with the person; the words
   *  outlive every one of them, and go into the conversation's own composer
   *  once it opens (`./Page.tsx`). */
  const [unsent, setUnsent] = createStore<Record<string, string | undefined>>({})
  /** ...AND THE SAME WORDS AS A PLAIN RECORD BESIDE THE STORE, written where
   *  they are written.
   *
   *  For the one reader that must not be woken by them: the hand-over
   *  (`./Page.tsx`) is woken by the CONVERSATION opening, and the words are
   *  what it moves. Reading the store there made an effect that wrote one of
   *  its own inputs — the clear woke it again, and the frame in between showed
   *  the words in two places at once (Solid's EFFECT_WRITES_OWN_SOURCE). */
  const kept = new Map<string, string>()
  const unsentKey = (owner: Unsent) => owner.kind === "row"
    ? JSON.stringify(["row", owner.node])
    : JSON.stringify(["door", owner.where, owner.item])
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
  const owner = getOwner()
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
  type Surface = { readonly element: () => HTMLElement | undefined; readonly shown: () => boolean }
  /** Where a door lands: the Chats list — where the phone's Chats thumb puts
   *  the caret. */
  const surfaces = new Set<Surface>()
  const drawnSurface = () =>
    [...surfaces].find(row => row.shown() && row.element()?.isConnected === true)
  let alive = true
  onCleanup(() => { alive = false; for (const entry of conversations.values()) entry.dispose(); conversations.clear(); for (const stop of [...awaitingEmpty.values()]) stop(); for (const entry of cache.values()) entry.dispose(); cache.clear() })
  const ui = (to: PanelAddress) => {
    const key = JSON.stringify("session" in to ? [to.agent, to.session] : ["node", to.node])
    let entry = cache.get(key)
    if (entry === undefined) {
      const address: PanelAddress = "session" in to ? { agent: to.agent, session: to.session } : { node: to.node }
      entry = runWithOwner(owner, () => createRoot(dispose => ({ to: address, value: createConversationUI(previews), dispose })))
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
    runWithOwner(owner, () => createRoot(dispose => {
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

  const readings = createMemo(() => {
    const result = new Map<string, Set<Chat>>()
    for (const view of views()) {
      const chat = view.chat()
      if (!chat) continue
      const node = view.node()
      const members = result.get(node) ?? new Set<Chat>()
      members.add(chat)
      result.set(node, members)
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
      entry = runWithOwner(owner, () => createRoot(dispose => {
        const value = createChat(to, { expected, ui: ui(to) })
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
   * A KEEPER, NOT A READER. The server hands a kept conversation over only if
   * a seat already holds it, and does not count it as somebody reading when it
   * decides who sleeps on idle or who gives a ninth agent a seat
   * (`../../wire/session.ts`'s `PanelAddress`). So holding it wakes nothing
   * and keeps nothing awake; what keeps an agent awake is a page showing it,
   * which reads the same pair without `kept` (`./conversation-reading.ts`).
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
  /**
   * SENT, FOR A MOMENT: a chat sent to from somewhere that does not show it —
   * the palette's quick send — says so on its row in **Chats** for
   * {@link SENT_MS}, then its row goes back to saying how it stands. The
   * timers are this activation's, and go with it.
   */
  const [sentMarks, setSentMarks] = createStore<Record<string, number | undefined>>({})
  const sentTimers = new Set<ReturnType<typeof setTimeout>>()
  onCleanup(() => { for (const timer of sentTimers) clearTimeout(timer); sentTimers.clear() })
  const markSent = (key: string) => {
    const mark = (sentMarks[key] ?? 0) + 1
    setSentMarks((all) => { all[key] = mark })
    const timer = setTimeout(() => {
      sentTimers.delete(timer)
      setSentMarks((all) => { if (all[key] === mark) delete all[key] })
    }, SENT_MS)
    sentTimers.add(timer)
  }
  return {
    agents, ui, page, newChat, retainUI, conversation,
    /** Whether this chat was just sent to from a place that does not show it. */
    sent: (key: string) => sentMarks[key] !== undefined,
    markSent,
    /** The unsent words for `owner`, and the setter that replaces them. */
    unsent: (owner: Unsent) => unsent[unsentKey(owner)] ?? "",
    /** ...and the same words read as a fact rather than as a subscription, for
     *  a reader whose own writing clears them ({@link kept}). */
    unsentNow: (owner: Unsent) => kept.get(unsentKey(owner)) ?? "",
    setUnsent: (owner: Unsent, text: string) => {
      const key = unsentKey(owner)
      if (text === "") kept.delete(key)
      else kept.set(key, text)
      setUnsent((all) => {
        if (text === "") delete all[key]
        else all[key] = text
      })
    },
    // THE ELEMENT COMES AS AN ACCESSOR, not as the element: a `ref` callback
    // runs with no owner in Solid 2, so the registration — which is cleaned up
    // with the component that made it — is done in the body and the ref only
    // keeps the element (`./Agents.tsx`).
    //
    // ...AND THE ANSWER IS THE WITHDRAWAL, not an `onCleanup` of this
    // activation's: the component reads WHICH readings are held in an effect's
    // compute ({@link surfaceOf}), so a withdrawn activation's registration
    // leaves with the effect's own cleanup and the replacement's is made
    // against the reading that replaced it.
    surface: (element: () => HTMLElement | undefined, shown: () => boolean) => {
      const row = { element, shown }
      surfaces.add(row)
      return () => { surfaces.delete(row) }
    },
    /** The Chats list, as a door lands on it — focused, so the column scrolls
     *  it into view wherever it stands. */
    focusConversations: () => { drawnSurface()?.element()?.focus() },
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
    /** Somebody pressed the banner for this node's conversation. */
    reveal: (node: string) => setReveals((all) => { all[node] = (all[node] ?? 0) + 1 }),
    /** ...and the number of presses a transcript of this node has to answer
     *  for — the ticket it marks against its own ({@link reveals}). */
    revealsAsked: (node: string) => reveals[node] ?? 0,
    at: (node: string) => readings().get(node),
    isShown,
    shownChat,
    /** One view of a node's conversation, for as long as it is drawn — and the
     *  answer takes it out again ({@link joinConversation}, which owns the
     *  lifetime so that the readings this view belongs to is a tracked read). */
    addView: (view: { node: () => string; chat: () => Chat | null; shown: () => boolean }) => {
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
 * THE CHATS LIST REGISTERED WITH WHICHEVER READINGS ARE HELD — the chat
 * column's landing place (`./Agents.tsx`), as a tracked read rather than a
 * value taken once in a component body.
 *
 * The compute is the whole of the reactive read, so an activation that leaves
 * takes its registration with it and one that arrives gets the surface the
 * component is still drawing.
 */
export const surfaceOf = (
  element: () => HTMLElement | undefined,
  shown: () => boolean,
): void => {
  createEffect(() => held.read(), readings => {
    if (readings === undefined) return
    const withdraw = readings.surface(element, shown)
    return withdraw
  }, { name: "chats.surface" })
}

/**
 * A VIEW OF ONE NODE'S CONVERSATION, joined to whichever readings are held.
 *
 * Two registrations, each an effect whose compute does every reactive read —
 * the readings themselves included — and whose apply hands back the
 * withdrawal: the view the panel is, and the lease on its conversation's UI.
 * A banner's press is NOT one of them: the request is the node's and the
 * transcript reads it where it is kept ({@link createAgentReadings}'s
 * reveals), rather than a panel being handed it by an effect.
 */
export const joinConversation = (
  readings: Accessor<AgentReadings | undefined>,
  node: () => string,
  chat: () => Chat | null,
  visible: () => boolean,
): void => {
  const view = { node, chat, shown: visible }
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
