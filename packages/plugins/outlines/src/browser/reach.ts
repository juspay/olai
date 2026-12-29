/**
 * HOW A ROW IS REACHED ON SCREEN: the mark on a row's LINE, the BRANCH a row
 * may be seen through, and bringing the start of a row into view inside it.
 *
 * One subject, read by two: a gesture measures lines and clips them to the
 * branch they are seen through (`./drag/lines.ts`), and an arrival — the caret
 * landing in a row, navigation revealing one — scrolls that branch to show
 * where the row starts (`./focus.ts`). Both used to spell the branch's box for
 * themselves, and arriving at a row imported its attribute names from the
 * drag; the mark and the box are the row's, and they live here.
 *
 * **THE LINE AND NOT THE ITEM**: an `<li>` in this tree contains every row
 * nested under it, so its box is a subtree's box. What a reader sees, and what
 * a gesture and an arrival are about, is the row's own line (`./Tree.tsx`).
 *
 * **THE BRANCH** is the list under a TOP-LEVEL row, the one thing below the
 * page that scrolls sideways (`@olai/ui-primitives`' `BRANCH_SCROLL`). A row
 * is IN the branch of its section, and a section's heading HEADS one; a row
 * outside every branch is the page's, and the page clips nothing sideways
 * that a person can reach.
 */

/** The attribute a row's LINE carries so a gesture or an arrival can find it.
 *  `./Tree.tsx` writes it as a literal, and `@olai/web`'s
 *  `client/claims.test.ts` holds the two files entitled to spell it. */
export const ROW_KEY = "data-row-key"

/** The attribute a section's BRANCH wears — the child list that scrolls
 *  sideways. Written as a literal by `./Tree.tsx` for the reason
 *  {@link ROW_KEY} is, and held to these two files the same way. */
export const BRANCH = "data-branch"

/** The branch something is drawn IN, or `null` when it is the page's. */
export const branchOf = (element: Element): Element | null => element.closest(`[${BRANCH}]`)

/** The branch a row's line HEADS: a section's own child list, when it has one
 *  drawn. A row's item holds its line and, beside it, the list of its
 *  children (`./Tree.tsx`), so it is that item's own list and no deeper one. */
export const branchHeadedBy = (line: Element): Element | null =>
  line.closest("li")?.querySelector(`:scope > [${BRANCH}]`) ?? null

/** A branch as a person sees it, in the VIEWPORT: the box it is seen through
 *  — inside its borders, and not under its scrollbar — and how far it is
 *  scrolled sideways. */
export interface Seen {
  readonly left: number
  readonly right: number
  readonly shift: number
}

export const seenThrough = (branch: Element): Seen => {
  const left = branch.getBoundingClientRect().left + branch.clientLeft
  return { left, right: left + branch.clientWidth, shift: branch.scrollLeft }
}

/**
 * Does the branch show where this line STARTS, with the room a row has at rest
 * beside it?
 *
 * The room is the branch's scroll padding, which is where it is said
 * (`BRANCH_SCROLL`'s `scroll-pl-*`, the indent's own padding): a start inside
 * it is a start whose ring is cut, or one sitting on the rail, and that is not
 * a row brought into view.
 */
const showsStart = (branch: Element, line: Element): boolean => {
  const seen = seenThrough(branch)
  const room = Number.parseFloat(getComputedStyle(branch).scrollPaddingLeft) || 0
  const start = line.getBoundingClientRect().left
  // Half a pixel: a row put at rest by the browser stands on a fraction.
  return start >= seen.left + room - 0.5 && start < seen.right
}

/**
 * Which way an arrival brings a line in SIDEWAYS, for `scrollIntoView`'s
 * `inline`. `start` when the branch does not show where the row starts, so the
 * browser puts the start at the room a row has at rest — a first-level row
 * puts the branch back at rest. `nearest` otherwise: a row whose start shows is
 * not moved to the left for its own sake.
 */
export const sidewaysTo = (line: Element): ScrollLogicalPosition => {
  const branch = branchOf(line)
  return branch === null || showsStart(branch, line) ? "nearest" : "start"
}

/**
 * THE CARET ARRIVING IN A ROW BRINGS THE ROW'S START INTO VIEW SIDEWAYS, in a
 * branch scrolled past it.
 *
 * The browser's own focus scroll does not: it scrolls as little as it can, and
 * a row's line is as wide as the branch shows, so a line cut on the left was
 * "in view" enough and nothing moved — a click on what showed of a row, or ↓
 * onto one, left its bullet and the start of its words out of sight. At once,
 * because it follows a caret, which arrives at once; up and down only as far
 * as the page has to. A row whose start the branch already shows is left
 * exactly where it is, and a row in no branch is the page's. `within` is
 * anything on the row's line — the field the caret went into.
 */
export const bringStartIntoView = (within: Element): void => {
  const line = within.closest(`[${ROW_KEY}]`) ?? within
  if (sidewaysTo(line) !== "start") return
  line.scrollIntoView({ inline: "start", block: "nearest", behavior: "instant" })
}
