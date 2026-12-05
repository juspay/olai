/**
 * UNSENT WORDS THAT HAVE NO CONVERSATION TO HOLD THEM — and the two moves
 * between here and a conversation's own draft (`./message-draft.ts`).
 *
 * A chat's words have one home at a time. While its conversation can hold
 * them they are its draft, the words every box drawing that chat shares. While
 * it cannot — not opened yet (a start stopped at a sign-in), or not open (it
 * sleeps, or was refused a seat) — they are here, kept by who they are for
 * ({@link Unsent}). A page or a line is drawn and taken down for reasons that
 * have nothing to do with the person; the words outlive every one of them.
 *
 * The moves are here, so no host decides by itself which home owns the words:
 *
 *   - {@link UnsentWords.enter}: words kept here go into a conversation that
 *     has opened, in front of what its draft holds (the chat's page hands them
 *     over, `../agents/Page.tsx`);
 *   - {@link UnsentWords.taken}: a box that shows a conversation's draft has
 *     put the words kept here into it, so they are kept here no longer (the
 *     quick send box while it is typed in, `../agents/say.tsx`);
 *   - {@link UnsentWords.leave}: a draft left in a conversation that is not
 *     open comes here, since nothing holds that conversation's memory while
 *     it is shut (the quick send box as it closes).
 *
 * WHEN a conversation can hold them is each mover's own, and they are not one
 * test: the page's hand-over is woken by the roster naming the opened chat,
 * for the tear its comment gives, and the box asks, as it closes, whether the
 * conversation it held is open.
 *
 * Owned by chat's activation, held for its consumers as the readings are.
 */
import { createStore, untrack } from "solid-js"
import { heldService } from "@olai/ui-primitives/held.ts"
import type { Conversing } from "../../sessions.ts"
import { draftIn, draftKeyOf, keepMessage, type createMessageMemory } from "./message-draft.ts"

/** WHO UNSENT WORDS ARE FOR: a chat (its page's plain composer, and the chat
 *  a door's start left waiting at sign-in), or one door's box on an item —
 *  the line at the top of a note and a chat page's are two boxes
 *  (`../agents/Door.tsx`), each keyed by the item it is about. */
export type Unsent =
  | { readonly kind: "row"; readonly node: string }
  | { readonly kind: "door"; readonly where: "line" | "page"; readonly item: string }

/** ...the first of them, by the chat's node. */
export const rowUnsent = (node: string): Unsent => ({ kind: "row", node })

type Memory = ReturnType<typeof createMessageMemory>

export const createUnsentWords = () => {
  const [words, setWords] = createStore<Record<string, string | undefined>>({})
  /** ...AND THE SAME WORDS AS A PLAIN RECORD BESIDE THE STORE, written where
   *  they are written.
   *
   *  For the one reader that must not be woken by them: the hand-over
   *  (`../agents/Page.tsx`) is woken by the CONVERSATION opening, and the
   *  words are what it moves. Reading the store there made an effect that
   *  wrote one of its own inputs — the clear woke it again, and the frame in
   *  between showed the words in two places at once (Solid's
   *  EFFECT_WRITES_OWN_SOURCE). */
  const kept = new Map<string, string>()
  const keyOf = (owner: Unsent) => owner.kind === "row"
    ? JSON.stringify(["row", owner.node])
    : JSON.stringify(["door", owner.where, owner.item])
  const now = (owner: Unsent): string => kept.get(keyOf(owner)) ?? ""
  const set = (owner: Unsent, text: string): void => {
    const key = keyOf(owner)
    if (text === "") kept.delete(key)
    else kept.set(key, text)
    setWords((all) => {
      if (text === "") delete all[key]
      else all[key] = text
    })
  }
  return {
    /** The words for `owner`, read as a subscription. */
    read: (owner: Unsent): string => words[keyOf(owner)] ?? "",
    /** ...and as a fact, for a reader whose own writing clears them
     *  ({@link kept}). */
    now,
    /** Replace them. */
    set,
    /** Put `text` in front of what is kept for `owner`. */
    before: (owner: Unsent, text: string): void => {
      const waiting = now(owner)
      set(owner, waiting === "" ? text : `${text}\n${waiting}`)
    },
    /** WORDS ENTER A CONVERSATION THAT HAS OPENED: in front of its draft, and
     *  kept here no longer. */
    enter: (owner: Unsent, memory: Memory, to: Conversing): void => {
      const text = now(owner)
      if (text === "") return
      keepMessage(memory, draftKeyOf(to), text, true)
      set(owner, "")
    },
    /** A BOX SHOWING THE CONVERSATION'S DRAFT TOOK THE WORDS KEPT HERE: what it
     *  holds now is the same words, so they are kept here no longer. */
    taken: (owner: Unsent, text: string): void => {
      if (text !== "" && now(owner) === text) set(owner, "")
    },
    /** WORDS LEAVE A CONVERSATION THAT IS NOT OPEN: out of its draft and kept
     *  here, for the chat's own box once it opens. `open` is asked only when
     *  there are words to move. */
    leave: (owner: Unsent, memory: Memory, to: Conversing, open: () => boolean): void => {
      const draft = draftIn(memory, to)
      const text = untrack(draft.text)
      if (text === "" || untrack(open)) return
      draft.set("")
      set(owner, text)
    },
  }
}
export type UnsentWords = ReturnType<typeof createUnsentWords>
const held = heldService<UnsentWords>()
export const holdUnsentWords = held.hold
export const unsentWords = held.read
