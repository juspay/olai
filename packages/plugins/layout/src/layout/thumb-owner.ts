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
 */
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

export const trackTyping = (): (() => void) => {
  if (typeof document === "undefined") return () => {}
  // `focusout` fires while the focus is still leaving, so the answer is read
  // a microtask later, once `activeElement` says where it went.
  let alive = true
  // A press on a button while a field is focused moves the focus on mousedown.
  // The thumb bar stands aside while a field is focused and comes back on
  // that move; if it came back before the press ended it would cover the
  // control the press began on and take the release, losing the click. So the
  // end of typing waits for the press to finish — its click, or a release with
  // none — before the bar may return.
  let pressing = false
  let waits: number | undefined
  const clearWait = () => {
    if (waits !== undefined) {
      window.clearTimeout(waits)
      waits = undefined
    }
  }
  const read = () => {
    if (!alive) return
    const typing = takesText(document.activeElement)
    if (!typing && pressing) return
    publishTyping(typing)
  }
  const later = () => queueMicrotask(read)
  const down = () => {
    pressing = true
    clearWait()
  }
  const up = () => {
    if (!pressing) return
    clearWait()
    waits = window.setTimeout(() => {
      waits = undefined
      pressing = false
      read()
    }, 0)
  }
  const done = () => {
    if (!pressing) return
    clearWait()
    pressing = false
    read()
  }
  read()
  document.addEventListener("focusin", read)
  document.addEventListener("focusout", later)
  document.addEventListener("mousedown", down, true)
  document.addEventListener("mouseup", up, true)
  document.addEventListener("click", done)
  return () => {
    alive = false
    clearWait()
    document.removeEventListener("focusin", read)
    document.removeEventListener("focusout", later)
    document.removeEventListener("mousedown", down, true)
    document.removeEventListener("mouseup", up, true)
    document.removeEventListener("click", done)
    publishTyping(false)
  }
}
