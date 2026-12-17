/**
 * THE CHATS LIST'S ORDER, as pure functions over the roster — the Chats list
 * (`./Agents.tsx`), Now's In motion and `Cmd`/`Ctrl` + `J` with the "needs
 * you" notification's press all read the same answer, so a person who learns
 * where a chat sits in one finds it there in the others.
 *
 * ## The rows holding a seat, grouped by standing, by name inside a group
 *
 * Every chat holding a seat — awake, or `gone` (its process died while its
 * seat is still held, `./roster.ts`'s `seated`) — is drawn in one of three
 * groups, in this order: **Needs you** (`needs-you`), **Working** (`working`
 * and `waking`) and **Idle** (`idle`, `gone`, and any other seated standing).
 * Inside a group the rows are ordered by the name each shows, case-folded,
 * with the id breaking a tie. A change of standing moves a chat to its group.
 * A group holding no row is not listed. `seated` is the same rows as one flat
 * list in that order.
 *
 * ## The rest, folded, by recency
 *
 * Everything else — asleep, unbound — is one folded line under them, newest
 * speech first (`./activity-order.ts`), and only the ten most recent are drawn
 * there; the palette lists every one.
 */
import { newestFirst } from "./activity-order.ts"
import type { Roster } from "./answered.tsx"
import { lastHeard, seated, type Row, type Standing } from "./roster.ts"

/** How many of the rows that hold no seat the fold draws. */
export const ASLEEP_DRAWN = 10

export type ChatGroupKey = "needs-you" | "working" | "idle"
export interface ChatGroup {
  readonly key: ChatGroupKey
  readonly said: "Needs you" | "Working" | "Idle"
  readonly rows: ReadonlyArray<Row>
}

const GROUPS: ReadonlyArray<{
  readonly key: ChatGroupKey
  readonly said: ChatGroup["said"]
  readonly holds: (standing: Standing) => boolean
}> = [
  { key: "needs-you", said: "Needs you", holds: (standing) => standing === "needs-you" },
  { key: "working", said: "Working", holds: (standing) => standing === "working" || standing === "waking" },
  { key: "idle", said: "Idle", holds: (standing) => standing !== "needs-you" && standing !== "working" && standing !== "waking" },
]

export interface ChatsList {
  /** The seated rows, grouped by standing in order; a group with no row is
   *  not listed. */
  readonly groups: ReadonlyArray<ChatGroup>
  /** Every row holding a seat, in group order. */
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

export const chatsList = (rows: ReadonlyArray<Row>, nameOf: (row: Row) => string): ChatsList => {
  const folded = (row: Row) => nameOf(row).toLocaleLowerCase()
  const held = rows.filter((row) => seated(row.standing))
    // THE ID BREAKS A TIE, so two chats with one name keep one order.
    .toSorted((a, b) => folded(a).localeCompare(folded(b)) || a.id.localeCompare(b.id))
  const groups = GROUPS
    .map((group) => ({ key: group.key, said: group.said, rows: held.filter((row) => group.holds(row.standing)) }))
    .filter((group) => group.rows.length > 0)
  const rest = rows.filter((row) => !seated(row.standing))
    .toSorted((a, b) => newestFirst(lastHeard(a), lastHeard(b)))
  return {
    groups,
    seated: groups.flatMap((group) => group.rows),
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
