/** What a page keeps clear at its foot: a line of room, the phone's home
 *  indicator, and the thumb bar while the frame draws one
 *  (`--height-bottom-chrome`, published by `../layout/css.ts`).
 *
 *  THE TERMS ARE SPELLED ONCE, in `../all.css`: `--clearance-bars` is the
 *  thumb bar and the home indicator, and `--clearance` is those with the line
 *  of room on top. Both constants here read them, so the page's clearance and
 *  its pinned foot's ({@link FOOT_CLEARANCE}) cannot come to mean two
 *  different sums.
 *
 *  THE LINE OF ROOM IS A VARIABLE because a short screen cannot spare one:
 *  `--room-foot` is that line, and `../all.css` gives it back under 540
 *  pixels of height, where a page with something PINNED at its foot — a chat
 *  page's composer — is spending it out of the only band a person reads. The
 *  other two terms are not negotiable at any height: they are the hardware's
 *  and the frame's own bars, and a page under either of them is a page with
 *  its last line covered. */
export const CLEARANCE = "[--page-foot:var(--clearance)] pb-[var(--page-foot)]"

/** WHAT A PAGE PADS AT ITS FOOT, SAID ONCE ON ITS OWN ELEMENT: {@link
 *  CLEARANCE} declares `--page-foot` as the clearance and pads by it, and a
 *  page whose foot is otherwise — an outline's page keeps `1.5rem` from `md`
 *  — sets the property rather than a padding of its own. A foot pinned inside
 *  the page ({@link FOOT_CLEARANCE}) reaches down through exactly that, so
 *  what the page pads and what its foot reaches through cannot differ. */
export const PAGE_FOOT = "--page-foot"

/** The name of the bars' sum in `../all.css` — the thumb bar while one is
 *  drawn and the home indicator — for a script that measures it: a list hung
 *  above the bars (the chat's `hang.ts`) reads it by this name, not by a copy
 *  of it. */
export const CLEARANCE_BARS = "--clearance-bars"

/** THE CLEARANCE OF A FOOT PINNED TO THE BOTTOM OF ITS PAGE — a chat's
 *  composer, and the box that starts one.
 *
 *  It reaches down THROUGH what its page pads at its foot ({@link PAGE_FOOT};
 *  the negative margin is that padding), so where the foot sits at the end of the page
 *  and where `sticky bottom-0` pins it while the page scrolls are one place:
 *  a foot that stopped one clearance short of the page's bottom slid by that
 *  much over the last stretch of every scroll. Then it pads only what the
 *  bars need: below `md` the thumb bar and the home indicator and no room
 *  (the room was the page's, and under a pinned box it is a band nobody
 *  reads); from `md` the line of room, once. */
export const FOOT_CLEARANCE = "-mb-[var(--page-foot)] pb-[var(--clearance-bars)] md:pb-[var(--clearance)]"

/** ...AND WHAT FOLLOWS A BOX HOLDING SUCH A FOOT starts below all of it. The
 *  reach is a negative margin, and a negative margin pulls up whatever comes
 *  next: another plugin's face drawn at the same page's foot after the chat's
 *  (`outline.page.foot`) slid under the pinned foot by the page's padding,
 *  where nothing in it could be pressed. Worn by the box a pinned foot ends —
 *  the chat's own foot on a node's page — it gives the next thing back the
 *  margin the reach took, so that thing stands where it stood. */
export const AFTER_FOOT = "[&+*]:mt-[var(--page-foot)]"

/** The top of {@link PAGE_INSET} alone, for a page that draws its own centred
 *  column — a plugin's own page: the column keeps its width and its sides, and
 *  its first line starts at the same height as every other page's. One page
 *  wears it today; it stays a constant here rather than a copy in that page
 *  because it IS the inset's top, and the inset is spelled once (below).
 *
 *  NOT the conversation page: its head is pinned and was shortened on
 *  purpose, so it keeps its own top. */
export const PAGE_INSET_TOP = "pt-4 md:pt-8"

/** Where a page's first line starts: ONE INSET FOR EVERY PAGE, so the first
 *  line of an outline, a day, the Agenda, the Trash and a document stand on
 *  the same left edge and the same top. `1rem` all round on a phone; from
 *  `md`, `2.5rem` at the sides and `2rem` on top. The foot is the page's own
 *  ({@link CLEARANCE} and whatever the page adds at `md`). */
export const PAGE_INSET = `px-4 md:px-10 ${PAGE_INSET_TOP}`
