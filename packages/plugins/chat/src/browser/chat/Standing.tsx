/**
 * WHAT A CONVERSATION HAS STANDING, ON ONE LINE — whether olai tidies this
 * chat’s memory on its own clock, and what may ring it.
 *
 * ONE LINE, AND NOT ONE STRIP EACH, because these are per-conversation standing
 * facts of the same kind: a person reads them together or not at all, and the
 * head was spending a bordered strip on each — three strips of chrome above a
 * transcript to say two short things. They belong on one line that wraps on a
 * phone, in the same 11px mono the strip above them uses, with the sleep item
 * first because it is the answer the wake items hang off: whether this chat is
 * tidied at all is what decides whether a wake can be acted on.
 *
 * THE ITEMS STAY SEPARATE COMPONENTS ({@link ./Sleeping.tsx}, {@link ./Wake.tsx})
 * and that is the point of drawing the bar here: they change for unrelated
 * reasons — one is chat’s own mark on a node, the other is other plugins’ faces
 * with their own picks — and one line is the only thing they share.
 *
 * IT ASKS TWO PRESENCE QUESTIONS OF ITS OWN, and they are not a second opinion
 * about what the items say: the bar has to be ABSENT when there is nothing to put
 * on it (a plain chat, or a node agent with no hung faces, would otherwise wear a
 * bordered empty line), and whether a rule belongs between the two kinds depends
 * on whether both drew. What each item SAYS is still its own — the questions here
 * are "is there a sleep item" and "is there a wake face", read off the same two
 * sources the items read. They are {@link standingOf}, exported because the chip
 * a chat page's status bar draws for this line asks them too ({@link ./Strips.tsx}).
 */

import { createMemo, Show } from "solid-js"

import { TESTID } from "../../testids.ts"
import type { NodeAgentRow } from "../../wire.ts"
import { agentReadings } from "../agents/reading.ts"
import { faces } from "../faces.ts"
import { addressOf } from "./address.ts"
import { nodeAgentOf } from "./sleeping.ts"
import type { Chat } from "./state.ts"
import { Sleeping } from "./Sleeping.tsx"
import { Wake } from "./Wake.tsx"

/** THE NODE AGENT ROW A CONVERSATION IS, read through the roster's keyed table
 *  so a frame that moved some other row hands back the SAME row object here.
 *  `rows()` is a fresh array of fresh copies on every frame
 *  (`../agents/answered.tsx`), so finding in it answers a new-but-equal object
 *  every time; `at(id)` is the table's own memo, compared whole
 *  (`../agents/table.ts`), and it is what keeps a `<Show>` over this from
 *  rebuilding its item on every standing a directory reports. */
export const sleepRowOf = (chat: Chat): NodeAgentRow | undefined => {
  const roster = agentReadings()?.agents
  if (roster === undefined) return undefined
  const found = nodeAgentOf(roster.rows(), addressOf(chat.state()))
  return found === undefined ? undefined : roster.at(found.id)
}

/** ...and whether any wake face is hung for this conversation. Two questions
 *  rather than one object: a memo that answers a fresh `{ sleep, waking }`
 *  every run has an equality gate that never closes, so every reader of the
 *  line re-runs on every roster frame. */
export const wakingOf = (chat: Chat): boolean => {
  const to = addressOf(chat.state())
  return to !== undefined && faces().hung("conversation.wake").length > 0
}

/**
 * ...AND WHOSE TOOLS THIS CONVERSATION KEEPS, or `undefined` for the ordinary
 * chat every person opens.
 *
 * NOT {@link sleepRowOf}, deliberately, and the difference is the one fact
 * that separates the two: a sleep item is a NODE's, because a note has no
 * subtree to tidy, while a restriction is as often a note's as a node's — the
 * conversations a plugin opens are the conversations of notes it has just
 * written (`@olai/plugin-api`'s `Conversations.open`).
 */
export const readOnlyOf = (chat: Chat): string | undefined => {
  const roster = agentReadings()?.agents
  const to = addressOf(chat.state())
  if (roster === undefined || to === undefined) return undefined
  return roster.rows().find((row) => row.engine === to.agent && row.session === to.session)?.readOnly
}

/** ...AND WHETHER IT READS ONLY THE LISTS, which is a different sentence about
 *  the same chat: the one whose door is its lists' names what a person's own
 *  turn may change, and the plain one changes nothing at all. */
export const readsListsOf = (chat: Chat): boolean => {
  const roster = agentReadings()?.agents
  const to = addressOf(chat.state())
  if (roster === undefined || to === undefined) return false
  return roster.rows().find((row) => row.engine === to.agent && row.session === to.session)?.readsLists === true
}

export function Standing(props: { readonly chat: Chat }) {
  const sleep = createMemo(() => sleepRowOf(props.chat))
  const waking = createMemo(() => wakingOf(props.chat))
  const keeps = createMemo(() => readOnlyOf(props.chat))
  const lists = createMemo(() => readsListsOf(props.chat))
  return (
    <Show when={sleep() !== undefined || waking() || keeps() !== undefined}>
      <section
        class="relative shrink-0 border-b border-rule bg-desk/40 px-3 py-1.5 text-caption leading-snug"
        data-testid={TESTID.chatStanding}
        aria-label="Standing"
      >
        {/* WHAT THIS CHAT CANNOT DO, in chat's own words and first on the line:
            a person reading a transcript where a tool was turned down should
            find the reason above it rather than in the refusal. */}
        <Show when={keeps()}>{(held) => (
          <p class="text-muted" data-testid={TESTID.chatReadOnly} data-keeps={held()} data-reads-lists={String(lists())}>
            {lists()
              ? "This chat changes your notes and mail only in a turn you start. A sort changes nothing."
              : "This chat can read your notes and change nothing."}
          </p>
        )}</Show>
        <p class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <Sleeping chat={props.chat} row={sleep()} />
          <Show when={sleep() !== undefined && waking()}>
            <span aria-hidden="true" class="text-muted">·</span>
          </Show>
          <Wake chat={props.chat} />
        </p>
      </section>
    </Show>
  )
}
