/**
 * THE PALETTE BOX'S TWO HEIGHT RULES, as the classes that carry them: how tall
 * the box may be (`./Palette.tsx`'s dialog), and how a list in it takes its
 * room (the root list there, and a level's two lists in `./LevelView.tsx`).
 * Written once, so no list can be left on the old rule.
 */

/** THE BOX'S HEIGHT ON A DESKTOP: no taller than the window under its top,
 *  nor than 27.25rem, the height the box had before its body was handed the
 *  room left — 490 px at olai's default text size, whose root is 18 px
 *  (`@olai/appearance`'s `sizes.ts`) — so a long body scrolls inside a box of
 *  the size people knew instead of reaching for the window's foot. In `rem`,
 *  it grows and shrinks with the text size as the rest of the box does. A
 *  phone's sheet is pinned top and bottom and has no cap. */
export const BOX_HEIGHT = "md:max-h-[min(27.25rem,calc(100dvh-min(20vh,8rem)-0.75rem))]"

/** A LIST IN THE BOX GIVES WAY. It scrolls inside its own room, never
 *  sideways. On a desktop it stands at most 18rem and SHRINKS below that when
 *  the box has less room (`md:flex-initial`, never `flex-none`): the box is
 *  capped and scrolls nothing itself, so a list that would not give way pushed
 *  a refusal, a said line or a search error out of the bottom of the box. On a
 *  phone it fills the sheet. */
export const LIST_ROOM = "m-0 min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-1 md:max-h-72 md:flex-initial"
