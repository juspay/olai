/**
 * ONE ROW OF THE DIRECTORY COLUMN, as a class — everything about its box,
 * its hover and its current-page wash EXCEPT what colour the words are.
 *
 * It lived in `../Sidebar.tsx` while that file drew every row there was. It
 * moved here when a second one appeared: the inbox, chats and files rows sit
 * in the same column, and a hover or a wash that differed between two of them
 * would be two rows of one list looking like two lists. Here rather than in
 * any of those files for the reason `./Handle.tsx` and `./Rail.tsx` are here —
 * this directory owns the column's own chrome, and no one feature is the
 * natural home for what they share.
 *
 * THE INK IS A SECOND CLASS, {@link ENTRY_INK}, and not part of the shape:
 * the agenda's entry paints its row with the alarm (the journal's
 * `agenda/owed.ts`), and two utilities setting one property are settled by
 * the order Tailwind emitted its rules in rather than by the order they were
 * written — so a row that wants its own colour may not be handed ours as
 * well. A caller writes `${ENTRY_SHAPE} ${ENTRY_INK}` for the ordinary row,
 * or `${ENTRY_SHAPE}` and its own ink instead; never both. The ordinary row
 * is ink at near strength on the desk; the alarm names its own; a door onto
 * a page of the app's own wears {@link QUIET_INK}. The ground is not in the
 * quarrel — a hover wash and a current-page wash are the shape's, and every
 * row wears the same ones. The trap `../calendar/Day.tsx` composes
 * per-property to avoid.
 *
 * THE CURRENT-PAGE ROW IS A WASH OF INK, not of the accent. On one surface
 * the accent is spent on what a reader can press next — a link, the focus
 * ring, the current room word — and a row of the directory that wore it would
 * be the loudest thing in a column whose job is to be quiet. A wash of the
 * row's own ink, a step up from the hover, says "you are here" the way a
 * finder does; the weight says it again for a reader who cannot see the wash.
 * 28px tall beside a pointer, which is a column of names and not a list of
 * buttons; the 44px finger target below md is `touch.ts`'s rule.
 */

import { SHOWN_WITHOUT_HOVER, TARGET } from "@olai/ui-primitives/touch.ts"

export const ENTRY_SHAPE =
  `flex min-w-0 ${TARGET} items-center rounded-control px-2 py-1 text-body leading-snug ` +
  "no-underline hover:bg-ink/5 aria-[current=page]:bg-ink/8 " +
  "aria-[current=page]:font-medium md:min-h-7 md:py-0.5"

/** WHAT COLOUR AN ORDINARY ROW'S WORDS ARE, at rest, under the pointer and on
 *  the page it opens — the three together, because a row that takes one of
 *  them takes all three: a row painted the alarm stays the alarm while the
 *  pointer is on it. Compose it with {@link ENTRY_SHAPE} unless the row has a
 *  colour of its own to name. */
export const ENTRY_INK = "text-ink/85 hover:text-ink aria-[current=page]:text-ink"

/** THE QUIET DOOR'S INK: muted at rest, the row's full ink under the pointer
 *  and on the page it opens. Trash, a vault's door and chat's asleep line are
 *  not files or chats of the reader's own, and the muted word says so without
 *  a second list's worth of chrome — but a door being pressed or stood on is
 *  as present as any other row, so the hover and the current-page ink are the
 *  ordinary ones. Composes with {@link ENTRY_SHAPE} in place of
 *  {@link ENTRY_INK}, never beside it. */
export const QUIET_INK = "text-muted hover:text-ink aria-[current=page]:text-ink"

/** The space between the things ON a row — a glyph, a name, and whatever the
 *  row has to say after it.
 *
 *  ONE gap for every kind of row, spelled once, because the rows agreeing is a
 *  promise and not a coincidence: a folder's name, a file's name and a chat's
 *  name are read as one column of names, and a row that took a different gap
 *  would put its names a couple of pixels off every other one's for as long as
 *  nobody looked. Named for the same reason `../touch.ts` names the tree's
 *  `GUTTER_GAP` rather than repeating it down the row: a gap that is written
 *  twice is a rule, and a rule is what nothing enforces. */
export const ROW_GAP = "gap-1.5"

/**
 * ONE REGION of the directory column, and the label over it.
 *
 * The column below the month was one undifferentiated run of rows — the tree,
 * the two ways to make a file, and the Trash all drawn as the same entry, one
 * after another (human, 2026-08-19, on a screenshot: *why does the
 * sidebar look like mush?*). Each of those is a different KIND of thing: what
 * needs a reader, what the directory holds, what makes a new one, and the way
 * out. The glyph on a row says what one row IS; it cannot say where one list
 * ends.
 *
 * WHAT SAYS WHERE ONE LIST ENDS is space and a label, not a rule. The first
 * drawing used a hairline (`border-t`) over every region as well; the 2026-09
 * simplification (an Apple-like quiet list, owner's mockup) dropped it — a
 * rule over every group is five lines drawn across the column for what a gap
 * already says — and kept the label, the quiet uppercase one this app groups
 * lists with elsewhere (`../palette/Shortcuts.tsx` over each group of keys,
 * `../chat/CompletionMenu.tsx` over each kind of completion).
 *
 * The label is MUTED and small, because it is chrome rather than content:
 * these are names for lists that already say what they hold.
 */
export const REGION = "mt-4"

/**
 * WHAT IT MAY NOT COST is the tree's place on a short screen, and that is a
 * promise with a test behind it: the column is sticky and exactly one screen
 * tall, and `packages/plugins/sidebar/e2e/features/the_sidebar_sticks.feature`
 * holds that the FILE TREE still reaches the visible strip at the bottom of a
 * long page — it is what a reader came back to the column for. The month used
 * to be ~240px of the 328px the column has on a 400px window; it is one row
 * now until a reader opens it (journal's `Today` row), which is what paid for
 * the gap above each region. A reader who keeps the month open is back on the
 * old budget, so the gap stays one step and not two.
 */

/** …and the words over it. `px-2` so the label sits on the same left edge as
 *  the rows under it — an entry's own padding — rather than hanging a couple of
 *  pixels outside the column of names ({@link ENTRY_SHAPE}).
 *
 *  ONE TREATMENT FOR EVERY HEADING IN THE COLUMN — Needs you, Files, Chats —
 *  and it is the quiet uppercase label named above: two heading
 *  voices in one list read as two lists. Small,
 *  spaced capitals in the muted ink: chrome, not content. The words stay
 *  written in the plugin's own case; `uppercase` is paint, so a screen reader
 *  and a `getByRole` name still read "Chats". */
export const REGION_LABEL =
  "m-0 px-2 font-sans text-caption font-semibold uppercase tracking-[0.08em] text-muted"

/**
 * A HEADING THAT CARRIES ITS OWN ACTION — the `+` beside Files, Chats and
 * Plugins. The label and the button share one line, the button at the right
 * edge where a row's count sits, so the column keeps one left edge of names.
 *
 * Whose the action is stays the heading's owner's: this is paint only, the way
 * {@link ENTRY_SHAPE} is. Chat draws its `+` over its own engine menu, files
 * over its own new-file menu; nothing here knows either.
 */
export const REGION_HEAD = "mb-1 flex min-h-7 items-center justify-between gap-2"

/** THE COLUMN, as the group its controls reveal themselves on: the sidebar's
 *  own box wears it, and {@link HEAD_ACTION} reads it. */
export const COLUMN = "group/column"

/** QUIET AT REST: a control that is not drawn until it is wanted — drawn while
 *  the keyboard is on it, and always on a screen with no hover to make the
 *  offer with ({@link SHOWN_WITHOUT_HOVER}). The pointer half is the caller's
 *  `group-hover/<group>:opacity-100`, written out where it is used because
 *  Tailwind finds a class only where it is spelled whole. Opacity and not
 *  `hidden`, so the control stays in the tab order and keeps its place. */
export const QUIET_AT_REST = `opacity-0 focus-visible:opacity-100 ${SHOWN_WITHOUT_HOVER}`

/** The `+` itself, and the chevrons beside the column's doors: a quiet square
 *  that is a full finger's box below `md` (`@olai/ui-primitives/touch.ts`) and
 *  a 1.5rem one beside a pointer. It is a real `<button>`, so Tab reaches it
 *  and Enter/Space press it.
 *
 *  {@link QUIET_AT_REST}, drawn too while the pointer is in the column
 *  ({@link COLUMN}) and while what it opens is open (`aria-expanded`). At rest
 *  the column is names and counts. */
export const HEAD_ACTION =
  "inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-control " +
  "border-0 bg-transparent text-muted hover:bg-ink/5 hover:text-ink " +
  `${QUIET_AT_REST} group-hover/column:opacity-100 aria-expanded:opacity-100 ` +
  "disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent " +
  "aria-expanded:bg-ink/8 aria-expanded:text-ink md:min-h-6 md:min-w-6"
