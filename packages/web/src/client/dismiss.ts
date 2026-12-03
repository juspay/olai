/**
 * The two gestures that shut a panel: a pointer down outside it, and Escape.
 *
 * Every dismissable surface in this client had its own copy of them — the two
 * header popovers through `./popover.ts`, a row's expanded note through
 * `./note/expand.ts`, and the `•••` menu, which had a fourth. They agreed about
 * almost everything and drifted where they did not: one grew Escape, one never
 * had it, and one got its click-away wrong in a way nothing could see. That is
 * the argument for one spelling of it. The fifth caller is the chat's two
 * inline pickers, through one receptacle of their own (`./inlinePicker.ts`) —
 * and the first of them is the odd one in this list: it had no copy, because it
 * answered neither gesture at all.
 *
 * WHICH panel a gesture is for, when more than one is up, is `./topmost.ts` —
 * one stack, and only the last thing opened answers. Every caller here is on it
 * because {@link dismissOn} puts it there, and the panels whose gestures are
 * somebody else's (the `•••` menu's are Kobalte's, the ⌘K palette's and the
 * shortcuts sheet's are the PLATFORM's, the chat composer's completion takes
 * keys in the capture phase) join that same stack directly. That file lists
 * them, and holds the one rule none of this can enforce: a layer answers a
 * dismissal from the DOCUMENT or later, never from its own box.
 *
 * ## Which is the platform's, and the one half of it that is not
 *
 * The two modals (`palette/Palette.tsx`, `palette/Shortcuts.tsx`) are native
 * `<dialog>`s opened with `showModal()`, so both of their gestures come with
 * the element: Escape is a close request offered to the topmost modal and to
 * nothing under it, and a press outside lands on a backdrop the rest of the
 * page cannot see past. The one piece missing is WHICH of those backdrop
 * presses closes anything — {@link lightDismiss} below — because the attribute
 * that says so is not everywhere yet.
 *
 * ## Which is Kobalte's, and which is this file's
 *
 * The `•••` menu is a `@kobalte/core` `DropdownMenu` (`menu/Dropdown.tsx`), and
 * it shuts by that library's own layer. The panels that are NOT primitives shut
 * by the two listeners below, which keep the rules that layer keeps:
 *
 *   - a press outside is `pointerdown` in the CAPTURE phase on the document,
 *     so a press that also navigates still shuts this first, and a trigger's
 *     own click cannot race a bubble-phase listener;
 *   - it is listened for from a tick after the panel opens, so the press that
 *     opened it is not also the press that shuts it;
 *   - a TOUCH is answered on the `click` that follows it — which is the one
 *     thing every copy here got wrong by never considering it.
 *
 * They were Kobalte's two gesture primitives, reached one layer down, until
 * the library stopped offering them (`@kobalte/core` 2 exports neither), so the
 * rules are spelled here. Nothing of `@kobalte/core` is left on the first-paint
 * chunk: `DropdownMenu` is fetched when a row is first asked for its menu
 * (`menu/chunk.ts`).
 *
 * **Why not Kobalte's `DismissableLayer`**, which is the same two gestures
 * already composed AND the stack `./topmost.ts` had to rebuild: it is a
 * COMPONENT that has to wrap the panel element, and no caller has one to give
 * it. `./popover.ts` is a factory that hands out refs precisely so the two
 * panels it serves stay ordinary markup, and `./note/expand.ts` runs on every
 * visible ROW — a layer that registers on mount, with no way to sit out while
 * the note is shut, would put one on the stack per row of the outline. An
 * accessor that says whether the panel is open is the shape these callers
 * need, and it is the shape the stack takes for the same reason: a layer is a
 * panel that is OPEN, never a component that exists.
 *
 * What this does NOT own is what "shut" MEANS — whether the trigger toggles
 * instead, whether anything is remembered. That is the caller's, because it
 * differs at every site. WHERE THE CARET GOES it does own, and that is a
 * correction rather than the original boundary: it was left to the caller when
 * there was one caller with a trigger, and the moment there were two the rule
 * ("back to the control that opened it, for the gesture a keyboard can make")
 * was written out twice, word for word. It is mechanical here — a panel with no
 * trigger has nowhere to put it back, so nothing is put back — which is why it
 * costs no flag.
 */

import { createEffect, onCleanup, type Accessor } from "solid-js"

import { topmostWhileOpen } from "./topmost.ts"

export interface Dismissable {
  /** Whether the panel is up. Nothing is listened for while it is not — a shut
   *  panel is not two document listeners for nothing. */
  readonly open: Accessor<boolean>
  /** What counts as INSIDE: a pointer down in here is not a pointer down
   *  outside. The panel, for a panel; the note control, for a note that opens
   *  in place. */
  readonly root: Accessor<HTMLElement | undefined>
  /**
   * The control that opens it, when there is one — which is TWO things, and
   * they are two readings of the same fact.
   *
   * It is not OUTSIDE, which is what a portal makes of every trigger: a
   * portalled panel is not a descendant of its trigger, so a click-away that
   * knows only the panel reads a press of the trigger as a press outside — and
   * since the trigger's own click then reopens what the pointerdown just shut,
   * pressing it a second time does nothing at all.
   *
   * And it is where the CARET goes back to when a KEY shut the panel. Somebody
   * who opened one, tabbed into it and pressed Escape would otherwise land on
   * `<body>`, which is nowhere and the whole page to walk down again. A pointer
   * gets nothing back: it put the caret where it landed and that is where the
   * reader now is, so taking it away would be this panel overruling a press it
   * has nothing to do with.
   *
   * A panel laid out inside its trigger's own root (a row's note) has one root
   * and no control of its own, and leaves this out — which is also what makes
   * the caret rule mechanical rather than a flag: there is nowhere to put it
   * back, so nothing is put back.
   */
  readonly trigger?: Accessor<HTMLElement | undefined>
  /** Shut it. Only that: where the caret goes is above, and everything else a
   *  close MEANS — whether anything is remembered, whether the trigger toggles
   *  instead — is the caller's, because it differs at every site. */
  readonly dismiss: () => void
}

/**
 * Wire the two gestures for as long as `open()` says the panel is up, and put
 * the panel on the stack while it is.
 *
 * Call it in the owner that holds the panel's state — it is a Solid primitive,
 * so the listeners are disposed with that owner as well as with the panel.
 */
export const dismissOn = (on: Dismissable): void => {
  const shut = () => !on.open()
  const topmost = topmostWhileOpen(on.open)

  listenForPressOutside({
    shut,
    root: on.root,
    // The trigger counts as inside, and only ever the trigger.
    exclude: (element) => on.trigger?.()?.contains(element) === true,
    // Outside THIS panel, and outside everything over it: a press that shut
    // the menu above is not also a press that shuts this. The caret stays
    // where the press put it (see `trigger`).
    pressed: () => {
      if (topmost()) on.dismiss()
    },
  })

  listenForEscape(shut, (event) => {
    if (!topmost()) return
    // The key is SPENT on the panel that shut. Nothing in this client reads
    // `defaultPrevented` off a keystroke, so this is about the browser's own
    // default rather than about the rest of the app: the editors and the
    // palette match on `event.key` and go on seeing it.
    event.preventDefault()
    on.dismiss()
    // AFTER it is gone, and only for the key: until the panel is shut the
    // caret is still on something on its way out.
    on.trigger?.()?.focus()
  })
}

/**
 * A POINTER DOWN OUTSIDE `root`, while `shut()` is false, by the three rules
 * in this file's header. Outside means: an element still in the document, not
 * in `root`, and not one `exclude` claims. With no root there is no outside.
 */
const listenForPressOutside = (on: {
  readonly shut: () => boolean
  readonly root: Accessor<HTMLElement | undefined>
  readonly exclude: (element: Element) => boolean
  readonly pressed: () => void
}): void => {
  createEffect(
    () => on.shut(),
    (shut) => {
      if (shut) return
      /** The answer a touch is waiting on, for the `click` that follows it. */
      let touched = (): void => {}
      const down = (event: PointerEvent): void => {
        const answer = (): void => {
          const root = on.root()
          const target = event.target
          if (root !== undefined && target instanceof Element && document.contains(target)
            && !root.contains(target) && !on.exclude(target)) on.pressed()
        }
        if (event.pointerType !== "touch") return answer()
        document.removeEventListener("click", touched)
        touched = answer
        document.addEventListener("click", touched, { once: true })
      }
      const armed = setTimeout(() => document.addEventListener("pointerdown", down, true), 0)
      return () => {
        clearTimeout(armed)
        document.removeEventListener("click", touched)
        document.removeEventListener("pointerdown", down, true)
      }
    },
    // NAMED: these roots are the caller's, and a diagnostic about one would
    // otherwise say "effect" and leave the reader to guess which gesture.
    { name: "dismiss.pressOutside" },
  )
}

/** Escape, anywhere on the document, while `shut()` is false. */
const listenForEscape = (shut: () => boolean, pressed: (event: KeyboardEvent) => void): void => {
  createEffect(
    () => shut(),
    (closed) => {
      if (closed) return
      const key = (event: KeyboardEvent): void => {
        if (event.key === "Escape") pressed(event)
      }
      document.addEventListener("keydown", key)
      return () => document.removeEventListener("keydown", key)
    },
    { name: "dismiss.escape" },
  )
}

/**
 * A PRESS OUTSIDE PUTS A MODAL AWAY — the third gesture, for the one kind of
 * panel the two above cannot serve.
 *
 * A modal `<dialog>` needs none of `dismissOn`: nothing under it can be
 * pressed at all, so "outside" is not a question about the page, and Escape
 * reaches it as a close request without a listener. What the platform does not
 * yet agree on is whether a press on the BACKDROP is a dismissal. `closedby`
 * says it declaratively — and Safari has no `closedby` at all, which is half
 * of this app's support floor (`@olai/appearance`'s `chrome.css` states it,
 * and lists this fallback among the things waiting on the next bump) — so the
 * attribute is set for the browsers that have it
 * and this carries the rest.
 *
 * Two details, both of them bugs the obvious version has:
 *
 *   - the POINTER'S POSITION decides, never `event.target`. A press on the
 *     dialog's own padding, or on the gap between two of its children, also
 *     targets the dialog — a target check would put the panel away under the
 *     reader's finger.
 *   - the press AND the release must both be outside, so a text selection
 *     dragged out of the panel and released on the backdrop is not a
 *     dismissal.
 *   - a light dismiss is a CLOSE REQUEST, not a close. `closedby="any"` fires
 *     `cancel` first on the engines that have it, which is how a question
 *     standing inside the palette gets to answer a press on the backdrop by
 *     backing itself out and leaving the panel up ({@link claimCloseRequest}
 *     is the same rule for the key). A fallback that called `close()` would
 *     take the whole panel away with the question still in it — the same
 *     gesture, two different answers, depending on the engine.
 *
 * A REF DIRECTIVE IN TWO PHASES, which is what a ref may carry: the call makes
 * the listeners and registers their disposal in the owner that is calling —
 * `ref={lightDismiss()}` — and the function it hands back is given the element
 * and does nothing but bind. A ref callback runs with no owner, so the
 * disposal cannot be registered inside it.
 */
export const lightDismiss = (): ((dialog: HTMLDialogElement) => void) => {
  // The declarative half, for the browsers that have it. Written as an
  // attribute rather than the `closedBy` property on purpose: a property on an
  // engine that does not implement it is a value nothing reads. Where the
  // engine has it there is nothing else to bind and nothing to dispose.
  if ("closedBy" in HTMLDialogElement.prototype) {
    return (element) => element.setAttribute("closedby", "any")
  }

  let dialog: HTMLDialogElement | undefined
  const outside = (event: PointerEvent): boolean => {
    if (dialog === undefined) return false
    const box = dialog.getBoundingClientRect()
    return event.clientX < box.left || event.clientX > box.right
      || event.clientY < box.top || event.clientY > box.bottom
  }
  let pressedOutside = false
  const down = (event: PointerEvent) => { pressedOutside = outside(event) }
  const up = (event: PointerEvent) => {
    if (dialog === undefined || !pressedOutside || !outside(event)) return
    pressedOutside = false
    const request = new Event("cancel", { cancelable: true })
    if (dialog.dispatchEvent(request)) dialog.close()
  }
  onCleanup(() => {
    dialog?.removeEventListener("pointerdown", down)
    dialog?.removeEventListener("pointerup", up)
  })

  return (element) => {
    dialog = element
    element.setAttribute("closedby", "any")
    element.addEventListener("pointerdown", down)
    element.addEventListener("pointerup", up)
  }
}

/**
 * THE CLOSE REQUEST IS THE TOPMOST MODAL'S, and nothing under it may spend it.
 *
 * A modal `<dialog>` makes the rest of the document inert, which stops presses
 * and the caret but NOT listeners: a panel underneath with a `keydown` handler
 * on the document still hears every key, because the event targets the control
 * inside the dialog and bubbles the whole way up. The `•••` menu is exactly
 * that panel — Kobalte's `DismissableLayer`, with a stack of its own that this
 * app's cannot get onto (`./topmost.ts`) — and the key it answers is Escape.
 *
 * Escape on a modal is not an ordinary key: closing is the DEFAULT ACTION of
 * the keydown, so a listener anywhere that calls `preventDefault()` on it
 * leaves the dialog standing. A menu left open under the palette did that, and
 * the palette stopped answering the one key it has always answered
 * (`dismiss_stack.feature`'s "…and to the palette over it").
 *
 * So the dialog claims the key where it is unambiguously its own: a BUBBLE
 * listener on the dialog itself. Everything INSIDE has already had the event
 * — a completion list over the panel's box takes Escape at the target, as it
 * always did, and if it answers by preventing the default the dialog
 * correctly stays — and nothing outside hears it at all, which is the whole
 * claim. The default action is never touched here: the browser still routes
 * the close request to the topmost modal, which is the rule this is
 * protecting rather than replacing.
 *
 * Two phases like `lightDismiss` above, and for the same reason: the listener
 * is made and its disposal registered where the call is, and the ref is handed
 * only the element — `ref={claimCloseRequest()}`.
 */
export const claimCloseRequest = (): ((dialog: HTMLDialogElement) => void) => {
  let dialog: HTMLDialogElement | undefined
  const claim = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return
    // Stop it here so no panel UNDER the modal spends it, and leave the
    // default alone so the browser closes the topmost dialog.
    event.stopPropagation()
  }
  onCleanup(() => dialog?.removeEventListener("keydown", claim))

  return (element) => {
    dialog = element
    element.addEventListener("keydown", claim)
  }
}
