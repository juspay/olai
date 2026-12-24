import { useWaitingForms } from "./waiting-forms.ts"
/**
 * The conversation, drawn.
 *
 * One `<For>` over the row KEYS, with each row's value read lazily inside it —
 * the framework's own shape (`@kolu/surface`'s fleet-top example), and
 * `state.ts` says why it is the one to follow.
 *
 * `<Show>` is deliberately UNKEYED: it re-renders when the value appears or
 * goes away, not when it changes, so the row component stays mounted across
 * every update and only the text inside it moves.
 *
 * THIS COLUMN IS THE MAIN AGENT'S, and that is the one thing about membership
 * this file no longer decides — because it can no longer be decided per row.
 * A tool call a spawned agent made is filed under the agent that made it
 * ({@link ./lanes.ts}'s `filedUnder`) and is drawn where that agent is drawn,
 * which is a shelf above this pane ({@link ./Preview.tsx}). What reaches
 * `props.chat.rows()` is already the column: the fold that puts the
 * conversation in order is where the two lists are cut ({@link ./order.ts}),
 * once, because a `.filter()` here would be a fresh array on every token an
 * agent streams.
 *
 * WHAT IS STILL DRAWN IN A LANE HERE is a QUESTION a subagent asked. It is not
 * that agent's chatter — it is a question to the reader, it blocks the turn,
 * and a form behind a click is a turn that hangs forever — so it stays in the
 * column with the rail and the name that say who is asking. Whether a lane has
 * to NAME itself is still {@link ./lanes.ts}'s rule; this file is still where
 * its only reader lives; and the lane is still a WRAPPER around whatever the
 * row turns out to be ({@link ./Row.tsx}), which is what lets the shelf draw
 * the very same rows behind the very same rail.
 *
 * A LANE ALSO OPENS WITH NOTHING IN IT, and that is the same drawing decided
 * from the other end. Every rail here is hung off the SPAWNING row rather than
 * off work a subagent has already done, so an agent that has been sent out and
 * has not called anything yet still has a rail, a name and a dot — where before
 * it had nothing but a pending row that read as an ordinary tool being slow.
 * The row that SPAWNED an agent carries what is known about it
 * ({@link ./spawn.ts}); under that, once there is anything to read, is that
 * agent's DOOR ({@link ./door.ts}) — which is the half the fan-out change owes,
 * since the record it opens is no longer under the rail where it used to be.
 *
 * WHETHER A TURN IS IN FLIGHT is no longer decided here, and the move is what
 * this feature forced. The shelf draws tool rows too; every tool row asks for
 * the elapsed reading in its own body; and that lookup THROWS outside the
 * provider. So the provider went up, to the panel that mounts the strip, the
 * shelf and this pane ({@link ../agents/Fold.tsx}) — which is also what
 * {@link ./elapsing.tsx} always claimed it was: ONE clock for the panel. Two
 * providers would be two timers and two subscriptions to a chat cell that moves
 * several times a turn.
 *
 * FOLLOWING THE BOTTOM is the other half of this file, and its rule is not
 * written here: it is `./follow.ts`, the one module the quick send box's two
 * turns use as well, so the two cannot drift. What stays here is the pane's
 * own part: which element scrolls (the pane in a fold, whatever the page
 * scrolls in on a chat's page), and when a person arrives.
 *
 * OPENING A CONVERSATION is arriving. The session id is the conversation's
 * identity; when it changes (or first appears) the reader has just opened this
 * chat, and the newest line is where they start — following again, so a
 * scroll-away in the previous conversation cannot leave this one stuck at the
 * top. The jump is instant, because an open is a place, not a motion.
 */

import { TARGET } from "@olai/ui-primitives/touch.ts"
import { agentIn } from "olai-plugin-chat/wire"
import { createEffect, createMemo, createSignal, For, Show, untrack } from "solid-js"
import { markdownWaiting } from "@olai/markdown-ui/chunk.ts"
import { sameList } from "@olai/web/client/same.ts"
import { TRANSCRIPT_PAGE, TRANSCRIPT_WINDOW } from "olai-plugin-chat/wire"

import { SaidLine } from "@olai/web/client/SaidLine.tsx"
import { useShown, useMaybeRouter } from "olai-plugin-navigation/routing"
import { TESTID } from "../../testids.ts"
import { reveals } from "../agents/reveals.ts"
import { wholeYet } from "./attention/whole.ts"
import { declaringFailure } from "../references.ts"
import { laneOf } from "./lanes.ts"
import { createFollower, HoldProvider } from "./follow.ts"
import { READING_AREA } from "./reading-area.ts"
import { useConversationUI } from "./ui.tsx"
import { railOf, sameRail } from "./rail.ts"
import { createPrevious } from "./previous.ts"
import { Refusal } from "./Refusal.tsx"
import { StartFailureNotice } from "./StartFailure.tsx"
import { failedStartOf } from "./start-failure.ts"
import { Row } from "./Row.tsx"
import { facedAt } from "./speakers.ts"
import type { Faced } from "./Speaker.tsx"
import { sentOf } from "./spawn.ts"
import type { Chat } from "./state.ts"
import { holdEntry } from "./held.ts"
import { RangeLine } from "./RangeLine.tsx"
import { type Range, type RangeRow } from "./ranges.ts"
import { createRangeFacts } from "./range-facts.ts"
import { decideWindow, type WindowAnswer } from "./window.ts"
import { readOnlyOf } from "./Standing.tsx"

/** A question still waiting on somebody — `./AskForm.tsx`'s row with its own
 *  flag still on. The one thing a press of the attention banner is looking
 *  for, spelled off the panel's own declared handles rather than off a class. */

/** The rows a fold draws when it opens: more than its 24rem box shows at the
 *  smallest row, and no more. */
const FOLD_WINDOW = 20

/** A range's head on screen: the row that begins it. The line reads the range
 *  through accessors, so a range that grows does not rebuild the rows under it. */
type Place = { readonly kind: "head"; readonly first: string } | { readonly kind: "hidden" } | { readonly kind: "row" }

/** The two positions with nothing in them — stable references, because
 *  `./Transcript.tsx`'s `<Show>` is keyed by the value it is handed and a fresh
 *  object would remount a row that did not move. */
const ROW_PLACE: Place = { kind: "row" }
const HIDDEN_PLACE: Place = { kind: "hidden" }

/** The same position, for a memo's equality gate. A head's identity is the row
 *  that begins its range, not the range's moving fields. */
const samePlace = (one: Place, other: Place): boolean =>
  one.kind === other.kind && (one.kind !== "head" || other.kind === "head" && one.first === other.first)

/** The newest thing a conversation holds: its last row, and that row's value
 *  as it stands — what moves when words arrive. */
interface Newest {
  readonly key: string | undefined
  readonly value: unknown
}

export function Transcript(props: { readonly chat: Chat; readonly page?: boolean; readonly node: string }) {
  /** THE REVEAL REQUESTS this conversation has had, and the one this pane has
   *  already honoured — a plain mark beside the count, so answering a request
   *  is not a write back into what the request was read from.
   *
   *  TWO PRESSES RAISE ONE, which is why the count is a sum. The banner's is
   *  the NODE's and is kept by the activation (`../agents/reading.ts`), since
   *  it outlives every panel and is made before this one exists; the shelf's
   *  *Show me* is this panel's own (`./Preview.tsx`). Either moving is a
   *  request this pane has not answered yet. */
  const [asked] = props.chat.ui.reveal
  const ticketNow = () => asked() + (reveals()?.asked(props.node) ?? 0)
  let honoured = 0
  const { previewing } = useConversationUI().previewing
  const folds = useConversationUI().folds
  const shown = useShown()
  /**
   * WHAT THIS VIEW DRAWS: the newest rows the conversation holds when the view
   * first has rows, and every row after them — {@link TRANSCRIPT_WINDOW} on a
   * chat's page, what the server sends a fresh reading, and
   * {@link FOLD_WINDOW} in a fold, whose box is 24rem tall. A conversation
   * kept loaded for an awake agent holds every row it has been sent since it
   * was opened — thousands, by the end of a day — and a view that drew them all
   * on mount paid for each one, as did a page whose open folds each drew
   * sixty rows nobody could see. The rows above the first one drawn are behind
   * the **Earlier messages** door, with the rows the server still has: a press
   * draws the next {@link TRANSCRIPT_PAGE} this tab holds, and asks the server
   * for more only once it has drawn all it holds.
   *
   * `from` is the first key drawn; `null` draws them all. Set once, from the
   * rows the view first sees, and moved only by the door (`moved`).
   */
  const [moved, setMoved] = createSignal<{ readonly key: string | null } | undefined>(undefined)
  /** Which plugin keeps this chat: a memo of its own, so its readers wake when
   *  the roster says so and not on every frame of the chat's state. */
  const kept = createMemo(() => readOnlyOf(props.chat))
  /** THE WINDOW, DECIDED ONCE PER ANSWER (`./window.ts`'s `decideWindow`): the
   *  roster that says a chat is kept can land after the transcript mounts, and
   *  the answer then is decided again on a message rather than staying an
   *  ordinary chat's. */
  const from = createMemo<WindowAnswer | undefined>((was) => decideWindow(
    was,
    moved(),
    props.chat.rows(),
    props.page ? TRANSCRIPT_WINDOW : FOLD_WINDOW,
    kept() !== undefined,
    (key) => props.chat.entry(key)()?.kind,
  ), { name: "transcript.from" })
  /** How many held rows are above the first one drawn: `undefined` before the
   *  window is decided, `0` for all of them. */
  const hidden = createMemo(() => {
    const answer = from()
    if (answer === undefined) return undefined
    if (answer.key === null) return 0
    return Math.max(0, props.chat.rows().indexOf(answer.key))
  }, { name: "transcript.hidden" })
  /** ...and how many the door says are earlier: those, and the server's. */
  const earlier = () => (hidden() ?? 0) + props.chat.earlier()
  const drawnRows = createMemo(() => {
    const above = hidden() ?? 0
    const all = props.chat.rows()
    return above === 0 ? all : all.slice(above)
  }, { name: "transcript.drawn", equals: sameList })
  /** THE DOOR'S PRESS: the next page this tab holds, or the server's. */
  const showEarlier = (): void => {
    const above = hidden() ?? 0
    if (above > TRANSCRIPT_PAGE) { setMoved({ key: props.chat.rows()[above - TRANSCRIPT_PAGE]! }); return }
    setMoved({ key: null })
    if (above === 0) props.chat.loadEarlier()
  }
  const router = useMaybeRouter()
  let pane: HTMLDivElement | undefined
  let content: HTMLDivElement | undefined
  /** WHAT A PAGE SCROLLS IN: the nearest ancestor that scrolls, or the
   *  document. It depends on the split and on the window's width, so it is
   *  found again when either has moved, and kept otherwise. */
  let outer: HTMLElement | undefined
  let scrollMode: string | undefined
  const pageScroller = (): HTMLElement | undefined => {
    if (pane === undefined) return undefined
    const mode = `${router?.split() === true}:${window.matchMedia("(min-width: 48rem)").matches}`
    if (outer !== undefined && scrollMode === mode) return outer
    scrollMode = mode
    let parent = pane.parentElement
    while (parent !== null && !/(auto|scroll)/.test(getComputedStyle(parent).overflowY)) parent = parent.parentElement
    outer = parent ?? document.documentElement
    return outer
  }
  /** FOLLOWING THE NEWEST WORDS, the one rule both hosts of a conversation's
   *  rows keep (`./follow.ts`): the scroller is the pane in a fold and
   *  whatever the page scrolls in on a chat's page, and the rows begin where
   *  the pane does. Content growing does NOT move `scrollTop`, so the browser
   *  fires no scroll event for it, and the pane itself can lose room to
   *  something above it with no event either: the follower watches both. */
  const follower = createFollower({
    scroller: () => props.page ? pageScroller() : pane,
    rows: () => pane,
    content: () => content,
    shown,
    reflow: () => router?.split(),
  })

  // Opening a conversation is not "new text arrived while reading". The
  // session id is the conversation's identity; when it changes, the newest
  // line is where the reader starts — even if they had scrolled away in the
  // conversation they just left.
  // What this pane last opened is the effect's own memory of what it handled;
  // whether the pane is on screen comes from the first function, so the
  // effect wakes for it too and opens nothing new when only that moved.
  let opened: string | undefined | null = null
  createEffect(() => ({ id: props.chat.state().session?.id, on: shown() }), ({ id }) => {
    if (id === opened) return
    opened = id
    follower.arrive()
  })

  /**
   * WHERE THE READER IS, said to the foot that draws the way back
   * (`../agents/Fold.tsx`'s `Latest`) through the conversation's own memory
   * (`./ui.tsx`'s `away`): away while this view is on screen and not
   * following, and whether anything has ARRIVED since it left.
   *
   * ARRIVED IS THE NEWEST ROW, not the content's size. What was newest when
   * the reader left is kept while they are away — the last row and its value
   * — and words arriving move one or the other: a new row, or the row being
   * said into growing. Rows loaded above by **Earlier messages**, or a tool's
   * detail opened, change the size and not the newest row, and are not news.
   */
  const newest = (): Newest => {
    const key = props.chat.rows().at(-1)
    return { key, value: key === undefined ? undefined : props.chat.entry(key)() }
  }
  const leftWith = createMemo<Newest | undefined>(
    (was) => follower.following() ? undefined : was ?? untrack(newest),
    { name: "transcript.left" },
  )
  props.chat.ui.away.bind(() => {
    const left = leftWith()
    if (left === undefined || !shown()) return null
    const last = newest()
    return { arrived: last.key !== left.key || last.value !== left.value }
  })
  /** ...and a press on it, which is a person arriving: a ticket, honoured by
   *  remembering the number answered, as the reveal's is. */
  const [latest] = props.chat.ui.latest
  let answered = 0
  createEffect(() => latest(), (ticket) => {
    if (ticket === answered) return
    answered = ticket
    follower.arrive()
  })

  /**
   * SOMEBODY PRESSED THE BANNER, and this is the half of that press the
   * service worker cannot do: it focuses the window and `./attention/reveal.ts`
   * opens the panel, and what is left is putting the question on screen.
   *
   * It cannot be done at the press. The panel was shut, so opening it is what
   * MOUNTS this component, and the rows land later still on a subscription
   * that has only just opened — so the request outlives the press and is taken
   * up here, when there is a conversation to take it up with. The effect reads
   * the row list, which is what wakes it again as the transcript arrives.
   *
   * A conversation with no waiting form in it is an ordinary outcome, not an
   * error: the question was answered in another tab between the banner and the
   * press. The foot of the conversation is the answer to that, which is where
   * an open lands anyway.
   *
   * BUT NOT YET IS NOT THE SAME AS THERE IS NONE, and the two look identical
   * from here: rows are KEYS, and a key is in the list before its value is, so
   * a form that has not been drawn yet and a form that was answered elsewhere
   * both querySelect to nothing. Spent on the first, the press becomes a jump
   * to the foot of a conversation whose question is further up. So the request
   * only lets go once the form is FOUND or the conversation has arrived whole
   * ({@link ./attention/reveal.ts}'s `wholeYet`) — and reading the values is
   * what wakes this again as they land.
   *
   * Spent once one of those two is true, so a request nobody could answer
   * cannot sit there and hijack a row that lands ten minutes later. Following
   * is restored either way — a press is a person arriving at the conversation,
   * like opening it.
   *
   * SPENDING IT IS A MARK, not a write: the request is a ticket number, and
   * the number this pane has answered is kept beside it. Writing the request
   * back to nothing made this an effect that wrote one of its own inputs — two
   * flushes to settle, with the pre-write frame drawn in between.
   *
   * AND THE FORM IS MEASURED, not tracked. Which row is on screen and whether
   * its flag is still on is a fact about the PAGE — `isConnected`,
   * `data-asking`, document order — so the compute decides what this press is
   * owed (the ticket, and whether the conversation has arrived whole) and the
   * apply asks the page for the form. A list of forms kept as state ran this
   * effect a second time for every row that arrived, since drawing a form
   * wrote the list the effect read ({@link ./waiting-forms.ts}).
   */
  // THE REGISTER OF FORMS STILL WAITING is the conversation's surroundings'
  // (`./Around.tsx`), which every host of these rows opens.
  const waitingForms = useWaitingForms()
  createEffect(() => {
    const ticket = ticketNow()
    if (!shown() || ticket === honoured) return null
    // The `wholeYet` read subscribes this to the first row it is still waiting
    // on, so that row landing is what brings it back.
    return { ticket, whole: wholeYet(props.chat.rows(), (key) => props.chat.entry(key)()) }
  }, found => {
    if (found === null) return
    const waiting = waitingForms.first()
    // Nothing to show and the conversation is still arriving: stay asked.
    if (waiting === undefined && !found.whole) return
    honoured = found.ticket
    follower.arrive()
    if (waiting !== undefined) waiting.scrollIntoView({ block: "center" })
  })

  /**
   * What is drawn above what, for the whole list at once.
   *
   * A lane needs the row above it and a row cannot see one, so this is the
   * list answering on its behalf — ONCE, rather than each row reaching back
   * into the list by position. That is the cheaper shape as well as the
   * honester one: `<For>` only keeps a signal per row for the index when the
   * mapper asks for one, and every conversation would pay for that whether or
   * not an agent was ever spawned. This walks on exactly the ticks the
   * ORDER moves on — a row arriving or leaving — and on none of the frames
   * that merely grow a row, which is a fact about {@link ./order.ts}'s fold
   * rather than a hope about this walk: the list it hands back on a frame that
   * moved nothing is the very array it handed back last time, so nothing here
   * wakes.
   *
   * And when it does walk, it wakes only the rows whose neighbour moved
   * ({@link ./previous.ts}) — one per appended row, not every row on screen.
   */
  const previousOf = createPrevious(() => props.chat.rows())

  /**
   * What the transcript calls the row under a key — which for the one lane this
   * column still draws is the AGENT a question came from.
   *
   * NOT THE ROW'S TITLE, and this is the correction the live run earned twice.
   * A tool row's title is the name the call was announced with and it is pinned
   * at the first frame that carries one — deliberately, so a call cannot rename
   * itself while somebody is reading it — and under the adapter olai ships with
   * that name is the TOOL's: four agents dispatched in one message are four
   * rows reading `Task`. The strip, the shelf's head and the door were taught
   * to say what the agent was SENT to do; this was not, and it is the surface
   * where the cost is highest.
   *
   * Because this is the label over a FORM. It is the one row in the panel where
   * being wrong about who is speaking changes what a person presses — and since
   * that agent's calls are no longer drawn under it, the name is not merely the
   * best evidence of whose question this is, it is the ONLY evidence. Two
   * subagents asking at once over different permissions produced two forms
   * reading *↳ Task*.
   *
   * Through {@link ./spawn.ts}'s `sentOf`, which is the one rule
   * ({@link @olai/surface}'s `sentToDo`) every other surface asks — so the name
   * on a form, the name on the strip and the name in the shelf's head are one
   * answer rather than four that happen to agree. It falls back to the row's
   * own title, which is what a spawn that described itself with nothing has to
   * be called, and is exactly what a reader sees on that row.
   *
   * One function for the whole list rather than one built per row per frame.
   */
  const titleOf = (key: string): string | undefined => {
    const frame = props.chat.entry(key)()
    return sentOf(frame) ?? frame?.text
  }

  /**
   * WHICH AGENT this conversation is with — asked ONCE for the list, so that the
   * faces down it ({@link ./Speaker.tsx}) can be told without every faced row
   * subscribing to the chat cell for itself.
   *
   * That cell moves several times a turn, and the agent bound to a conversation
   * moves once, at the start of it. A read inside each row's own memo would put
   * every stretch of the transcript on the cell's clock for an answer that had
   * not changed — which is the shape {@link ./elapsing.tsx} and the row list's
   * own folds both exist to refuse.
   *
   * ITS OWN EQUALITY, because `agentIn` reads a row out of the roster and a
   * fresh state is free to hand back a fresh object saying the same thing: a
   * memo over one stops nothing by default, and what is downstream of this is
   * an object per faced row and the attributes under it. `null` and `undefined`
   * are folded into one absence here, since a face has nothing to say about
   * which of them it is.
   */
  const agent = createMemo(
    () => agentIn(props.chat.state()) ?? undefined,
    { equals: (one, other) => one?.id === other?.id && one?.name === other?.name },
  )

  /** THE ROWS AS THE RANGE RULE SEES THEM, one memo per row, and the ranges
   *  among them (`./range-facts.ts`) — ONLY FOR A CONVERSATION A PLUGIN KEEPS.
   *  The roster that says so lands after the transcript mounts, so the
   *  machinery is built when it says so and disposed if it ever stops: an
   *  ordinary chat pays for no fact, and a transcript of hundreds of rows is
   *  not made one wide memo for a rule that folds nothing. */
  const NO_FACTS: ReadonlyArray<RangeRow> = []
  const NO_RANGES: ReadonlyArray<Range> = []
  /** The machinery is built for a kept chat only: an ordinary chat pays for
   *  no fact, and a transcript of hundreds of rows is not made one wide memo
   *  for a rule that folds nothing. What a memo creates it owns. */
  const machinery = createMemo(() => {
    const keeps = kept()
    return keeps === undefined
      ? undefined
      : createRangeFacts({ rows: drawnRows, entry: (key) => props.chat.entry(key), keeps: () => keeps })
  })
  const facts = (): ReadonlyArray<RangeRow> => machinery()?.facts() ?? NO_FACTS
  const ranges = (): ReadonlyArray<Range> => machinery()?.ranges() ?? NO_RANGES
  /** The fold a range is remembered under — the range's FIRST ROW, which does
   *  not move when the range grows or the next update lands. */
  const rangeKey = (range: Range): string => `range:${drawnRows()[range.first] ?? range.id}`
  const rangeKeys = (range: Range): ReadonlyArray<string> =>
    facts().slice(range.first, range.last + 1).map((one) => one.id)
  /** A range is open when its fold is, or whenever it holds a question: a form
   *  behind a fold is a turn hanging forever. */
  const openOf = (range: Range): boolean => range.asking || folds.isUnfolded(rangeKey(range))
  /** The positions with a range at their head, made once per range's first
   *  row: a keyed `<Show>` keeps the subtree, and the head reads the range
   *  through accessors as the range grows. */
  const heads = new Map<string, Place>()
  /** WHAT IS DRAWN AT ONE POSITION: nothing inside a folded range, the line at
   *  its head, or the row itself. */
  const placeAt = (index: number): Place => {
    const one = ranges().find((range) => index >= range.first && index <= range.last)
    if (one === undefined) return ROW_PLACE
    if (index !== one.first) return HIDDEN_PLACE
    const first = drawnRows()[index] ?? one.id
    let place = heads.get(first)
    if (place === undefined) {
      place = { kind: "head", first }
      heads.set(first, place)
    }
    return place
  }
  /** The range that begins at a row, as its head's own memo reads it. */
  const rangeOf = (first: string): Range | undefined => {
    const keys = drawnRows()
    return ranges().find((one) => keys[one.first] === first)
  }
  /** ONE RANGE, DRAWN — its line and, open, the rows under it. The rows are a
   *  `<For>` over their keys, so one arriving appends rather than rebuilds. */
  const headOf = (first: string) => {
    const range = createMemo(() => rangeOf(first), {
      equals: (one, two) => one === two || (one !== undefined && two !== undefined
        && one.first === two.first && one.last === two.last && one.id === two.id
        && one.said === two.said && one.earlier === two.earlier && one.asking === two.asking),
    })
    return (
      <Show when={range()}>
        {(one) => (
          <>
            <RangeLine range={one()} open={openOf(one())}
              running={() => props.chat.state().status === "thinking" && one().last === facts().length - 1}
              toggle={() => folds.toggleFold(rangeKey(one()))} />
            <Show when={openOf(one())}>
              <For each={rangeKeys(one())}>{(key) => drawRow(key)}</For>
            </Show>
          </>
        )}
      </Show>
    )
  }
  /** WHAT ONE POSITION SHOWS: a row, a range's line, or nothing. Read in one
   *  place so the union is narrowed once, and by a function so neither branch
   *  is built for the other. */
  const viewOf = (at: Place, key: string) =>
    at.kind === "row" ? drawRow(key) : at.kind === "head" ? headOf(at.first) : null

  /** ONE ROW, DRAWN — the same drawing for a row in the column and for one a
   *  range opens, so a folded run and the ordinary transcript cannot drift.
   *  Every rule it needs that a row cannot see for itself (the row above, the
   *  lane, the rail, the speaker's face) is computed here from the LIST. */
  const drawRow = (key: string) => {
    // HELD while it says the same thing (`./held.ts`): a re-shipped row wakes
    // nothing below.
    const entry = holdEntry(props.chat.entry(key))
    /** The row drawn directly ABOVE this one, and the only thing a
     *  lane needs that a row cannot see for itself — which is the
     *  whole reason the lane is decided out here rather than inside
     *  `Entry`.
     *
     *  Its own memo rather than folded into the lane below, and that
     *  is a reactivity decision rather than a stylistic one: what
     *  comes out is the previous ENTRY. Its upserts replace the leaf,
     *  so downstream views compare the particular values they use.
     *  Reading the row list straight into the lane would tie every
     *  lane to the list instead — and a lane is a fresh object every
     *  time it is computed, so one row arriving would re-run the
     *  attribute effects of every row already on screen. */
    const previousKey = previousOf(key)
    const above = createMemo(() => {
      const previous = previousKey()
      return previous === undefined
        ? undefined
        : props.chat.entry(previous)()
    })
    const lane = createMemo(() => laneOf(entry(), above(), titleOf), { equals: (a, b) => a?.parent === b?.parent && a?.label === b?.label })
    /** ... and the live RAIL under this row, whichever of the two it
     *  is: a spawned agent still out, or a background task still
     *  running ({@link ./rail.ts}, which owns the precedence and
     *  carries the words together with the face they belong to).
     *
     *  Its own equality, because the answer is an OBJECT now and a
     *  memo over one stops nothing by default: a row that recomputes
     *  an identical rail would notify the attributes and the words
     *  under it on every frame of that row. */
    const working = createMemo(() => railOf(entry()), { equals: sameRail })
    /** WHOSE FACE GOES OVER THIS ROW, or `null` for one inside a run
     *  ({@link ./speakers.ts}) — the same shape `lane` has, off the
     *  same two entries, and for the same reason: whether a row is the
     *  FIRST of its speaker's is a fact about the row above it.
     *
     *  Its own memo rather than folded into `lane`, though both read
     *  `entry()` and `above()`: what comes out here is a fresh object
     *  whenever it is computed, so joining them would tie the lane's
     *  attributes to this one's re-runs and the other way about. The
     *  AGENT is read off the session rather than off the row, which is
     *  where it lives — through the list's own `agent` memo above, so
     *  a conversation's faced rows share one subscription to a cell
     *  that moves several times a turn rather than taking one each. */
    const speaker = createMemo((): Faced | null => {
      const party = facedAt(entry(), above())
      return party === null ? null : { party, agent: agent() }
    }, { equals: (a, b) => a?.party.of === b?.party.of &&
      (a?.party.of !== "plugin" || b?.party.of === "plugin" && a.party.name === b.party.name) &&
      a?.agent?.id === b?.agent?.id && a?.agent?.name === b?.agent?.name })
    return (
      <Show when={entry()}>
        {(row) => (
          <Row
            entry={row()}
            chat={props.chat}
            lane={lane()}
            rail={working()}
            speaker={speaker()}
          />
        )}
      </Show>
    )
  }

  return (
    <div
      // `min-h-0` is what makes THIS the scroller. `flex-1` with the default
      // `min-height: auto` will not shrink below the content, so a long turn
      // grows the pane instead of overflowing it — and the parent
      // (`./DropTarget.tsx`) becomes the scrollport, carrying the composer
      // away with the rows. A fold's pane is a reading area (`./reading-area.ts`):
      // the scroller and the positioned box its rows are laid out in, and
      // `overscroll-contain` stops a wheel at its end from moving the page.
      // A FOLD caps the window, because a conversation under a row must not
      // push the rest of the outline off the screen; a chat PAGE is the pane,
      // so its transcript takes whatever is left under the bar. And a fold OFF
      // SCREEN is not laid out until it nears the screen: a page with several
      // conversations open under its rows paid for every one of them the
      // moment it was drawn. It keeps the room it last had while skipped.
      style={props.page ? undefined : { "max-height": "24rem", "content-visibility": "auto", "contain-intrinsic-size": "auto 24rem" }}
      class={["min-w-0 px-3 py-2 text-ink", {
        [READING_AREA]: !props.page,
        "min-h-0": previewing() === null,
        "min-h-[7rem]": previewing() !== null,
      }]}
      data-testid={TESTID.chatTranscript}
      ref={pane}
    >
      {/* A wrapper with no styling of its own, purely so there is something
          whose HEIGHT can be observed: the pane's own size never changes, and
          it is the content inside it that grows.

          THE ROWS KNOW THEIR FOLLOWER'S HOLD, for the one press that asks it
          to hold the view still (`./Notice.tsx`). Around this one element and
          not around the rows: a provider resolves its children, and handed the
          list it subscribed to every row's own output. */}
      <HoldProvider value={follower.hold}>
      <div class="min-w-0" ref={content}>
        {/* THE EARLIER MESSAGES, pulled by hand: the rows this view did not
            draw on mount, and below them the rows the server still has
            ({@link ./state.ts}). One press draws the page immediately above
            what is on screen, from this tab if it holds it and from the server
            once it does not, so the conversation grows backwards with no gaps;
            it is drawn only while something is still older, and it stops being
            pressable while a page is in flight. Above the rows because that is
            where older is. */}
        <Show when={earlier() > 0}>
          <div class="flex justify-center py-1">
            <button
              type="button"
              data-testid={TESTID.chatEarlier}
              data-earlier={earlier()}
              data-earlier-unheld={props.chat.earlier()}
              disabled={props.chat.earlierLoading()}
              class={`flex h-8 items-center rounded-control border border-rule px-3 text-label text-muted hover:text-ink disabled:opacity-60 ${TARGET} md:min-h-0`}
              onClick={showEarlier}
            >
              {props.chat.earlierLoading()
                ? "Loading earlier messages…"
                : `Earlier messages (${earlier()})`}
            </button>
          </div>
        </Show>
        {/* THE ROWS WAIT FOR THE RENDERER, once, here. Drawn before the
            markdown chunk has landed, every row is drawn as source, subscribes
            to the arrival, and is drawn again when it lands: a conversation of
            three hundred rows, on screen after a reload or kept in a tab drawn
            ahead of time, is hundreds of subscribers to one signal. The chunk
            is preloaded with the shell (`@olai/markdown-ui`'s `chunk.ts`), so
            the wait is about a frame; a renderer that never comes stops being
            waited for, and the rows are drawn as source. */}
        <Show when={!markdownWaiting()}>
        <For each={drawnRows()}>
          {(key, index) => {
            const place = createMemo(() => placeAt(index()), { equals: samePlace })
            // KEYED, so the child is handed the VALUE and never reads the
            // condition's accessor in its own body — a reactive read Solid's
            // strict mode rightly calls unwatched. The position's values are
            // stable references (`placeAt`), so a row does not remount for a
            // frame that did not move it.
            return <Show when={place()} keyed>{(at) => viewOf(at, key)}</Show>
          }}
        </For>
        </Show>

        <Show when={props.chat.refused()}>
          {(failure) => (
            <div class="mt-2" data-testid={TESTID.chatRefused}>
              <Refusal failure={failure()} />
            </div>
          )}
        </Show>

        <StartFailureNotice state={() => props.chat.state()} where="bound" class="mt-2" />
        <Show when={failedStartOf(props.chat.state()) === null && props.chat.state().trouble}>
          {(trouble) => (
            <p class="mt-2 text-label text-alarm" data-testid={TESTID.chatTrouble}>
              {trouble()}
            </p>
          )}
        </Show>

        {/* THE ID LOOKUP'S OWN BAD NEWS, once for the pane. Which of the
            agent's backticks are nodes is a call now ({@link ./declared.ts}),
            and a call that did not arrive must not read as prose that named
            none of them (an error reaches somebody). The words are
            untouched and every span still says what the agent wrote; what is
            missing is which of them can be pressed.

            HERE rather than under the message, because the CALL is the pane's:
            one question carries the ids of every message on screen, so a line
            per message would put the same sentence under eighty paragraphs of a
            conversation that had just opened. It is not the refusal row above
            either — a refused WRITE is something that did not happen, and this
            is a question about something that did. */}
        <Show when={declaringFailure()}>
          {(why) => (
            <SaidLine
              said={{ tone: "alarm", text: `Some links couldn't be found. ${why()}` }}
              class="m-0 mt-2 text-label"
              testid={TESTID.chatRefsFailure}
            />
          )}
        </Show>

      </div>
      </HoldProvider>
    </div>
  )
}
