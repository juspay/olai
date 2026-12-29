/**
 * WHAT A GESTURE MEASURES OFF THE PAGE: a drawn row's LINE, and the box a PANE
 * occupies.
 *
 * The second half arrived with the second pane, and the two are one subject
 * because they are the two halves of "which page, and where". They are NOT the
 * same scope, and getting that wrong is the bug this module exists to prevent:
 *
 *   - **the lines are a PAGE's.** A `Row.key` is a chain from the roots of its
 *     page, so it is unique inside one and not across two — "where are the
 *     lines" cannot be asked without saying which page, and the page is the box
 *     it draws its rows in ({@link measureLines} takes it). Scoping to the PANE
 *     instead would be a tighter question answered with a wider one, correct
 *     only while a pane draws exactly one page.
 *   - **the box is a PANE's.** Which COLUMN a pointer is over is a question
 *     about the column, and the answer has to cover the whole of it — the
 *     chrome above the rows included, since a pointer over a pane's filter bar
 *     is over that pane ({@link paneOf} plus {@link measureBox}, read by
 *     `./aim.ts` and by nothing else).
 *
 * Two gestures aim at rows and both begin by asking the page the same question:
 * where are the lines, in coordinates that survive a scroll. Each had its own
 * answer — the same `querySelectorAll`, the same `getBoundingClientRect`, the
 * same `+ scrollX/scrollY` — with the drag owning the attribute name and the
 * sweep importing it from there, which said that measuring a row belongs to
 * dragging one. It does not. It belongs to the ROW: the mark and the branch a
 * row is seen through are `../reach.ts`'s, which an arrival reads too, and the
 * measuring of them for a gesture is here.
 *
 * **THE LINE AND NOT THE ITEM**: an `<li>` in this tree contains every row
 * nested under it, so its box is a subtree's box. Both gestures are about the
 * lines a reader SEES — the gaps between them for a drop, the ones a pull
 * passes over for a sweep — so the mark sits on the row's own line.
 *
 * **DOCUMENT COORDINATES**, for two reasons that arrive together: the answer
 * survives the page scrolling under a live gesture (which the gestures now do
 * on purpose — `../autoscroll.ts`), and the affordances that promise it are
 * positioned absolutely against the page rather than the window. The DOCUMENT
 * is not the only thing that scrolls, though: past the row floor a top-level
 * row's BRANCH scrolls sideways (`@olai/ui-primitives`' `BRANCH_SCROLL`), and
 * a row in it moves with it while the page holds still.
 *
 * **WHAT A PERSON CAN SEE**, so a line in a branch is CLIPPED to the branch's
 * box ({@link clipToBranch}): a row run past the right edge is measured as the
 * part of it on screen, and one scrolled out of sight as a sliver at the edge.
 * The drop line and the sweep's band are drawn from these numbers on the
 * document body, where nothing clips them, so this is the one place that
 * keeps them inside the branch. What a drop's DEPTH is read from is kept
 * beside the clip: where the row STARTS with its branch at rest, the FRAME it
 * is drawn in, and the frame a row under it would be drawn in — which for a
 * section's heading is the branch it heads, and for every other row its own
 * (`./plan.ts` aims and draws each level in the frame of that level).
 *
 * MEASURED WHEN A GESTURE BEGINS, AND AGAIN WHEN A BRANCH SCROLLS UNDER IT.
 * Nothing here is optimistic, so nothing on screen moves while a row is in the
 * air except what a person scrolls — the tree redraws when the file says so.
 * Measuring per `pointermove` would be a forced layout per frame over every
 * row of the tree for an answer that cannot have changed; a branch scrolled
 * sideways is the one thing that does change it, and the gesture that owns
 * the press measures again then (`@olai/web`'s `pointer.ts`, `onScroll`) —
 * when the box that scrolled is one {@link scrollMoves} says moved them.
 */

import { branchHeadedBy, branchOf, ROW_KEY, seenThrough } from "../reach.ts"

/**
 * Did a box scrolling move the lines measured in `page`? When it is inside the
 * page (a branch) or holds it (a pane that scrolls), yes; anything else on the
 * screen that scrolls — a conversation streaming beside the outline, every
 * frame — moved none of them, and measuring again for it would be the
 * per-frame layout the paragraph above rules out. Asked by both gestures, so
 * they cannot disagree about it.
 */
export const scrollMoves = (page: Element, scrolled: Element): boolean =>
  page.contains(scrolled) || scrolled.contains(page)

/** A span across the page, in document coordinates. */
export interface Span {
  readonly left: number
  readonly right: number
}

/**
 * The part of a line a person can see inside its branch's box: cut at either
 * edge, and a sliver AT the edge for a line wholly past it — kept rather than
 * dropped, because a row scrolled out of sight sideways still stands between
 * the rows above and below it, which is what a drop's gaps and a sweep's run
 * are counted in. A line outside any branch (`null`) is not cut: the page
 * clips nothing sideways that a gesture can reach.
 */
export const clipToBranch = (line: Span, branch: Span | null): Span => {
  if (branch === null) return line
  const clamp = (x: number) => Math.min(branch.right, Math.max(branch.left, x))
  return { left: clamp(line.left), right: clamp(line.right) }
}

/**
 * The attribute one PANE wears — its index in the workspace
 * (`../pane/PageView.tsx`).
 *
 * Read here rather than drawn here, and read as a BOUNDARY rather than as a
 * number: what the aim wants is the COLUMN a pointer is in, and the pane's own
 * element is the one box in the tree that means exactly that.
 * `../claims.test.ts` holds the files entitled to spell it.
 */
const PANE = "data-pane"

/**
 * The PANE something is drawn in, as the element to measure a column by.
 *
 * NOT what {@link measureLines} is scoped to — that is the page's own box, and
 * the difference is the header of this file. The document body when there is no
 * pane above it, which is not a fallback anybody relies on (every editable page
 * in this app is drawn inside one) but an answer rather than a `null` every
 * caller would have to answer for.
 */
export const paneOf = (within: Element): Element =>
  within.closest(`[${PANE}]`) ?? document.body

/** How the rows of one BRANCH are seen: how far it is scrolled sideways, and
 *  the left edge of the box it is seen through, in document coordinates —
 *  where a drop line drawn in it is cut. A row on the PAGE has no frame
 *  (`null`): the page neither scrolls sideways nor cuts. */
export interface Frame {
  readonly shift: number
  readonly edge: number
}

/** One drawn row's line, measured. What a gesture needs about a row BEFORE it
 *  needs anything about the node — the drop planner's extra facts ride on top
 *  of this rather than beside it (`./plan.ts`'s `Placed`). */
export interface Line {
  /** `Row.key` — the PLACE, which is what a selection and the caret name.
   *  Unique WITHIN the page it was measured in, and only there. */
  readonly key: string
  readonly top: number
  readonly bottom: number
  /** The line as a person sees it: its edges clipped to its branch's box
   *  ({@link clipToBranch}). What the sweep's band and the drop line are drawn
   *  across. */
  readonly left: number
  readonly right: number
  /** Where the line STARTS with its branch at rest — its own left edge, uncut
   *  and unscrolled. What the indent is read against: every row of a page
   *  agrees about it whichever branch it is in and however far that branch is
   *  scrolled. */
  readonly start: number
  /** The frame the line is drawn in: its branch's, or `null` on the page. */
  readonly frame: Frame | null
  /** The frame a row UNDER this one is drawn in: the branch a section's
   *  heading heads, and otherwise the line's own frame. */
  readonly inner: Frame | null
}

/**
 * Every drawn line of one page, in the order they are drawn.
 *
 * Document order IS drawn order — that is what `querySelectorAll` answers in —
 * which is what lets the sweep's crossed rows be a contiguous run without a
 * second sort, and what lets the drop planner's walk back for an ancestor
 * always find one.
 */
export const measureLines = (root: ParentNode): ReadonlyArray<Line> => {
  const scrollX = window.scrollX
  const scrollY = window.scrollY
  /** Each branch measured once, however many lines it holds or heads. */
  const branches = new Map<Element, { readonly span: Span; readonly frame: Frame }>()
  const measured = (branch: Element) => {
    const known = branches.get(branch)
    if (known !== undefined) return known
    const seen = seenThrough(branch)
    const left = seen.left + scrollX
    const one = { span: { left, right: seen.right + scrollX }, frame: { shift: seen.shift, edge: left } }
    branches.set(branch, one)
    return one
  }
  return [...root.querySelectorAll(`[${ROW_KEY}]`)].flatMap((line): ReadonlyArray<Line> => {
    const key = line.getAttribute(ROW_KEY)
    if (key === null) return []
    const box = line.getBoundingClientRect()
    const holder = branchOf(line)
    const own = holder === null ? null : measured(holder)
    // Only a row on the page can head a branch: a branch is a section's.
    const headed = holder === null ? branchHeadedBy(line) : null
    const drawn = { left: box.left + scrollX, right: box.right + scrollX }
    const frame = own?.frame ?? null
    return [{
      key,
      top: box.top + scrollY,
      bottom: box.bottom + scrollY,
      ...clipToBranch(drawn, own?.span ?? null),
      start: drawn.left + (frame?.shift ?? 0),
      frame,
      inner: headed === null ? frame : measured(headed).frame,
    }]
  })
}

/** A box on the page, in the same coordinates {@link measureLines} answers in.
 *  What the drag needs about a PANE — which one a pointer is over, and where to
 *  draw a refusal that is about the whole of it (`./aim.ts`). */
export interface Box {
  readonly top: number
  readonly left: number
  readonly width: number
  readonly height: number
}

/**
 * Where an element is, clipped to what is ON SCREEN.
 *
 * The clip is the difference between a box and a box worth drawing in. A pane's
 * page is as tall as its outline, which is taller than the window nearly
 * always, so a refusal centred in the raw box would be centred a thousand
 * pixels below the fold — a face nobody sees, which is the failure it exists to
 * prevent. `null` when none of it is on screen at all.
 */
export const measureBox = (element: Element): Box | null => {
  const box = element.getBoundingClientRect()
  const top = Math.max(box.top, 0)
  const bottom = Math.min(box.bottom, document.documentElement.clientHeight)
  if (bottom <= top || box.width <= 0) return null
  return {
    top: top + window.scrollY,
    left: box.left + window.scrollX,
    width: box.width,
    height: bottom - top,
  }
}
