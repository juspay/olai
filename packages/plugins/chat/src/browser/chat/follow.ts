/**
 * FOLLOWING THE NEWEST WORDS — the one rule a view of a conversation keeps
 * about its scroll, used by the chat pane (`./Transcript.tsx`) and by the
 * quick send box's two turns (`../agents/say.tsx`). It is handed the scroller,
 * the rows inside it and whether the view is on screen, and it answers nothing
 * else.
 *
 * It is two questions that were once answered as one:
 *
 *   - **is the reader following?** A decision they make by scrolling, so it is
 *     recorded when they scroll and at no other time. It used to be re-derived
 *     from the scroll position AFTER new content had already been added — by
 *     which point a paragraph taller than the slack had pushed the bottom out
 *     of reach, the answer came back "not following", and the view stopped
 *     following at exactly the moment there was something to follow.
 *   - **has anything arrived?** A `ResizeObserver` on what it is told to
 *     watch, because the thing that grows is not the thing a row list
 *     reports: rows are KEYS, so the list is unchanged while an answer streams
 *     into a row that already exists.
 *
 * Leaving a reader alone when they have scrolled away is the part worth
 * keeping: being yanked to the newest token while reading what the agent did
 * two turns ago is worse than a view that never scrolled at all.
 *
 * ITS OWN JUMP IS NOT THE READER, and a flag around the assignment cannot say
 * so: Chromium dispatches `scroll` asynchronously, at a rendering update, so a
 * boolean held across the write is already false when the handler runs. What
 * it remembers instead is the `scrollTop` it assigned. An event that lands on
 * that value is its jump — or growth that did not move the top — and if a
 * follow is still owed and the view is no longer at the end, the handler
 * jumps again rather than stamping following false. An event that lands
 * somewhere else is the reader.
 */
import { onCleanup } from "solid-js"
import { NEAR } from "./near.ts"

/** What a follower is handed: where the view scrolls, where its rows are,
 *  and whether it is on screen. */
export interface FollowAt {
  /** The element that scrolls — the pane, or whatever a page scrolls in. */
  readonly scroller: () => HTMLElement | undefined
  /** The rows' own box inside it, whose start moves when something ABOVE the
   *  rows grows or shrinks. */
  readonly rows: () => HTMLElement | undefined
  /** Whether the view is on screen; a view that is not moves nothing. */
  readonly shown: () => boolean
}

export interface Follower {
  /** Whether new words pull the view down with them. */
  readonly following: () => boolean
  /** A person arriving at the conversation — opening it, a press on its
   *  banner: following again, wherever they had scrolled before. */
  readonly arrive: () => void
  /** To the end, now, when `on` — read by the caller where it stands. */
  readonly jump: (on: boolean) => void
  /** The scroller's `scroll` event. */
  readonly scrolled: () => void
  /** The geometry moved with no scroll event — content grew, the area
   *  shrank: a follow that is owed is honoured. */
  readonly moved: () => void
  /** A scroller the view has just been handed, measured so the next event
   *  is compared with it. */
  readonly measure: (scroller: HTMLElement) => void
  /** Watch a scroller's size: the area that can shrink. Held until
   *  {@link unwatch} or until the owner is disposed. */
  readonly watch: (element: HTMLElement) => void
  /** Watch the content: its size, and its changes, which is how a shrink
   *  is heard before the browser's `scroll` event for it. */
  readonly watchContent: (element: HTMLElement) => void
  readonly unwatch: (element: HTMLElement) => void
}

export const createFollower = (at: FollowAt): Follower => {
  let following = true
  /** The `scrollTop` last assigned. A later `scroll` event that still sits
   *  here is the jump, not the reader. */
  let assignedTop = Number.NaN
  /** WHERE THE ROWS BEGIN in the scroller's content, and where its scroll
   *  was, as of the last scroll handled or made — so a `scroll` event can be
   *  told from a hand. The browser's scroll anchoring keeps the row under the
   *  reader's eye still while something ABOVE it grows or shrinks, and the
   *  way it does that is by moving `scrollTop` by exactly that much. A
   *  follower who is six pixels short of the end because the head lost six
   *  pixels has not scrolled away. The rows' own start is what moves when the
   *  head does — and only then — so a scroll that equals its move is
   *  anchoring, and any other is a hand. Where the rows are the scroller,
   *  their start is always nought. */
  let seenStart = Number.NaN
  let seenTop = Number.NaN
  /** ...and how tall the content was then, so a fall in the top can be told
   *  to be the browser's ({@link scrolled}). */
  let seenHeight = Number.NaN
  /** Whether the content was seen SHORTER than {@link seenHeight} since the
   *  last look: read when the watched content changes, which is before the
   *  browser's `scroll` event for the same change, so a shrink that more
   *  words have already covered by the time that event runs is still known. */
  let shrunk = false
  const startOf = (host: HTMLElement): number => {
    const rows = at.rows()
    if (rows === undefined || host === rows) return 0
    const top = rows.getBoundingClientRect().top
    return host === document.documentElement ? top + window.scrollY : top - host.getBoundingClientRect().top + host.scrollTop
  }
  const measure = (host: HTMLElement): { readonly above: number; readonly top: number; readonly height: number; readonly shrunk: boolean } => {
    const start = startOf(host)
    const moved = { above: start - seenStart, top: host.scrollTop - seenTop, height: host.scrollHeight - seenHeight, shrunk }
    seenStart = start
    seenTop = host.scrollTop
    seenHeight = host.scrollHeight
    shrunk = false
    return moved
  }
  const atEnd = (host: HTMLElement): boolean => host.scrollHeight - host.scrollTop - host.clientHeight < NEAR
  const jump = (on: boolean): void => {
    if (!on) return
    const host = at.scroller()
    if (host === undefined) return
    host.scrollTop = host.scrollHeight
    assignedTop = host.scrollTop
    measure(host)
  }
  const scrolled = (): void => {
    if (!at.shown()) return
    const host = at.scroller()
    if (host === undefined) return
    const moved = measure(host)
    // Browser anchoring can move the scroll forward before the observer sees
    // new rows. While following, that forward move is not a reader scrolling
    // away — and neither is a move, either way, of exactly what the rows'
    // start moved by. A move that is neither is a hand, and an upward one
    // releases following at once. Within two pixels, not one: `scrollTop` is
    // the browser's rounding of a fractional layout.
    const anchored = moved.above !== 0 && Math.abs(moved.top - moved.above) < 2
    const ours = Number.isFinite(assignedTop) && Math.abs(host.scrollTop - assignedTop) < 1
    if (following && (ours || (Number.isFinite(assignedTop) && (host.scrollTop > assignedTop || anchored)))) {
      // TO THE END EXACTLY, not merely "near enough": a follower left within
      // `NEAR` of the end by an anchoring move has the last line under
      // whatever is pinned below it.
      if (host.scrollTop !== assignedTop) jump(true)
      return
    }
    // A FALL THE BROWSER MADE BECAUSE THE CONTENT GOT SHORTER is not the
    // reader either. Rows leaving the top (the box's oldest turn, a tool's
    // detail folding shut) lower the most the top can be, and the browser
    // lowers the top to fit — and by the time its `scroll` event runs, new
    // words may already have made the content taller, even taller than it was.
    // Content seen shorter since the last look ({@link shrunk}), or shorter
    // still, is the browser's move: a follow still owed is honoured.
    //
    // THE LIMIT, chosen: a reader who scrolls up in the very event in which
    // the content got shorter cannot be told from the browser, and is pulled
    // to the end once. Their next scroll up is theirs, and stops the follow.
    if (following && moved.top < 0 && (moved.height < 0 || moved.shrunk)) {
      jump(true)
      return
    }
    // A READER, then — or one who stopped following and has come back to
    // the very top this last jumped to: either way, at the end is following.
    following = atEnd(host)
  }
  const grown = new ResizeObserver(() => { if (following) jump(at.shown()) })
  // THE SHRINK, HEARD EARLY: a change to the content is delivered at the next
  // microtask, ahead of the rendering update that clamps the top and
  // dispatches `scroll`. The content only, never a scroller (a page's is the
  // whole document), and only while following, the one time a shrink is
  // acted on.
  const contents = new Set<HTMLElement>()
  const changed = new MutationObserver(() => {
    const host = at.scroller()
    if (following && host !== undefined && host.scrollHeight < seenHeight) shrunk = true
  })
  const observeContents = () => {
    changed.disconnect()
    for (const element of contents) changed.observe(element, { childList: true, subtree: true, characterData: true, attributes: true })
  }
  onCleanup(() => { grown.disconnect(); changed.disconnect() })
  return {
    following: () => following,
    arrive: () => { following = true },
    jump,
    scrolled,
    moved: () => { if (following) jump(at.shown()) },
    measure: (host) => { measure(host) },
    watch: (element) => grown.observe(element),
    unwatch: (element) => { grown.unobserve(element); if (contents.delete(element)) observeContents() },
    watchContent: (element) => { grown.observe(element); contents.add(element); observeContents() },
  }
}
