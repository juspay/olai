/**
 * The four ways a `contextmenu` reaches the tab and link menus, as they were
 * measured in this suite's Chromium (`./menuKey.ts` holds the reading): only
 * the keyboard's two carry no button, and a Mac's `Ctrl` + click is a pointer's
 * right-click, which must keep the menu's pointer behaviour.
 */
import { expect, test } from "bun:test"

import { contextMenuKey } from "./menuKey.ts"

/** The fields this decision reads, as the event's own. A contextmenu's other
 *  fields say nothing about which gesture raised it. */
const raised = (fields: Readonly<Record<string, unknown>>): MouseEvent => fields as unknown as MouseEvent

test("only the keyboard's contextmenu has no button", () => {
  // Measured: the context-menu key, and Shift+F10, with no pointerdown.
  expect(contextMenuKey(raised({ button: -1, buttons: 0 }))).toBe(true)
  // Measured: the mouse's right-click.
  expect(contextMenuKey(raised({ button: 2, buttons: 2 }))).toBe(false)
  // A Mac's Ctrl + click: a right-click from a pointer, never the key.
  expect(contextMenuKey(raised({ button: 0, buttons: 1, ctrlKey: true }))).toBe(false)
  // A touch press, as the pointerdown before a long press was measured.
  expect(contextMenuKey(raised({ button: 0, buttons: 1 }))).toBe(false)
})
