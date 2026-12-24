/**
 * THE THUMB, AND WHETHER IT IS TYPING — two readings the layout activation
 * owns, beside the breakpoint (`./media-owner.ts`) and the visible viewport
 * (`../viewport.ts`), started by the same activation and withdrawn with it.
 *
 * A THUMB DEVICE is one whose primary pointer is coarse AND cannot hover: a
 * phone, a tablet. Both halves, because each alone admits a device this is
 * not about — a touchscreen laptop's primary pointer is fine, and a stylus is
 * a fine pointer with no hover — and what follows from the answer (an
 * on-screen keyboard over the page, a Return key with no Shift beside it) is
 * true of neither.
 *
 * TYPING is a text field holding the focus: a textarea, an input that takes
 * text, or an editable region. On a thumb device that is the keyboard being
 * up, which is when the bar of buttons stands aside (`./live.ts`'s
 * `thumbBar`). Heard on the document's `focusin` and `focusout`, which bubble
 * from every field however it is drawn, and read off `activeElement` after
 * each, so a focus moving from one field to the next is never a gap.
 *
 * A PRESS THAT TAKES THE CARET AWAY is answered once the press is over. The
 * focus leaves the field on the button's way DOWN, and the browser asks what
 * is under the pointer again on its way UP, sending the click to whatever the
 * two have in common: a bar that came back between the two had a tap just
 * above the foot of the screen (a thumb's resting place, and where a chat's
 * newest line is drawn) land on the bar and click nothing. So from a
 * `mousedown` until the task after its `mouseup`, the reading only ever says
 * typing; the move away from a field is published once the press, and the
 * click it makes, have run. A press INTO a field is published at once, as
 * ever. The listeners and the pending task are the activation's, withdrawn
 * with it.
 *
 * THE MOUSE PAIR IS THE BRACKET, not the pointer pair `createAfterGesture`
 * (`@olai/web/client/after-gesture.ts`) uses: on a phone the focus moves at
 * the tap's `mousedown`, which the browser sends after `pointerup`, so by
 * then the pointer pair has closed. A press that never gets its `mouseup` —
 * a native drag, a context menu (a held finger raises one), a pointer the
 * browser took back, the window losing the focus — ends at the same list that
 * helper ends a gesture at, {@link PRESS_ENDS_ON_DOCUMENT} and
 * {@link PRESS_ENDS_ON_WINDOW}, so no press is left holding the reading.
 */
import { PRESS_ENDS_ON_DOCUMENT, PRESS_ENDS_ON_WINDOW } from "@olai/web/client/after-gesture.ts"

import { publishThumb, publishTyping } from "./live.ts"

/** The platform's own answer to "is the primary pointer a finger". */
const THUMB_MQ = "(pointer: coarse) and (hover: none)"

export const trackThumb = (): (() => void) => {
  if (typeof window === "undefined") return () => {}
  const mq = window.matchMedia(THUMB_MQ)
  const apply = () => publishThumb(mq.matches)
  apply()
  mq.addEventListener("change", apply)
  return () => {
    mq.removeEventListener("change", apply)
    publishThumb(false)
  }
}

/** `<input>` types a caret is put in. Every other type is a box, a switch, a
 *  picker or a button, and brings up no keyboard of letters. */
const TEXT_INPUTS = new Set(["text", "search", "email", "url", "tel", "password", "number"])

const takesText = (element: Element | null): boolean => {
  if (element instanceof HTMLTextAreaElement) return !element.readOnly && !element.disabled
  if (element instanceof HTMLInputElement) return TEXT_INPUTS.has(element.type) && !element.readOnly && !element.disabled
  return element instanceof HTMLElement && element.isContentEditable
}

export const trackTyping = (publish: (typing: boolean) => void = publishTyping): (() => void) => {
  if (typeof document === "undefined") return () => {}
  // `focusout` fires while the focus is still leaving, so the answer is read
  // a microtask later, once `activeElement` says where it went.
  let alive = true
  /** A press is down, or has ended with what it makes still to run. */
  let pressing = false
  let over: ReturnType<typeof setTimeout> | undefined
  const read = () => {
    if (!alive) return
    const typing = takesText(document.activeElement)
    if (pressing && !typing) return
    publish(typing)
  }
  const later = () => queueMicrotask(read)
  const down = () => {
    clearTimeout(over)
    pressing = true
  }
  // THE TASK AFTER THE PRESS ENDS: the click a press makes is dispatched in
  // the same task as its `mouseup`, so by the next task it has run, or never
  // will; a press that ended any other way makes no click.
  const up = () => {
    clearTimeout(over)
    over = setTimeout(() => {
      pressing = false
      read()
    })
  }
  read()
  document.addEventListener("focusin", read)
  document.addEventListener("focusout", later)
  document.addEventListener("mousedown", down, true)
  document.addEventListener("mouseup", up, true)
  for (const ending of PRESS_ENDS_ON_DOCUMENT) document.addEventListener(ending, up, true)
  for (const ending of PRESS_ENDS_ON_WINDOW) window.addEventListener(ending, up)
  return () => {
    alive = false
    clearTimeout(over)
    document.removeEventListener("focusin", read)
    document.removeEventListener("focusout", later)
    document.removeEventListener("mousedown", down, true)
    document.removeEventListener("mouseup", up, true)
    for (const ending of PRESS_ENDS_ON_DOCUMENT) document.removeEventListener(ending, up, true)
    for (const ending of PRESS_ENDS_ON_WINDOW) window.removeEventListener(ending, up)
    publish(false)
  }
}
