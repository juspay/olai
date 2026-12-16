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
 *   - NO CONVERSATION (a sign-in, or a later start overtook this one): nothing
 *     is sent, and the words are the node's unsent words (`../chat/unsent.ts`),
 *     which a chat that is not open yet holds.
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
import { rowUnsent, unsentWords } from "../chat/unsent.ts"

/** How a start ended, told once by the gesture. */
export type FreshEnd =
  | { readonly opened: Conversing }
  | { readonly refused: string }
  /** A sign-in, or a later start that overtook this one. */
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
}): FreshStarts => {
  const owner = getOwner()
  const flights = new Set<Flight>()
  const waits = new Set<() => void>()
  const replaces = (flight: Flight, conv: PanelAddress) => "session" in conv
    ? flight.from !== null && flight.from.agent === conv.agent && flight.from.session === conv.session
    : flight.node === conv.node

  const settle = (flight: Flight, answer: (message: Carried) => Answer) => {
    // Back to front: a box puts a refused message IN FRONT of what it holds,
    // so the last one sent is put back first.
    for (const one of [...flight.held].reverse()) one.settle(answer(one.message))
  }

  /** Answers once the node's row names `to` or has moved off `from` — or is
   *  gone, or this activation is. Naming `to` is asked as well because an
   *  agent may answer a fresh start with the identity it had. */
  const movedOn = (node: string, from: Conversing | null, to: Conversing): Promise<void> => new Promise((resolve) => {
    runWithOwner(owner, () => createRoot((dispose) => {
      const stop = () => { waits.delete(stop); dispose(); resolve() }
      waits.add(stop)
      createEffect(() => {
        const row = reading.at(node)
        return row === undefined || (row.engine === to.agent && row.session === to.session)
          || row.engine !== from?.agent || row.session !== from.session
      }, (moved) => { if (moved) stop() })
    }))
  })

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
        const now = untrack(old.text)
        if (now !== "" && now !== flight.typed) {
          keepMessage(ui.messages, key, now)
          old.set("")
        }
      }
      const kept: string[] = []
      for (const one of flight.held) {
        const { text, context } = one.message
        if (kept.length === 0 && (text.trim() !== "" || context.length > 0) && await chat.send(text, [], context)) continue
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
      const flight: Flight = {
        node, from, ui,
        typed: ui === null || from === null ? "" : untrack(draftIn(ui.messages, from).text),
        held: [],
        ended: promise,
        end: resolve,
        release: ui === null ? () => {} : reading.retainUI(ui),
      }
      flights.add(flight)
      let told = false
      return (how) => {
        if (told || !flights.has(flight)) return
        told = true
        const done = () => { flight.end(); flight.release() }
        if ("opened" in how) { void deliver(flight, how.opened).finally(done); return }
        flights.delete(flight)
        if ("refused" in how) settle(flight, () => ({ why: how.refused }))
        else {
          const words = unsentWords()
          settle(flight, (message) => {
            words?.before(rowUnsent(node), message.text)
            return true
          })
        }
        done()
      }
    },
    replacing: (conv) => {
      for (const flight of flights) if (replaces(flight, conv)) return {
        carry: (message) => new Promise<Answer>((settle) => { flight.held.push({ message, settle }) }),
        ended: () => flight.ended,
      }
      return undefined
    },
  }
}
