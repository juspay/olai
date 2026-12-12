/**
 * THE FILES HEADING'S `+`, open: one item per kind of file a reader can
 * start here (`New outline`, `New document`), each contributed by that kind's
 * own row on `files.types` (`./contract.ts`).
 *
 * Loaded on the first press, the way chat's engine menu is: Kobalte's dropdown
 * with the shared menu paint (`@olai/ui-primitives/menu.ts`), anchored at the
 * button, portalled at the overlay layer so the sidebar's chrome cannot clip
 * it, and on the dismissal stack so Escape shuts this menu and nothing under
 * it. Escape or a click away puts focus back on the `+`; picking an item
 * hands it to the path box that item opened instead.
 */
import { DropdownMenu } from "@kobalte/core/dropdown-menu"
import { For, onCleanup } from "solid-js"
import { MENU_ITEM, MENU_PANEL, menuEntry } from "@olai/ui-primitives/menu.ts"
import { LAYER } from "@olai/web/client/layer.ts"
import { topmostWhileOpen } from "@olai/web/client/topmost.ts"
import { TESTID } from "olai-plugin-files/testids"
import type { Making } from "olai-plugin-files/making"

export default function NewMenu(props: {
  readonly anchor: HTMLElement
  readonly keyboard: boolean
  readonly items: ReadonlyArray<Making>
  readonly pick: (making: Making) => void
  readonly close: () => void
}) {
  // The anchor is read where it is used, not once at the top: a component body
  // is not a tracking scope, and the `+` this menu hangs under is a prop like
  // any other.
  const anchor = () => props.anchor
  const portal = document.createElement("div")
  portal.className = `fixed left-0 top-0 ${LAYER.over}`
  document.body.append(portal)
  onCleanup(() => portal.remove())
  const topmost = topmostWhileOpen(() => true)
  let picked = false
  let openFocus: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => clearTimeout(openFocus))

  function focusNewMenu(element: HTMLElement): void {
    queueMicrotask(() => {
      if (element.isConnected) element.focus({ preventScroll: true })
    })
    if (!props.keyboard) return
    // Kobalte defers its own list autofocus, which initially focuses the
    // panel. Move to an item after that, unless focus has already moved.
    openFocus = setTimeout(() => {
      openFocus = setTimeout(() => {
        if (element.isConnected && document.activeElement === element) {
          menuEntry(element, "first")?.focus({ preventScroll: true })
        }
      }, 0)
    }, 0)
  }
  /** WHERE THE CARET GOES WHEN THIS SHUTS: back on the `+`, unless a pick has
   *  already put it in the path box that pick opened. Said HERE, where the
   *  dismissal is answered, as well as in `onCloseAutoFocus` below — this menu
   *  is drawn by a `<Show>` over the anchor, so shutting it is a write, and a
   *  write lands a microtask later: the content is taken out from under the
   *  caret, and the close-focus the library would have run has nothing left to
   *  run on. The two spellings cannot disagree — both name the `+`. */
  const handBack = (): void => {
    if (!picked && anchor().isConnected) anchor().focus({ preventScroll: true })
  }
  return <DropdownMenu open modal={false} placement="bottom-end" gutter={2}
    getAnchorRect={() => anchor().getBoundingClientRect()}
    onOpenChange={open => { if (!open && topmost()) { handBack(); props.close() } }}>
    <DropdownMenu.Portal mount={portal}>
      <DropdownMenu.Content class={`${MENU_PANEL} ${LAYER.over}`} aria-label="New file"
        data-testid={TESTID.newFileMenu}
        ref={focusNewMenu}
        onCloseAutoFocus={event => {
          event.preventDefault()
          handBack()
        }}>
        <For each={props.items} keyed={(making) => making.of}>{making =>
          <DropdownMenu.Item class={`block ${MENU_ITEM}`} data-testid={making().testids.open}
            onSelect={() => { picked = true; props.pick(making()) }}>{making().label}</DropdownMenu.Item>
        }</For>
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu>
}
