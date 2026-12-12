/**
 * THE CARET A MENU MUST NOT TAKE: one that is already on an entry. Kobalte's
 * own mount focus puts it there when the primitive opens a menu, and an arrow
 * key can land before the function's second tick; moving it back to the panel
 * would leave that entry highlighted with `Enter` doing nothing.
 *
 * The two timers run as they are taken here — the rule is what this file is
 * about, not the clock — and the DOM is the three fields the rule reads, so no
 * browser is needed.
 */
import { expect, test } from "bun:test"
import { createRoot } from "solid-js"

import { focusMenuAfterMount } from "./menu-focus.ts"

test("a caret already on an entry of the menu is left where it is", () => {
  let focused: string | undefined
  const entry = { isConnected: true, focus: () => { focused = "entry" } }
  const menu = {
    isConnected: true,
    contains: (one: unknown) => one === entry,
    querySelectorAll: () => [] as ReadonlyArray<never>,
    focus: () => { focused = "menu" },
  }
  const globals = globalThis as unknown as { setTimeout: typeof setTimeout; document: Document }
  const realTimer = globals.setTimeout
  const realDocument = globals.document
  // A TICK RUNS AS IT IS TAKEN, so the second one is reached without a wait:
  // what this asserts is the return, not the timing.
  globals.setTimeout = ((run: () => void) => { run(); return 0 }) as unknown as typeof setTimeout
  globals.document = { activeElement: entry } as unknown as Document
  try {
    createRoot((dispose) => {
      focusMenuAfterMount(() => true)(menu as unknown as HTMLElement, "first")
      expect(focused).toBeUndefined()
      dispose()
    })
  } finally {
    globals.setTimeout = realTimer
    globals.document = realDocument
  }
})
