/**
 * THE CHATS LIST'S ORDER, as pure functions over the roster — the sidebar's
 * **Chats** (`./Agents.tsx`), the folded strip's marks, and `Cmd`/`Ctrl` + `J`
 * with the "needs you" notification's press
 * all read the same answer, so a person who learns where a chat sits in one
 * finds it there in the others.
 *
 * ## The rows holding a seat, by name, and nothing moves
 *
 * The top of the list is every chat holding a seat — awake, or `gone` (its
 * process died while its seat is still held, `./roster.ts`'s `seated`) — all
 * of them, never cut: at most eight agents are awake at once. They are in the
 * order of the name each row shows, case-folded, and NOT by standing or by
 * recency: a list a person switches between with a pointer must not move a
 * row out from under the pointer because an agent started or stopped working.
 * The state is the row's dot and its right-hand words, never its place.
 *
 * ## The rest, folded, by recency
 *
 * Everything else — asleep, unbound — is one folded line under them, newest
 * speech first (`./activity-order.ts`), and only the ten most recent are drawn
 * there; the palette lists every one.
 */
import { newestFirst } from "./activity-order.ts"
import type { Roster } from "./answered.tsx"
import { seated, type Row } from "./roster.ts"

/** How many of the rows that hold no seat the fold draws. */
export const ASLEEP_DRAWN = 10

export interface ChatsList {
  /** Every row holding a seat, by the name it shows. */
  readonly seated: ReadonlyArray<Row>
  /** The most recent of the rest, newest first, {@link ASLEEP_DRAWN} at most. */
  readonly asleep: ReadonlyArray<Row>
  /** How many rows hold no seat, drawn or not. */
  readonly asleepCount: number
  /** ...and how many of those are unread: each row's own `unread`, summed,
   *  over all of them, drawn or not — the one reading of unread the row's
   *  mark and a tab's dot already make (`../../attention.ts`'s `unreadOf`). */
  readonly asleepUnread: number
}

/** The newest instant a row was heard or edited, for the fold's order. */
const lastHeard = (row: Row): string | undefined => row.said?.at ?? row.changed

export const chatsList = (rows: ReadonlyArray<Row>, nameOf: (row: Row) => string): ChatsList => {
  const folded = (row: Row) => nameOf(row).toLocaleLowerCase()
  const held = rows.filter((row) => seated(row.standing))
    // THE ID BREAKS A TIE, so two chats with one name keep one order.
    .toSorted((a, b) => folded(a).localeCompare(folded(b)) || a.id.localeCompare(b.id))
  const rest = rows.filter((row) => !seated(row.standing))
    .toSorted((a, b) => newestFirst(lastHeard(a), lastHeard(b)))
  return {
    seated: held,
    asleep: rest.slice(0, ASLEEP_DRAWN),
    asleepCount: rest.length,
    asleepUnread: rest.filter((row) => row.unread).length,
  }
}

/** THE CHATS LIST OF A ROSTER, by the name each row shows — the one spelling
 *  of what the list sorts by, for every face that draws or walks it (the list,
 *  its folded strip, the thumb's count, the key's walk, the quick send's
 *  choices). {@link chatsList} keeps its pure form for its table test. */
export const chatsOf = (agents: Pick<Roster, "rows" | "named">): ChatsList =>
  chatsList(agents.rows(), (row) => agents.named(row).name)

/** The rows waiting on a person's answer — what the list's count counts and
 *  what `Cmd`/`Ctrl` + `J` walks. A chat that is not running asks nothing. */
export const needingYou = (rows: ReadonlyArray<Row>): ReadonlyArray<Row> =>
  rows.filter((row) => row.standing === "needs-you")

/**
 * THE NEXT CHAT THAT NEEDS YOU after the one in front, in the list's order,
 * wrapping — or the first that does when no listed chat is in front. With none
 * waiting, nothing, and the one in front when it is the only one waiting.
 */
export const nextNeeding = (list: ReadonlyArray<Row>, front: string | undefined): Row | undefined => {
  const at = front === undefined ? -1 : list.findIndex((row) => row.id === front)
  for (let step = 1; step <= list.length; step++) {
    const row = list[(at + step + list.length) % list.length]!
    if (row.standing === "needs-you") return row
  }
  return undefined
}
