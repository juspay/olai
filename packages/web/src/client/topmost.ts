/**
 * WHICH PANEL A GESTURE IS FOR: the open ones, in the order they were opened.
 *
 * Two panels can be up at once, and a dismissal has to choose ONE of them.
 * Until this file existed nothing chose. The `•••` menu shuts inside
 * `@kobalte/core`'s `DismissableLayer`, which keeps a stack of open layers and
 * hands a gesture to the last one opened; the panels this client draws itself
 * shut through the same library's primitives reached one level down
 * (`./dismiss.ts`), which know about nothing else on the page. So a menu
 * opened over a popover neither deferred to it nor was deferred to by it, and
 * **an Escape with both up shut both** — which is not two dismissals, it is one
 * keystroke landing twice, and the second panel going with the first is a panel
 * nobody put away.
 *
 * The rule is one sentence: **every open panel takes a ticket, and only the
 * highest ticket answers.** A second Escape then reaches the next one down,
 * which is what a person pressing it twice means by it.
 *
 * ## WHO IS ON IT
 *
 * The header's two popovers, a row's expanded note and the chat's session
 * picker, through `./dismiss.ts` — which takes a ticket for every caller, so a
 * new panel is on the stack by being written the ordinary way. And four others
 * that join here directly, because their gestures are somebody else's:
 *
 *   - the `•••` menu (`menu/Dropdown.tsx`) — Kobalte's `DismissableLayer`,
 *     which has a stack of its own that these panels cannot get onto;
 *   - the ⌘K palette (`palette/Palette.tsx`) and the keyboard-shortcuts sheet
 *     it opens (`palette/Shortcuts.tsx`) — modal `<dialog>`s, so both of their
 *     gestures are the PLATFORM's: a close request reaches the topmost modal
 *     and nothing under it, and a press outside lands on a backdrop the page
 *     cannot see past. These two take a ticket and never read it, which is the
 *     one direction that still needs saying: while a modal is up, the panels
 *     UNDERNEATH ask this stack whether a gesture is theirs, and the answer
 *     has to be no;
 *   - the chat composer (`chat/Composer.tsx`) — the box over the message
 *     input, drawing the agent's commands under a `/` and the directory's
 *     files under an `@`; a capture-phase listener that takes the key before
 *     anything else on the page can see it. The COMPOSER holds it rather than
 *     the list it draws: a take that empties the rows unmounts the list, and a
 *     ticket that went off the page with it left the next key in the same task
 *     to the message instead of to the completion.
 *
 * `claims.test.ts` sweeps that list, in both directions.
 *
 * ## WHERE A LAYER MUST LISTEN, which is the one thing this cannot enforce
 *
 * A layer answers a dismissal from the DOCUMENT or later — never from its own
 * element. The reason is exact: handlers run target-first, so a panel that
 * shuts itself at its own box does it before anything listening on the document
 * has been asked, and the panel UNDER it is then the highest ticket by the time
 * it is. One keystroke, two panels, and the stack is what says so at each
 * listener rather than once for the gesture. That is how ⌘K over an open
 * popover shut both even after the palette had joined this stack: its box
 * answered Escape as well as its window listener did, and the box went first.
 * The fix was to delete the earlier answer, and the rule is written beside each
 * of the four joins above.
 *
 * A layer that stops the event at its own element instead (`date/DatePicker.tsx`,
 * `edges/EdgePanel.tsx`) is the other lawful shape and needs no ticket: nothing
 * below is asked at all, because the event never reaches the document. Those
 * are caret-scoped — a bare key where the caret is, `keys.ts`'s own layer — and
 * they are deliberately not on this stack.
 *
 * ## Why this is ours, when one of the panels is already the library's
 *
 * `layerStack` is not exported from `@kobalte/core` at any subpath. Its only
 * public door is `DismissableLayer`, a COMPONENT that has to wrap the panel
 * element, and no caller here has one to give it (`./dismiss.ts` has that
 * argument in full — a popover hands out refs so its panels stay ordinary
 * markup, and a note runs on every visible ROW). Reaching the module through
 * `@kobalte/core/src/…` would resolve a SECOND copy beside the bundled one,
 * which is two stacks wearing one name and worse than having none. Nothing else
 * in the dependency set ships one either — `@solid-primitives/*` has no layer
 * stack, and this app has no other UI library.
 *
 * So the stack is ours and the menu joins it (`menu/Dropdown.tsx`), which is
 * the whole reason this is a module of its own rather than a few lines inside
 * `./dismiss.ts`: that file is the two GESTURES and what counts as inside them,
 * and the menu needs none of it — its gestures are the library's already. One
 * consumer that wants only this half is what graduated it, which is the same
 * argument `arriving.ts` graduated on one directory along.
 *
 * ## Why a ticket rather than an array the open ones are pushed onto
 *
 * A ticket is the moment a panel opened, so it is taken in the flush that
 * opens the panel — a render effect on `open()`, the one place Solid applies
 * that change — and kept as a plain number. It cannot be a memo: Solid 2 runs
 * a memo nobody draws from when it is READ, so the tickets would follow the
 * order the panels were asked about rather than the order they opened, and the
 * panel asked first would always look oldest.
 *
 * Nothing here thinks about listener ORDER. Every layer asks the question for
 * itself, at its own turn, and exactly one can answer yes — so it does not
 * matter which document listener runs first, which is not a thing this client
 * gets to decide anyway (some of them are Kobalte's).
 *
 * EACH GESTURE IS ANSWERED FROM THE STACK IT FOUND. A key or a press is taken
 * by every layer that listens for it, some at once and some (Kobalte's) in an
 * effect after Solid has applied what the earlier ones wrote — by which time
 * the panel the gesture shut is shut, and the one under it would be topmost
 * and shut too. So the tickets are read as they stood when the gesture began
 * (a capture listener on the window, ahead of every other listener), until
 * the task that carries the gesture is over. One keystroke, one panel.
 *
 * The other stack in this client is `./layer.ts`, and the two are the same
 * order asked about different things: that one is what COVERS what, in pixels,
 * decided by the design and written down as a table; this one is what shuts
 * FIRST, decided by the reader, in the order they opened things.
 */

import { type Accessor, createRenderEffect, onCleanup } from "solid-js"

/**
 * Tickets, handed out in the order panels OPEN. Monotonic and never reused, so
 * "which of these two opened later" is a comparison rather than a search.
 *
 * Module state because the stack is the PAGE's: "what is on top" is one fact
 * about one screen, and a stack per component tree would be several answers to
 * it. Counting starts at 1 so that `0` — what a shut panel holds — is the
 * BOTTOM of the same order rather than a sentinel beside it: a shut panel is
 * below every open one, which is exactly what the comparison below wants it to
 * mean.
 */
let opened = 0

/**
 * What every dismissable is holding right now — its ticket while it is up, `0`
 * while it is not.
 *
 * Registered for the lifetime of the OWNER rather than of the open state,
 * because registering on every open would be a stack that reorders itself under
 * the gesture it is being asked about. What that costs, said plainly because
 * `note/expand.ts` calls this once per visible ROW: on a 140-row outline this
 * is 140 render effects subscribed to 140 `open()` signals and 140 entries in
 * the `Set`, held until the row goes — a third reactive node beside the two
 * effects `./dismiss.ts` already makes per row, and a scan of 140 numbers on
 * each of the two gestures. Both are dwarfed by anything else a row does;
 * neither is nothing.
 */
const layers = new Set<() => number>()

/** The tickets as the gesture under way found them, for as long as the task
 *  that carries it runs; `undefined` between gestures. */
let found: ReadonlyMap<() => number, number> | undefined
let ending: ReturnType<typeof setTimeout> | undefined
const gestureBegins = (): void => {
  found = new Map([...layers].map((layer) => [layer, layer()]))
  clearTimeout(ending)
  ending = setTimeout(() => { found = undefined }, 0)
}
const GESTURES = ["keydown", "pointerdown"] as const
const ticketOf = (layer: () => number): number => found?.get(layer) ?? layer()

/**
 * Whether this panel is the one a dismissal is for: open, and the last one
 * opened that still is.
 *
 * Call it in the owner that holds the panel's state, and ask it from a GESTURE
 * HANDLER. It reads plain tickets, so it is not something to draw from: a
 * dismissal asks once and acts.
 */
export const topmostWhileOpen = (open: Accessor<boolean>): Accessor<boolean> => {
  // Taken on the way up and KEPT until it goes down — `ticket || ++opened`,
  // which is what makes it exactly one ticket per opening: `open` is an
  // accessor the caller derived, so it may re-fire without the answer changing
  // (`chat/NodeSessions.tsx`'s does, when the agent's list arrives), and a panel
  // must not climb the stack because something inside it moved.
  let ticket = 0
  createRenderEffect(() => open(), (up) => {
    ticket = up ? ticket || ++opened : 0
  })
  const held = () => ticket
  // The window listens for the start of a gesture while any layer is drawn,
  // and stops with the last.
  if (layers.size === 0) for (const gesture of GESTURES) window.addEventListener(gesture, gestureBegins, true)
  layers.add(held)
  onCleanup(() => {
    layers.delete(held)
    if (layers.size > 0) return
    for (const gesture of GESTURES) window.removeEventListener(gesture, gestureBegins, true)
    clearTimeout(ending)
    found = undefined
  })

  return () => {
    const mine = ticketOf(held)
    if (mine === 0) return false
    for (const other of layers) if (ticketOf(other) > mine) return false
    return true
  }
}
