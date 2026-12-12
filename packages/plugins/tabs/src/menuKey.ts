/**
 * WAS THIS MENU ASKED FOR BY THE KEYBOARD?
 *
 * A `contextmenu` arrives from the context-menu key as well as from a pointer,
 * and only the first wants the caret on the first entry. The two are told apart
 * by the button the event carries: Chromium makes a keyboard's `contextmenu`
 * with `button` −1 and no `pointerdown` before it, where every pointer gesture
 * carries a real one.
 *
 * MEASURED in this suite's own Chromium, through the e2e harness: the mouse's
 * right-click sends `button` 2 with `buttons` 2; the context-menu key and
 * `Shift` + `F10` send `button` −1 with `buttons` 0; `Ctrl` + click raises no
 * `contextmenu` at all on Linux; a touch long press raised none there either
 * (both were seen only as a `pointerdown`, `button` 0). A Mac's `Ctrl` + click
 * is a right-click and is expected to send `button` 0, which is not this.
 */
export const contextMenuKey = (event: MouseEvent): boolean => event.button === -1
