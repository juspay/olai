/**
 * SENT, FOR A MOMENT: a chat sent to from somewhere that does not show it —
 * the palette's quick send (`./deliver.ts`) — says so on its row in **Chats**
 * (`./Agents.tsx`) for {@link SENT_MS}, then its row goes back to saying how it
 * stands. The marks and their timers are chat's activation's, made and held
 * by it as the readings are (`./reading.ts`), and go with it.
 */
import { createStore, onCleanup } from "solid-js"
import { heldService } from "@olai/ui-primitives/held.ts"

/** How long a chat's row says **Sent** after a quick send, before it goes back
 *  to saying how the chat stands. */
const SENT_MS = 2500

export const createSentMarks = () => {
  const [marks, setMarks] = createStore<Record<string, number | undefined>>({})
  const timers = new Set<ReturnType<typeof setTimeout>>()
  onCleanup(() => { for (const timer of timers) clearTimeout(timer); timers.clear() })
  return {
    /** Whether this chat was just sent to from a place that does not show it. */
    sent: (key: string): boolean => marks[key] !== undefined,
    /** Say so on its row, for a moment. */
    mark: (key: string): void => {
      const mark = (marks[key] ?? 0) + 1
      setMarks((all) => { all[key] = mark })
      const timer = setTimeout(() => {
        timers.delete(timer)
        setMarks((all) => { if (all[key] === mark) delete all[key] })
      }, SENT_MS)
      timers.add(timer)
    },
  }
}
export type SentMarks = ReturnType<typeof createSentMarks>
const held = heldService<SentMarks>()
export const holdSentMarks = held.hold
export const sentMarks = held.read
