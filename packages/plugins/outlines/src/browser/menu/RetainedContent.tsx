import { type Accessor, children, createEffect, onCleanup, Show } from "solid-js"
import type { JSX } from "@solidjs/web"
import { PAGE_SUBJECT } from "olai-plugin-navigation/contract"
import { useHere, useShown } from "olai-plugin-navigation/routing"

/** State and menu items belong to this owner. Only the visible content shell
 * claims Kobalte's dismissal layer; suspension moves the same items into a
 * hidden host without disposing their confirmation or submenu owners.
 * Pass an accessor into the shell: resolving children while constructing it
 * would rebuild the layer whenever a submenu changes the child list. */
export function RetainedContent(props: {
  readonly children: JSX.Element
  readonly draw: (content: () => JSX.Element) => JSX.Element
}) {
  const shown = useShown()
  const content = children(() => props.children)
  return <Show when={shown()} fallback={<div style={{ display: "none" }}>{content()}</div>}>
    {props.draw(content)}
  </Show>
}

/**
 * Kobalte defers list autofocus. Restore afterwards, while each menu decides
 * which of its own entries should receive focus. Made in the menu's body, so a
 * pending focus is cancelled when the menu goes; handed each mounted panel from
 * its ref. A panel that has left the document by the next tick, or a pane that
 * has stopped being the shown one, is not focused.
 *
 * TWO TICKS, and that is the whole of the ordering. Kobalte's list focuses
 * ITSELF — the panel, not an entry — from a `setTimeout(…, 0)` taken when the
 * content shell mounts, whenever its own selection manager has no focused key;
 * a shell rebuilt around RETAINED items has exactly that, because the items
 * kept their first manager and the new shell's is empty. The ref below runs
 * before that timer is even taken, so one tick put the caret on the entry and
 * the list took it straight back onto the panel — which is what a retained
 * lane coming back to the front did (`retained.feature:215`). A timer taken
 * from inside the first tick is taken after Kobalte's, so it runs after it,
 * and the caret this menu decided on is the one that stays.
 */
export function focusMenuAfterMount(shown: () => boolean) {
  let timer: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => clearTimeout(timer))
  return (element: HTMLElement, target: () => HTMLElement | undefined): void => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      timer = setTimeout(() => {
        if (shown() && element.isConnected) target()?.focus({ preventScroll: true })
      }, 0)
    }, 0)
  }
}

/**
 * WHICH PAGE a menu panel belongs to, written ONTO its element rather than
 * handed to Kobalte as a prop. It was a spread of the computed key
 * (`PAGE_SUBJECT`), and a spread into a COMPONENT is a source the props merge
 * calls on every key it is asked for — so Kobalte reading a prop of its own in
 * its body read this pane's index with nothing tracking it, once per lookup.
 * The attribute is this app's to write, and the element is the panel's own
 * (`./Dropdown.tsx` for the list, `./Panel.tsx` for a submenu).
 */
export function markPageSubject(panel: Accessor<HTMLElement | undefined>): void {
  const here = useHere()
  createEffect(
    () => {
      const el = panel()
      return el === undefined ? undefined : { el, subject: String(here()) }
    },
    (at) => {
      if (at === undefined) return
      at.el.setAttribute(PAGE_SUBJECT, at.subject)
    },
  )
}
