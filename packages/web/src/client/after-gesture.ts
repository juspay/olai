import { onSettled } from "solid-js"

/** Decide after the current gesture has delivered its click. A pointer may
 * move focus before that click changes the owning view's visibility.
 *
 * THE LISTENERS ARE THE SETTLED STEP'S, and so is the last drain. The queued
 * tasks write (a blur commits an edit, a menu closes), and an `onCleanup`
 * never writes (kolu#2489): the undo `onSettled` returns takes the listeners
 * down and runs what is still queued, which is what commits a blur whose
 * click took the editor down. After that undo no listener can raise `pointer`,
 * so a task handed over later takes the ordinary path below and runs on the
 * flush queued for it. A part that never settled added no listener and holds
 * no gesture; a task handed to it still runs on that same flush. */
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
    document.addEventListener("pointercancel", finish, true)
    document.addEventListener("dragend", finish, true)
    document.addEventListener("contextmenu", finish, true)
    window.addEventListener("blur", finish)
    return () => {
      clearTimeout(timer)
      document.removeEventListener("pointerdown", start, true)
      document.removeEventListener("pointerup", finish, true)
      document.removeEventListener("pointercancel", finish, true)
      document.removeEventListener("dragend", finish, true)
      document.removeEventListener("contextmenu", finish, true)
      window.removeEventListener("blur", finish)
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
