/**
 * A FRESH START IN FLIGHT — the one fact every door onto a chat obeys from the
 * confirmation until the start ends. Kept by the chat activation
 * (`./reading.ts`), beside the conversations it reads and their message
 * memory; begun and ended by the one gesture both faces press
 * (`./fresh-start.ts`).
 *
 * WHY IT HAS TO BE KEPT. The page follows the node's binding, and the server
 * writes the new binding only once the agent has answered with a session
 * (`../../scoped.ts`'s `startAgentSession`). Until then the old conversation
 * stays on the page with its box live — seconds for a booting agent, minutes
 * for one being downloaded — and a message sent there named the old
 * conversation: the old one took it, or the server refused it, or it was
 * parked and dropped with the old reading. Never the new chat's.
 *
 * WHAT IT DOES with a message sent meanwhile to the conversation being
 * replaced: holds it, so nothing goes on the wire for it, and when the start
 * ends —
 *
 *   - OPENED: it waits until the node's row no longer names the old
 *     conversation, which is what moves every page off it, so no box is left drawing the
 *     old conversation once the hold is let go. Then words typed in the old
 *     box after the confirmation move whole to the new conversation's draft
 *     (words there before it, untouched, stay where they were), and each held
 *     message — those sent in the wait too — is sent to the new conversation,
 *     in the order sent, one after another. One the new conversation refuses
 *     is kept in its box with every message after it, so none goes twice and
 *     none goes out of order. The wait is on the activation's roster and not
 *     on a page, because the words must outlive whichever page is taken down;
 *   - REFUSED: each goes back to the box it was sent from, with the refusal,
 *     as a refused send does — the reader is back on that conversation;
 *   - NO CONVERSATION, A SIGN-IN: nothing is sent. The sign-in face has no box,
 *     and the node's row goes on naming the old conversation until the sign-in
 *     opens the new one, so the words wait here until the row moves off the
 *     old conversation, and then go into the box of the conversation it names,
 *     kept as a refused send is kept. (Handed to the node's unsent words at
 *     once, they went into the old conversation's draft, which the page still
 *     read.) A row that moved to no conversation keeps them as the node's
 *     unsent words (`../chat/unsent.ts`).
 *
 * A CHANGE OF MIND — a second start on the same node while the first is still
 * opening, which the agent line allows — OVERTAKES the first: what the first
 * holds is handed to the second at once, the second is the one a message is
 * held by from then on, and the first opens nothing — unless it was already
 * opening, in which case it opens before the second answers. So what was held
 * goes to the conversation the node ends on, whichever answers first: the
 * second's when it opens; and when the second is refused, the first's — handed
 * back to the first if it has not answered yet, sent to what it opened if it
 * has.
 *
 * Files attached to a held message are not carried: they were uploaded under
 * the replaced conversation's lifetime, which ends with it. The words go.
 */
import { createEffect, createRoot, getOwner, onCleanup, runWithOwner, untrack } from "solid-js"
import type { NodeAgentRow } from "olai-plugin-chat/wire"
import type { PanelAddress } from "../../wire/session.ts"
import type { Conversing } from "../../sessions.ts"
import { type Carried, type Chat, DID_NOT_OPEN, type Replacing } from "../chat/state.ts"
import type { ConversationUI } from "../chat/ui.tsx"
import { draftIn, draftKeyOf, keepMessage } from "../chat/message-draft.ts"
import { rowUnsent, type UnsentWords } from "../chat/unsent.ts"

/** How a start ended, told once by the gesture. */
export type FreshEnd =
  | { readonly opened: Conversing }
  | { readonly refused: string }
  /** No conversation: a sign-in, or a later start that overtook this one. */
  | { readonly none: true }

type Answer = true | { readonly why: string }

interface Flight {
  readonly node: string
  readonly from: Conversing | null
  /** The old conversation's memory, held for the flight so its draft
   *  outlives every page that drew it. */
  readonly ui: ConversationUI | null
  /** The old box's words at the confirmation. */
  readonly typed: string
  readonly held: Array<{ readonly message: Carried; readonly settle: (answer: Answer) => void }>
  readonly ended: Promise<void>
  readonly end: () => void
  readonly release: () => void
  /** Whether the gesture has told this start how it ended. */
  told: boolean
  /** The start that took over what this one holds — the one that overtook
   *  it, or, when this one was refused, the one it overtook — and the one
   *  this one overtook. */
  next: Flight | null
  readonly prev: Flight | null
  /** What this start opened, recorded when it answered after being
   *  overtaken. */
  openedAs: Conversing | null
  /** Whether this start is handing a message to the new conversation right
   *  now — the one send it must not hold itself, which is every send when the
   *  agent answered with the identity it had. */
  own: boolean
}

export interface FreshStarts {
  /** A start was asked for `node`, replacing `from`. Answers the one way to
   *  end it, which does nothing after the first time. */
  readonly begin: (node: string, from: Conversing | null) => (how: FreshEnd) => void
  /** The start in flight that replaces `conv`, if one is. */
  readonly replacing: (conv: PanelAddress) => Replacing | undefined
}

export const createFreshStarts = (reading: {
  readonly at: (node: string) => Pick<NodeAgentRow, "engine" | "session" | "unopened"> | undefined
  readonly ui: (to: PanelAddress) => ConversationUI
  readonly retainUI: (value: ConversationUI) => () => void
  /** A lease on the new conversation's reading, for the calling owner. */
  readonly lease: (to: Conversing) => Chat
  /** The activation's unsent words, which a sign-in's end hands its words to. */
  readonly unsent: UnsentWords
}): FreshStarts => {
  const owner = getOwner()
  const flights = new Set<Flight>()
  const waits = new Set<() => void>()
  const replaces = (flight: Flight, conv: PanelAddress) => "session" in conv
    ? flight.from !== null && flight.from.agent === conv.agent && flight.from.session === conv.session
    : flight.node === conv.node
  /** Ended, and every start that overtook it ended too. */
  const endedAll = async (flight: Flight): Promise<void> => {
    await flight.ended
    if (flight.next !== null) await endedAll(flight.next)
  }

  const settle = (flight: Flight, answer: (message: Carried) => Answer) => {
    // Back to front: a box puts a refused message IN FRONT of what it holds,
    // so the last one sent is put back first.
    for (const one of [...flight.held].reverse()) one.settle(answer(one.message))
  }

  /** Answers once the node's row names `to` or has moved off `from` — or is
   *  gone, or this activation is. Naming `to` is asked as well because an
   *  agent may answer a fresh start with the identity it had. */
  const movedOn = (node: string, from: Conversing | null, to: Conversing | null): Promise<void> => new Promise((resolve) => {
    runWithOwner(owner, () => createRoot((dispose) => {
      const stop = () => { waits.delete(stop); dispose(); resolve() }
      waits.add(stop)
      createEffect(() => {
        const row = reading.at(node)
        return row === undefined || (to !== null && row.engine === to.agent && row.session === to.session)
          || row.engine !== from?.agent || row.session !== from.session
      }, (moved) => { if (moved) stop() })
    }))
  })
  let alive = true

  /** The held messages, in order, into the new conversation. The flight is
   *  still in force throughout, so a message sent meanwhile joins the end of
   *  the line. */
  const deliver = async (flight: Flight, to: Conversing) => {
    const ui = reading.ui(to)
    const released = reading.retainUI(ui)
    const key = draftKeyOf(to)
    let dispose = () => {}
    const chat = runWithOwner(owner, () => createRoot((done) => { dispose = done; return reading.lease(to) }))!
    try {
      await movedOn(flight.node, flight.from, to)
      // This activation went while it waited, and settled the flight as it went.
      if (!flights.has(flight)) return
      if (flight.ui !== null && flight.from !== null) {
        const old = draftIn(flight.ui.messages, flight.from)
        const typed = untrack(old.text)
        if (typed !== "" && typed !== flight.typed) {
          keepMessage(ui.messages, key, typed)
          old.set("")
        }
      }
      const kept: string[] = []
      for (const one of flight.held) {
        const { text, context } = one.message
        if (kept.length === 0 && (text.trim() !== "" || context.length > 0)) {
          // `send` asks whether this conversation is being replaced before it
          // awaits anything, so the start steps aside for that one question.
          flight.own = true
          const sending = chat.send(text, [], context)
          flight.own = false
          if (await sending) continue
        }
        if (text !== "") kept.push(text)
      }
      flights.delete(flight)
      keepMessage(ui.messages, key, kept.join("\n"), true)
      for (const one of flight.held) one.settle(true)
    } finally {
      flights.delete(flight)
      dispose()
      released()
    }
  }

  onCleanup(() => {
    alive = false
    for (const stop of [...waits]) stop()
    for (const flight of [...flights]) {
      flights.delete(flight)
      settle(flight, () => ({ why: DID_NOT_OPEN }))
      flight.end()
      flight.release()
    }
  })

  return {
    begin: (node, from) => {
      const ui = from === null ? null : reading.ui(from)
      const { promise, resolve } = Promise.withResolvers<void>()
      // THE START THIS ONE OVERTAKES, if the node has one still opening: its
      // messages are this one's from here, and so is what its box held at its
      // own confirmation.
      const overtaken = [...flights].find((one) => one.node === node && !one.told && one.next === null)
      const flight: Flight = {
        node, from, ui,
        typed: overtaken !== undefined ? overtaken.typed
          : ui === null || from === null ? "" : untrack(draftIn(ui.messages, from).text),
        held: overtaken === undefined ? [] : overtaken.held.splice(0),
        ended: promise,
        end: resolve,
        release: ui === null ? () => {} : reading.retainUI(ui),
        told: false, next: null, prev: overtaken ?? null, openedAs: null, own: false,
      }
      if (overtaken !== undefined) overtaken.next = flight
      flights.add(flight)
      return (how) => {
        if (flight.told || !flights.has(flight)) return
        flight.told = true
        const done = () => { flight.end(); flight.release() }
        // OVERTAKEN, it holds nothing — what it held went to the start after
        // it — and what it opened is kept for that start's refusal.
        if (flight.next !== null) {
          if ("opened" in how) flight.openedAs = how.opened
          flights.delete(flight)
          done()
          return
        }
        if ("opened" in how) { void deliver(flight, how.opened).finally(done); return }
        if ("refused" in how) {
          // REFUSED AFTER A CHANGE OF MIND: the node ends on the start before.
          for (let before = flight.prev; before !== null; before = before.prev) {
            if (!before.told) {
              before.next = null
              flight.next = before
              before.held.push(...flight.held.splice(0))
              flights.delete(flight)
              done()
              return
            }
            const opened = before.openedAs
            if (opened !== null) { void deliver(flight, opened).finally(done); return }
          }
        }
        flights.delete(flight)
        if ("refused" in how) settle(flight, () => ({ why: how.refused }))
        else {
          // NOTHING FOR A BOX TO PUT BACK: the words wait for the
          // conversation the sign-in opens.
          const words = flight.held.filter((one) => one.message.text !== "").map((one) => one.message.text).join("\n")
          settle(flight, () => true)
          if (words !== "") void movedOn(node, from, null).then(() => {
            if (!alive) return
            const row = reading.at(node)
            if (row === undefined || row.session === null || row.unopened === true) reading.unsent.before(rowUnsent(node), words)
            else {
              const opened = { agent: row.engine, session: row.session }
              const ui = reading.ui(opened)
              const released = reading.retainUI(ui)
              keepMessage(ui.messages, draftKeyOf(opened), words, true)
              released()
            }
          })
        }
        done()
      }
    },
    replacing: (conv) => {
      for (const flight of flights) if (flight.next === null && !flight.own && replaces(flight, conv)) return {
        carry: (message) => new Promise<Answer>((settle) => { flight.held.push({ message, settle }) }),
        ended: () => endedAll(flight),
      }
      return undefined
    },
  }
}
