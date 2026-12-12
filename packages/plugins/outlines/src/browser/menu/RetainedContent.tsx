import { type Accessor, children, createEffect, Show } from "solid-js"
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
