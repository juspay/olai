/**
 * THE NEWEST ROW OF A CONVERSATION THAT ANSWERS A QUESTION — and the one rule
 * about reading a transcript that this client keeps getting wrong.
 *
 * The pending question the attention banner quotes (`./attention/asked.ts`)
 * is what wants this. It was written inside its caller, with the rule in it,
 * and the rule is the whole reason that caller is careful:
 *
 * **Track MEMBERSHIP; do not track what a row SAYS.** A row's `kind` and `seq`
 * are fixed the moment it exists, so a scan that subscribed to every row's
 * value would re-run per streamed token — a thousand-row conversation paying a
 * thousand reads per token, which is exactly the defect
 * `https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/reactivity-after-the-flip.md` §4.4 recorded and
 * `./attention/asked.browsertest.ts` holds. The key list is `chat.rows()`,
 * which is the fold's own and hands back THE SAME ARRAY for a frame that added
 * no row (`./order.ts`), so membership creates and releases per-row owners.
 * Each owner answers for its own row in a MEMO OF ITS OWN, and what this hands
 * back is a scan of those memos, blocked and read from the end: a frame that
 * moved no answer wakes nothing, and a row arriving pays one pass of reads
 * that are already in hand rather than one {@link Pick} per row.
 *
 * **Except where the caller says otherwise.** {@link pick} is handed the row
 * AND its accessor, so a caller whose answer depends on something that MOVES
 * under a key that does not — an ask row settling from `null` to answered — can
 * take the tracked read itself, for its own rows and no others. That is a line
 * in the caller rather than a second copy of everything around it.
 *
 * A key whose value has not landed yet is the one thing membership cannot say,
 * so THAT read is always tracked: it is what wakes its owner when the row
 * arrives.
 */

import { type Accessor, createMemo, mapArray, untrack } from "solid-js"

import type { Chat } from "./state.ts"
import type { ChatEntry } from "olai-plugin-chat/wire"
/**
 * What a caller wants off one row, or `undefined` for a row it is not asking
 * about.
 *
 * `at` is that row's own accessor, UNREAD — reading it subscribes the scan to
 * that row's value, which is the deliberate escape hatch above. A caller that
 * never calls it pays nothing per row.
 */
export type Pick<T> = (row: ChatEntry, at: Accessor<ChatEntry | undefined>) => T | undefined

/**
 * How many rows one scan answers for.
 *
 * A single scan over a whole transcript is subscribed to every row of it,
 * which a dev build reports as a wide scope and which costs a walk of the
 * conversation whenever any row moves. The rows are scanned in blocks instead:
 * each block answers for its own rows, and one scan over the blocks answers
 * for the conversation, so no scope is subscribed to more than this many
 * sources and a frame landing on one row re-walks one block.
 */
const BLOCK = 64

/** The newest answer in `rows[from, to)`, scanning backwards — see below for
 *  why backwards, and why the walk stops where it does. */
const newestOf = <T>(
  rows: ReadonlyArray<Accessor<T | undefined>>,
  from: number,
  to: number,
): T | undefined => {
  for (let at = to - 1; at >= from; at -= 1) {
    const found = rows[at]!()
    if (found !== undefined) return found
  }
  return undefined
}

/**
 * The answer from the row with the highest `seq` that {@link Pick} answered
 * for, or `undefined` when no row did.
 *
 * THE WALK IS BACKWARDS AND IT STOPS AT THE FIRST ANSWER, which is both the
 * tie rule and the cost. The list is the fold's, in `seq` order with ties
 * falling to the order the keys were first seen ({@link ./order.ts}), so the
 * LAST row of the list that answers is the newest one — two rows sharing a
 * `seq` are told apart by their place in the list, and the later place is the
 * later row. Stopping there is what keeps the scan narrow: a conversation with
 * a question at the bottom is read down to the answer and no further, so a
 * token landing on an older row wakes nothing.
 */
export const createNewest = <T>(chat: Chat, pick: Pick<T>): Accessor<T | undefined> => {
  const answers = mapArray(chat.rows, (key) => {
    const at = chat.entry(key)
    return createMemo(() => {
      const row = untrack(at)
      // Only a missing row or an explicitly tracked pick subscribes to values.
      if (row === undefined) { at(); return undefined }
      return pick(row, at)
    })
  })
  // THE BLOCKS, AS A MEMBERSHIP OF THEIR OWN: the same list while the count of
  // them holds, so a row arriving in the last block keeps every block's scope
  // and the scan over them settles instead of reporting a new list per frame.
  const blocks = mapArray(
    createMemo((was: ReadonlyArray<number> = []) => {
      const count = Math.ceil(answers().length / BLOCK)
      return count === was.length ? was : Array.from({ length: count }, (_, index) => index)
    }),
    (index) => createMemo(() => {
      const rows = answers()
      return newestOf(rows, index * BLOCK, Math.min(rows.length, (index + 1) * BLOCK))
    }),
  )
  // THE MAP IS READ HERE and nowhere else: reading it is what gives each row
  // its scope.
  return createMemo(() => newestOf(blocks(), 0, blocks().length))
}
