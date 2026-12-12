/**
 * WHERE THE CARET GOES WHEN A MENU OPENS, in one place for every menu.
 *
 * It was written by hand in each menu's content `ref`, and each spelling knew
 * the same thing about Kobalte's timing — so the knowledge lived in as many
 * files as there were menus, and a menu that forgot it opened with the caret
 * on nothing. A seventh menu cannot skip this file: `claims.test.ts` sweeps
 * every file that draws a Kobalte menu content.
 *
 * The caller says how the menu was opened ({@link MenuOpening}), because that
 * is the one fact the function cannot read off the page: a pointer leaves the
 * caret on the panel, where the press put it, and a key puts it on the first
 * or the last entry — the entry the key asked for. A retained panel hands
 * back the entry it held (`held`), so a pane coming back to the front keeps
 * the caret where the reader left it rather than at the top of the list.
 *
 * TWO TICKS, and that is the whole of the ordering. Kobalte's list focuses
 * ITSELF — the panel, not an entry — from a `setTimeout(…, 0)` taken when the
 * content shell mounts, whenever its own selection manager has no focused key;
 * a shell rebuilt around RETAINED items has exactly that, because the items
 * kept their first manager and the new shell's is empty. The ref this returns
 * runs before that timer is even taken, so one tick put the caret on the entry
 * and the list took it straight back onto the panel — which is what a retained
 * lane coming back to the front did (`retained.feature:215`). A timer taken
 * from inside the first tick is taken after Kobalte's, so it runs after it,
 * and the caret this decides on is the one that stays.
 *
 * Made in the menu's body, so a pending focus is cancelled when the menu's
 * owner goes. A panel that has left the document by the next tick, or a pane
 * that has stopped being the shown one, is not focused.
 */
import { onCleanup } from "solid-js"

import { menuEntry } from "@olai/ui-primitives/menu.ts"

/**
 * HOW A MENU WAS OPENED: by a pointer, or by a key that opens it at its first
 * entry or at its last. One value, because the caret's way in and its way
 * home are both read from it; the outline's door keeps it WITH the open state
 * (`packages/plugins/outlines/src/browser/menu/door.ts`), and every menu hands
 * it to {@link focusMenuAfterMount}.
 */
export type MenuOpening = "pointer" | "first" | "last"

/** The opening a key asks for, or `undefined` for a key that opens nothing:
 *  the arrows open at the end they point to, and `Enter` or `Space` at the
 *  first entry. Shared by both spellings of a row's `•••` — the button before
 *  the primitive is mounted (`Dots.tsx`) and its trigger after — so a key
 *  cannot mean one thing in one and another in the other. */
export const openingOfKey = (key: string): MenuOpening | undefined =>
  key === "ArrowUp" ? "last"
    : key === "ArrowDown" || key === "Enter" || key === " " ? "first"
    : undefined

/** The opening a PRESS asks for: a click no pointer made (`detail` 0 — an
 *  assistive activation, or a button pressed from the keyboard) is the
 *  keyboard's and wants the first entry; anything a pointer made leaves the
 *  caret on the panel where the press put it. Six buttons in three plugins
 *  were spelling this one fact; it lives here. */
export const openingOfPress = (event: MouseEvent): MenuOpening =>
  event.detail === 0 ? "first" : "pointer"

export function focusMenuAfterMount(shown: () => boolean) {
  let timer: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => clearTimeout(timer))
  return (element: HTMLElement, opening: MenuOpening, held?: HTMLElement): void => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      timer = setTimeout(() => {
        if (!shown() || !element.isConnected) return
        if (held?.isConnected) {
          held.focus({ preventScroll: true })
          return
        }
        // A caret already on an ENTRY is the reader's: Kobalte's own mount
        // focus puts it there when the primitive opened the menu, and an arrow
        // key can land before the second tick. Moving it back to the panel
        // would leave that entry highlighted with `Enter` doing nothing.
        const active = document.activeElement
        if (active !== element && element.contains(active)) return
        if (opening === "pointer") {
          element.focus({ preventScroll: true })
          return
        }
        ;(menuEntry(element, opening) ?? element).focus({ preventScroll: true })
      }, 0)
    }, 0)
  }
}
