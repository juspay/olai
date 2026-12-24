import { onSettled } from "solid-js"

/** HOW A PRESS ENDS WITHOUT ITS BUTTON COMING UP — on the document, and on the
 *  window — so every part that waits for a press to be over hears the same
 *  list: a pointer the browser took back for a scroll, a native drag ending,
 *  a context menu that takes the release, and the window losing the focus.
 *  {@link createAfterGesture} ends a gesture at these and `pointerup`; the
 *  layout's typing reading ends a press at these and `mouseup`. */
export const PRESS_ENDS_ON_DOCUMENT = ["pointercancel", "dragend", "contextmenu"] as const
export const PRESS_ENDS_ON_WINDOW = ["blur"] as const

/** Decide after the current gesture has delivered its click. A pointer may
 * move focus before that click changes the owning view's visibility.
 *
 * THE LISTENERS ARE THE SETTLED STEP'S, and so is the last drain. The queued
 * tasks write (a blur commits an edit, a menu closes): the undo `onSettled`
 * returns takes the listeners down and runs what is still queued, which is
 * what commits a blur whose click took the editor down. After that undo no
 * listener can raise `pointer`, so a task handed over later takes the
 * ordinary path below and runs on the flush queued for it. A part that never
 * settled added no listener and holds no gesture; a task handed to it still
 * runs on that same flush. */
export function createAfterGesture() {
  let pointer = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const pending = new Set<() => void>()
  const drain = () => {
    const tasks = [...pending]
    pending.clear()
    for (const task of tasks) task()
  }
  const start = () => { pointer = true }
  const finish = () => {
    pointer = false
    clearTimeout(timer)
    timer = setTimeout(drain, 0)
  }
  onSettled(() => {
    document.addEventListener("pointerdown", start, true)
    document.addEventListener("pointerup", finish, true)
    for (const ending of PRESS_ENDS_ON_DOCUMENT) document.addEventListener(ending, finish, true)
    for (const ending of PRESS_ENDS_ON_WINDOW) window.addEventListener(ending, finish)
    return () => {
      clearTimeout(timer)
      document.removeEventListener("pointerdown", start, true)
      document.removeEventListener("pointerup", finish, true)
      for (const ending of PRESS_ENDS_ON_DOCUMENT) document.removeEventListener(ending, finish, true)
      for (const ending of PRESS_ENDS_ON_WINDOW) window.removeEventListener(ending, finish)
      pointer = false
      // A click may dispose the editor before the deferred blur commits it.
      drain()
    }
  })
  return (task: () => void) => {
    pending.add(task)
    if (!pointer) queueMicrotask(drain)
  }
}
