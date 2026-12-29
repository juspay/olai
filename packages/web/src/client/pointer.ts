/**
 * A POINTER DRAG: from a press, moves until it ends — and nothing about what
 * is being dragged.
 *
 * Two things in this client drag with a pointer, and they have nothing else
 * in common: a panel edge that maps a delta onto a width (`./layout/resize.ts`)
 * and a row that maps a position onto a placement in the outline
 * (`./drag/dragging.ts`). What they SHARE is entirely the plumbing below —
 * window listeners rather than the element's (a pointer that leaves the handle
 * is still dragging it), a teardown that runs on every way a gesture can end,
 * the text-selection guard, and telling a drag from a click. That plumbing was
 * written once for the panel edges and was about to be written a second time,
 * which is the moment it becomes a thing rather than a habit.
 *
 * **The threshold is here rather than at one call site**, and that is the one
 * piece of judgment this module holds: some handles are ONLY handles (a panel
 * edge, where the first pixel is the gesture) and some are also something else
 * (an outline bullet, which is a link to that node's page). Telling those apart
 * is "has the pointer travelled far enough to mean it", which is the same
 * question either way and is answered here so that a caller cannot answer it
 * differently — {@link Gesture.onStart} fires once, when it has.
 *
 * WHY NOT HTML5 DRAG-AND-DROP, for the consumer that could have used it: that
 * API owns the ghost image, keeps its data store protected until the drop, and
 * reports the ELEMENT under the cursor. A width and a placement are both
 * computed from coordinates against boxes this app measured itself, so all
 * three of those are things to work around rather than things to use.
 *
 * WHY NOT A LIBRARY: what is left after the paragraphs above is thirty lines of
 * `addEventListener`, and the SolidJS drag libraries in reach own a sortable
 * LIST — flat, one container, no depth — which neither of these two gestures
 * has.
 *
 * THE PAGE KEEPING UP is here for the same reason the threshold is
 * ({@link Gesture.onPage}): it is a paired obligation — feed it, and stop it on
 * every way a gesture can end — and it was about to be wired identically by the
 * consumers that want it. Opt-in, because the panel edge does not: an edge
 * scrolling the outline behind it would be this used by accident.
 */

import { onSettled } from "solid-js"

import { edgeScrolling } from "./autoscroll.ts"

export interface Gesture {
  /** The pointer has travelled far enough to be a drag rather than a press.
   *  Called at most once, before the first {@link onMove}. */
  readonly onStart?: (event: PointerEvent) => void
  /** The pointer moved. Where it is in the WINDOW, which is what a width is
   *  computed from; a gesture aimed at the page wants {@link onPage} instead. */
  readonly onMove?: (event: PointerEvent) => void
  /**
   * Where the pointer is ON THE PAGE, in document coordinates — and, because
   * asking that is what a gesture aimed at rows does, the page KEEPS UP: held
   * near an edge of the window it scrolls, and this is called again on every
   * frame it moves (`./autoscroll.ts`).
   *
   * It is here rather than in each caller because both gestures that want it
   * were wiring the same two lines, and it is a PAIRED obligation — feed it on
   * every move, and stop it on every way the gesture can end — which is exactly
   * the kind of thing this module took over for the panel edges. Composed here,
   * a caller cannot forget the second half, and the frame loop dies with the
   * gesture rather than with whoever remembered.
   *
   * Absent means the page does not move, which is the right answer for a
   * gesture that is not about the page at all: a panel edge scrolling the
   * outline behind it would be this option used by accident.
   */
  readonly onPage?: (x: number, y: number) => void
  /**
   * A BOX ON THE PAGE SCROLLED under the gesture, and WHICH box — anything but
   * the document, whose scroll {@link onPage} already answers. What it is for
   * is an outline branch scrolled sideways while a row is held over it
   * (`olai-plugin-outlines`' `drag/lines.ts`): the rows moved, the pointer did
   * not, and a gesture that measured them keeps promising the old boxes until
   * it measures again. The box is said because every scroller on the page
   * scrolls through here — a conversation streaming beside the outline scrolls
   * every frame — and only the gesture knows which boxes hold what it measured.
   *
   * THE LISTENER IS THE GESTURE'S, for the reason the pointer's own are: it is
   * removed in the one place every ending goes through — a release, a cancel,
   * `Escape`, and the owner's cleanup through {@link createDrags} — so no
   * ending can leave it behind. One capturing listener on the document,
   * because `scroll` does not bubble and the box that will scroll is not known
   * at the press.
   *
   * READ WHEN THE GESTURE STARTS, not when it is made: it is added once the
   * pointer has travelled past the threshold, because before that nothing has
   * been measured and nothing can be out of date — and a gesture that decides
   * only then what it is (`./lifting.ts`, whose carrier is asked at the start)
   * answers with what it decided. Absent then means nothing is listened for.
   */
  readonly onScroll?: (box: Element) => void
  /** The gesture is over. `null` means it was CANCELLED — the pointer was
   *  taken away rather than released — which is a different answer from "let
   *  go here" and the one a caller must not read as a drop. */
  readonly onEnd: (event: PointerEvent | null) => void
  /** How far the pointer must travel, in pixels, before any of this counts.
   *  `0` (the default) is "immediately", which is what a handle that is only a
   *  handle wants; {@link TRAVEL_PX} is what a handle that is also something
   *  else wants. */
  readonly threshold?: number
}

/**
 * How far a pointer must travel before a press on a handle that is ALSO
 * something else counts as a drag. Four pixels is what a hand resting on a
 * trackpad produces without meaning to.
 *
 * Here rather than at the call sites for the reason the threshold itself is
 * here: two gestures over the outline ask the same question of the same kind of
 * handle — a bullet that is a link, a page that is text — and a number each of
 * them spelled for itself is a number they could answer differently. (A panel
 * edge is the other case, and it wants no threshold at all.)
 */
export const TRAVEL_PX = 4

/**
 * Start listening. Answers with the teardown, for a caller that has to end the
 * gesture itself — a component unmounting mid-drag, a second press arriving
 * before the first was released.
 *
 * It does NOT `preventDefault` the press: whether the default matters is the
 * caller's, and the two consumers disagree. A panel edge suppresses it (the
 * click underneath would toggle something); a bullet must not (a press that
 * turns out to be a click is still the link it always was).
 */
export const drag = (from: PointerEvent, gesture: Gesture): (() => void) => {
  const originX = from.pageX
  const originY = from.pageY
  const threshold = gesture.threshold ?? 0
  let started = false
  let ended = false
  /**
   * The press must not select the text under it while the pointer travels.
   *
   * SAVED AND PUT BACK PER GESTURE, WHICH IS NOT RE-ENTRANT, and that is
   * recorded rather than fixed. Two gestures live at once from different owners
   * — a pen holding a panel edge while a mouse begins a sweep, which is two
   * hands — would nest their save and restore: the inner one saves `none`, the
   * outer one puts back `""` while the inner is still travelling, and the inner
   * one then puts `none` back on the body for good. One gesture per owner is
   * already serialised ({@link createDrags} ends whatever was in flight), so
   * the reachable case is that pair of hands.
   *
   * A counter here would close it, and it is not one line: it is module state,
   * a token per gesture and a release that must be idempotent — machinery no
   * test in this repo can exercise, guarding a case no hand can reach by
   * accident. What makes the leak survivable meanwhile is that this is the only
   * file in the client that touches `body.style.userSelect` (`claims.test.ts`
   * neighbours sweep exactly this kind of monopoly), so the saved value is
   * always `""`: the failure is a stray `user-select: none` until the next
   * reload, never a wrong value put back. Reachable by a real hand, or a second
   * writer of this property, is when it becomes a counter. (Review, 2026-08-14,
   * carrying a shape #159 shipped.)
   */
  const selection = document.body.style.userSelect
  document.body.style.userSelect = "none"
  /** Only for a gesture that asked to follow the page. Nothing is scheduled and
   *  nothing is listened for otherwise. */
  const following = gesture.onPage === undefined
    ? undefined
    : edgeScrolling(gesture.onPage)

  /** What the gesture said, when it started, it listens to — if anything. */
  let listening: ((box: Element) => void) | undefined
  const onScroll = (event: Event) => {
    const box = event.target
    // Any scroll target but the document is an element: the window's own
    // scroll is dispatched to the document.
    if (box !== null && box !== document) listening?.(box as Element)
  }
  const onMove = (event: PointerEvent) => {
    if (!started) {
      if (Math.hypot(event.pageX - originX, event.pageY - originY) < threshold) return
      started = true
      gesture.onStart?.(event)
      listening = gesture.onScroll
      // `true`: heard on the way down, since a box's scroll does not bubble.
      if (listening !== undefined) document.addEventListener("scroll", onScroll, true)
    }
    gesture.onMove?.(event)
    following?.at(event.clientX, event.clientY)
  }

  const end = (event: PointerEvent | null) => {
    if (ended) return
    ended = true
    window.removeEventListener("pointermove", onMove)
    window.removeEventListener("pointerup", onUp)
    window.removeEventListener("pointercancel", onCancel)
    document.removeEventListener("keydown", onKey, true)
    if (listening !== undefined) document.removeEventListener("scroll", onScroll, true)
    document.body.style.userSelect = selection
    following?.stop()
    gesture.onEnd(event)
  }
  const onUp = (event: PointerEvent) => end(event)
  const onCancel = () => end(null)
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return
    event.preventDefault()
    event.stopPropagation()
    end(null)
  }

  window.addEventListener("pointermove", onMove)
  window.addEventListener("pointerup", onUp)
  window.addEventListener("pointercancel", onCancel)
  // Before app popovers answer Escape, but after the window's IME guard.
  document.addEventListener("keydown", onKey, true)
  return () => end(null)
}

/**
 * ONE GESTURE AT A TIME, belonging to whoever made this.
 *
 * {@link drag} answers with its teardown and leaves the caller holding it, and
 * that turned out to be a three-part rule every consumer wrote out for itself:
 * keep the handle, `onCleanup` it, and clear it when the gesture ends. The
 * parts are separable — forget the third and a stale teardown cancels a gesture
 * that already finished — and forgetting the second leaks a window listener set
 * and, now, a frame loop past the page that made them. That is the same shape
 * as {@link Gesture.onPage}, and it belongs in the same place.
 *
 * It cannot be {@link drag}'s own `onCleanup`: a drag begins in an EVENT
 * HANDLER, which in Solid runs under no owner at all, so a cleanup registered
 * there would be registered against nothing. So the owner is captured where
 * there is one — call this in the component that will start the gestures — and
 * spent at the press.
 *
 * ENDED IN THE SETTLED STEP'S UNDO: ending a gesture calls its `onEnd`, and
 * the callers write there (a sweep's band, a carried row's landing, a tab's
 * place). A drag starts from a press, which needs the part on the page, so a
 * part that never settled has no gesture to end.
 *
 * A second press while one is in flight ENDS the first, as a cancellation. Two
 * pointers over one thing is not two gestures.
 */
export interface Drags {
  readonly start: (from: PointerEvent, gesture: Gesture) => void
}

export const createDrags = (): Drags => {
  let inFlight: (() => void) | undefined
  onSettled(() => () => inFlight?.())
  return {
    start: (from, gesture) => {
      inFlight?.()
      inFlight = drag(from, {
        ...gesture,
        // Forwarded rather than copied: it is read when the gesture starts
        // (`Gesture.onScroll`), and a spread reads it now.
        get onScroll() { return gesture.onScroll },
        onEnd: (event) => {
          inFlight = undefined
          gesture.onEnd(event)
        },
      })
    },
  }
}
