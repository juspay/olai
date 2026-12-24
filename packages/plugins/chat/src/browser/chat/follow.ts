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
 * A HAND THAT MOVES UP LETS GO AT ONCE, whatever the distance. Being "near the
 * end" is how a reader COMES BACK to following ({@link NEAR}), never how one
 * stays: a slow thumb on a phone moves a few pixels an event, and while the
 * first sixty of them still counted as following, every growth, every resize
 * and every sliding browser bar put the reader back at the end before the
 * hand could get away — the flicker a phone showed and a wheel never did.
 *
 * THREE MOVES UP ARE NOT A HAND, and each is told apart by what it leaves:
 *
 *   - **its own jump.** Chromium dispatches `scroll` asynchronously, at a
 *     rendering update, so a flag held around the write is already false when
 *     the handler runs. What it remembers instead is where the view stood once
 *     it had jumped (`measure`), so the event of its own jump finds the top
 *     where it left it.
 *   - **the browser's anchoring**, which keeps the row under the reader's eye
 *     still while something ABOVE it grows or shrinks, by moving the top by
 *     exactly what the rows' start moved.
 *   - **the browser lowering the top because the content got shorter or the
 *     view got taller** — a turn leaving the top, a tool's detail folding
 *     shut, a browser bar sliding away. After such a move the view is still
 *     exactly at its end; after a hand's it is not. (Content that got shorter
 *     is told by its height as well, for the frame where new words made it
 *     taller again before the event ran.)
 *
 * AND NO WRITE AT THE END. A view already at its end, or past it — Safari
 * reports a top past the end while it bounces — is not moved: a write there is
 * at best nothing and at worst a fight with the browser's own bounce.
 *
 * WHETHER IT IS FOLLOWING IS A SIGNAL, for what draws from it — the button
 * back to the newest words (`../agents/Fold.tsx`'s `Latest`). It is written
 * only here, from events and observers, and never from inside a tracked scope.
 */
import { type Accessor, createContext, createEffect, createSignal, onCleanup, onSettled, untrack, useContext } from "solid-js"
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
  /** Whether new words pull the view down with them — a signal, for what is
   *  drawn from it. */
  readonly following: Accessor<boolean>
  /** A person arriving at the conversation — opening it, a press on its
   *  banner or on its way back to the newest words: following again,
   *  wherever they had scrolled before, and at the end now if the view is on
   *  screen. */
  readonly arrive: () => void
  /** A person's own press that is about to make a row taller or shorter where
   *  they are reading it (`./Notice.tsx`). The view is HELD STILL for the one
   *  change of size the press causes, so what grows or shrinks under the press
   *  does not pull the row they pressed up or down. After that change,
   *  following is what the view's place says: at its end, following; short of
   *  it, not, as after a hand's move up. Not for words arriving, nor for the
   *  other folds. */
  readonly hold: () => void
}

/** THE FOLLOWER OF THE ROWS DRAWN UNDER IT, for a row whose own press asks
 *  it to hold the view still ({@link Follower.hold}). Opened by each host that
 *  follows its rows (`./Transcript.tsx`, `../agents/say.tsx`); `null` under one
 *  that does not, where there is nothing to hold. */
const FollowerContext = createContext<Follower | null>(null)
export const FollowerProvider = FollowerContext
export const useFollower = (): Follower | null => useContext(FollowerContext)

export const createFollower = (at: FollowAt): Follower => {
  /** THE ANSWER, as a fact the handlers read and write at once — a signal's
   *  value is only read back after a flush, and an event that set it and a
   *  frame that ran before the flush would disagree — and the signal that
   *  publishes it for what is drawn. Both are written only by {@link follow}. */
  let following = true
  const [published, publish] = createSignal(true)
  const follow = (on: boolean): void => {
    if (following === on) return
    following = on
    publish(on)
  }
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
  /** How far the view's bottom is above the end of what it scrolls: nought at
   *  the end, below nought past it (a bounce). */
  const short = (host: HTMLElement): number => host.scrollHeight - host.scrollTop - host.clientHeight
  /** TO THE END EXACTLY, not merely "near enough": a follower left within
   *  {@link NEAR} of the end has the last line under whatever is pinned below
   *  it. Not written when the view is already there or past it — under a
   *  pixel short is the browser's rounding of a fractional layout. */
  const jump = (on: boolean): void => {
    if (!on) return
    const host = scrollerNow()
    if (host === undefined) return
    if (short(host) >= 1) host.scrollTop = host.scrollHeight
    measure(host)
  }
  /** A PRESS IS HOLDING THE VIEW for the change of size it causes
   *  ({@link Follower.hold}): set by the press, spent by the first change the
   *  observer hears after it. Nothing else reads or writes it. */
  let held = false
  const scrolled = (): void => {
    if (!shownNow()) return
    const host = scrollerNow()
    if (host === undefined) return
    const moved = measure(host)
    // HELD: the browser's own moves while the pressed row changes size are
    // measured and nothing more; the change itself settles it, below.
    if (held) return
    if (!following) {
      // COMING BACK: a move down that lands near the end follows again. Only
      // down — a hand still going up through the last stretch is leaving,
      // whatever the distance.
      if (moved.top > 0 && short(host) < NEAR) follow(true)
      return
    }
    // Within two pixels, not one: `scrollTop` is the browser's rounding of a
    // fractional layout.
    const anchored = moved.above !== 0 && Math.abs(moved.top - moved.above) < 2
    // THE BROWSER LOWERED THE TOP when the view is still at its end after the
    // move, or the content got shorter in it.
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
    const lowered = moved.top < 0 && (short(host) < 1 || moved.height < 0)
    if (moved.top >= 0 || anchored || lowered) {
      // Its own jump, a move down, the browser's anchoring, or the browser
      // lowering the top because there is less to scroll: still following,
      // and put at the end if that left it short.
      jump(true)
      return
    }
    // A HAND, going up: it lets go at once.
    follow(false)
  }
  const grown = new ResizeObserver(() => {
    if (held) {
      // THE PRESSED ROW HAS CHANGED SIZE, and the view stood still for it.
      // Following is now what the view's place says, as it is after any
      // move: at its end, following; short of it, not.
      held = false
      const host = scrollerNow()
      if (host === undefined) return
      measure(host)
      follow(short(host) < 1)
      return
    }
    if (following) jump(shownNow())
  })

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
    following: published,
    arrive: () => { follow(true); jump(shownNow()) },
    hold: () => { held = true },
  }
}
