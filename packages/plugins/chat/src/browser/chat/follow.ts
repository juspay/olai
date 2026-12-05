/**
 * FOLLOWING THE NEWEST WORDS — the one rule a view of a conversation keeps
 * about its scroll, used by the chat pane (`./Transcript.tsx`) and by the
 * quick send box's two turns (`../agents/say.tsx`). It is handed the scroller,
 * the rows inside it, what grows as words arrive and whether the view is on
 * screen, and it does all the rest itself, in its caller's owner: it listens
 * for the scroller's `scroll`, watches the sizes, binds again when the
 * scroller may have changed, and lets go when the owner is disposed. A host
 * says only what it alone knows: that a person has arrived.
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
import { createEffect, onCleanup, onSettled, untrack } from "solid-js"
import { NEAR } from "./near.ts"

/** What a follower is handed: where the view scrolls, where its rows are,
 *  what grows, and whether it is on screen. */
export interface FollowAt {
  /** The element that scrolls — the pane, or whatever a page scrolls in
   *  (`document.documentElement` for the document itself). Asked again
   *  whenever it may have become another element: when the view comes on
   *  screen, when {@link reflow} moves, and when the window is resized. */
  readonly scroller: () => HTMLElement | undefined
  /** The rows' own box inside it, whose start moves when something ABOVE the
   *  rows grows or shrinks. */
  readonly rows: () => HTMLElement | undefined
  /** What grows as words arrive, watched for its size. A signal where the
   *  host draws it later than itself: the follower binds when it is drawn. */
  readonly content: () => HTMLElement | undefined
  /** Whether the view is on screen; a view that is not moves nothing. */
  readonly shown: () => boolean
  /** Anything else after which the scroller may be another element: the
   *  pane's split, for a chat's page. */
  readonly reflow?: () => unknown
}

export interface Follower {
  /** Whether new words pull the view down with them. */
  readonly following: () => boolean
  /** A person arriving at the conversation — opening it, a press on its
   *  banner: following again, wherever they had scrolled before, and at the
   *  end now if the view is on screen. */
  readonly arrive: () => void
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
  // THE HOST IS READ AS A FACT, never subscribed to: the follower reads it in
  // events, observers and frames, and in an arrival a host announces from
  // inside its own effect, where a tracked read would be a read the effect
  // never sees again.
  const scrollerNow = () => untrack(at.scroller)
  const shownNow = () => untrack(at.shown)
  const startOf = (host: HTMLElement): number => {
    const rows = untrack(at.rows)
    if (rows === undefined || host === rows) return 0
    const top = rows.getBoundingClientRect().top
    return host === document.documentElement ? top + window.scrollY : top - host.getBoundingClientRect().top + host.scrollTop
  }
  const measure = (host: HTMLElement): { readonly above: number; readonly top: number; readonly height: number } => {
    const start = startOf(host)
    const moved = { above: start - seenStart, top: host.scrollTop - seenTop, height: host.scrollHeight - seenHeight }
    seenStart = start
    seenTop = host.scrollTop
    seenHeight = host.scrollHeight
    return moved
  }
  const atEnd = (host: HTMLElement): boolean => host.scrollHeight - host.scrollTop - host.clientHeight < NEAR
  const jump = (on: boolean): void => {
    if (!on) return
    const host = scrollerNow()
    if (host === undefined) return
    host.scrollTop = host.scrollHeight
    assignedTop = host.scrollTop
    measure(host)
  }
  const scrolled = (): void => {
    if (!shownNow()) return
    const host = scrollerNow()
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
    // lowers the top to fit; content still shorter when its `scroll` event
    // runs is the browser's move, and a follow still owed is honoured.
    //
    // TWO LIMITS, chosen. A reader who scrolls up in the very event in which
    // the content got shorter cannot be told from the browser, and is pulled
    // to the end once; their next scroll up is theirs, and stops the follow.
    // And content that got shorter and then, before that event, taller than
    // it was is read as a reader's scroll, and the follow is lost: telling it
    // apart would mean reading the layout on every change while a reply
    // streams, which costs every token a forced layout. No browser case is
    // known to need it; if one is shown, hear that shrink without reading
    // layout.
    if (following && moved.top < 0 && moved.height < 0) {
      jump(true)
      return
    }
    // A READER, then — or one who stopped following and has come back to
    // the very top this last jumped to: either way, at the end is following.
    following = atEnd(host)
  }
  const grown = new ResizeObserver(() => { if (following) jump(shownNow()) })

  // ── BINDING: the listener, the watched sizes, and the frame of coming back.
  //
  // WHILE THE VIEW COMES BACK ON SCREEN a frame passes before it is put back
  // at its end, and a scroll in that frame is the browser's, not a reader's:
  // events are not handed to {@link scrolled} until that frame has run.
  let restoring = true
  const onScroll = (): void => { if (!restoring) scrolled() }
  let listening: Window | HTMLElement | undefined
  const watched = new Set<HTMLElement>()
  /** The scroller, the rows' box and what grows, each watched once; the
   *  scroller's `scroll` heard on the element, or on the window where the
   *  document itself scrolls. Measured, so the next event is compared with
   *  where it stands now. */
  const bind = (): void => {
    const host = scrollerNow()
    const wanted = new Set([host, untrack(at.rows), untrack(at.content)].filter((one): one is HTMLElement => one !== undefined))
    for (const one of watched) if (!wanted.has(one)) { grown.unobserve(one); watched.delete(one) }
    for (const one of wanted) if (!watched.has(one)) { grown.observe(one); watched.add(one) }
    if (host === undefined) return
    measure(host)
    const target = host === document.documentElement ? window : host
    if (listening === target) return
    listening?.removeEventListener("scroll", onScroll)
    listening = target
    target.addEventListener("scroll", onScroll, { passive: true })
  }
  // BOUND, AND AT THE END, ONCE THE VIEW HAS FIRST BEEN DRAWN: what it holds
  // is on the page now, so the first frame lands where the newest words are.
  // Scroll events still wait for the frame of coming back, below.
  onSettled(() => {
    if (!shownNow()) return
    bind()
    if (following) jump(true)
  })
  createEffect(() => [at.shown(), at.reflow?.(), at.content()] as const, ([on]) => {
    restoring = true
    if (!on) return
    const frame = requestAnimationFrame(() => {
      bind()
      if (following) jump(shownNow())
      restoring = false
    })
    return () => { cancelAnimationFrame(frame) }
  })
  // A RESIZED WINDOW can hand a page another scroller, and leaves the bottom
  // where it was while the view's own height moves.
  const resized = (): void => {
    if (!shownNow()) return
    bind()
    if (following) jump(true)
  }
  window.addEventListener("resize", resized)
  onCleanup(() => {
    grown.disconnect()
    listening?.removeEventListener("scroll", onScroll)
    window.removeEventListener("resize", resized)
  })
  return {
    following: () => following,
    arrive: () => { following = true; jump(shownNow()) },
  }
}
