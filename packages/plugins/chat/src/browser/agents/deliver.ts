/**
 * WORDS DELIVERED TO A HELD CHAT FROM A FACE THAT DOES NOT SHOW IT — the
 * palette's quick send box (`./say.tsx`), and whatever face is next. One
 * function, so the rules that come with such a send are not its caller's to
 * remember:
 *
 *   - a question the chat is waiting on, held whole (one set of choices), is
 *     ANSWERED by the words rather than sent past, as the form's own box does;
 *   - otherwise the words are SENT, which wakes a chat that fell asleep (the
 *     held conversation asks to be opened first, `../chat/state.ts`'s
 *     `askOpen`), and a wake refused is a send refused;
 *   - a send that went MARKS THE CHAT'S ROW **Sent** for a moment, since the
 *     person cannot see the chat it went to.
 *
 * A pressed choice and typed words answer through the same {@link answerHeld}.
 */
import { untrack } from "solid-js"
import type { AskEntry } from "olai-plugin-chat/wire"

import type { Chat } from "../chat/state.ts"
import { sentMarks } from "./sent.ts"
import { heldWhole, liveAsk } from "./say-line.ts"

/** The newest question this conversation is still waiting on, read now. */
export const waitingQuestion = (chat: Chat): AskEntry | undefined => untrack(() => {
  const keys = chat.rows()
  for (let at = keys.length - 1; at >= 0; at--) {
    const asked = liveAsk(chat.entry(keys[at]!)())
    if (asked !== undefined) return asked
  }
  return undefined
})

/** ANSWER A HELD QUESTION'S FIELD with one value, through the conversation's
 *  own `answer`, the path the form uses. Whether it went. */
export const answerHeld = (chat: Chat, entry: string, field: string, value: string): Promise<boolean> =>
  new Promise((done) => chat.answer(entry, [{ key: field, values: [value] }], () => done(chat.refused() === null)))

/** What came of a delivery: whether the words went, and if not, why. */
export type Delivered = { readonly went: true } | { readonly went: false; readonly why: string }

/** Deliver `words` to the held `chat` whose row is `key`. */
export const deliver = async (chat: Chat, key: string, words: string): Promise<Delivered> => {
  // INTO THE BOX THE AGENT PAIRED WITH THE CHOICES, or the choice field itself
  // where it paired none, in the person's own words — unless a fresh start is
  // replacing the conversation that asked: the words are then a message for
  // the new one (`./fresh-starts.ts`).
  const asked = chat.replaced() ? undefined : waitingQuestion(chat)
  const whole = asked === undefined ? null : heldWhole(asked.ask)
  let went: boolean
  if (asked !== undefined && whole !== null) {
    went = await answerHeld(chat, asked.id, (whole.own ?? whole.field).key, words)
  } else {
    went = await chat.send(words, [], [])
    if (went) sentMarks()?.mark(key)
  }
  return went ? { went } : { went, why: chat.refused()?.message ?? "That wasn't sent." }
}
