/** Link menus read the same anchor href as navigation and hover preview.
 * The overlay owns this document listener. Row menus yield only their links;
 * Shift-right-click and the tab strip retain their own handling. */
import { createSignal, Loading, onCleanup, Show } from "solid-js"

import type { Navigation } from "olai-plugin-navigation/contract"
import type { MenuOpening } from "@olai/web/client/menu-focus.ts"
import { targetOf } from "olai-plugin-navigation/routing"
import { workspaceFor, type Workspace } from "olai-plugin-navigation/workspace"

import type { TabsState } from "./contract.ts"
import { PointMenu } from "./chunk.ts"
import { TESTID } from "./testids.ts"

export function LinkMenu(props: { readonly tabs: TabsState; readonly router: Navigation }) {
  const [open, setOpen] = createSignal<{
    readonly x: number
    readonly y: number
    readonly anchor: HTMLAnchorElement
    readonly workspace: Workspace
    readonly opening: MenuOpening
  } | null>(null)

  const onContextMenu = (event: MouseEvent) => {
    if (event.defaultPrevented || event.shiftKey) return
    const element = event.target
    if (!(element instanceof Element)) return
    const anchor = element.closest("a[href]")
    if (!(anchor instanceof HTMLAnchorElement)) return
    if (anchor.closest(`[data-testid="${TESTID.tabsStrip}"]`) !== null) return
    const target = targetOf(props.router, anchor, props.router)
    if (!target) return
    event.preventDefault()
    // THE CHUNK FIRST, THEN THE MENU (`./chunk.ts`). Put up before its module
    // was in hand, this panel's boundary drew its fallback for the length of
    // one fetch and took it away again — a flicker, which Solid counts
    // (FALLBACK_FLASH). The press asks for the chunk; the panel goes up when
    // there is something to draw in it.
    const at = {
      x: event.clientX, y: event.clientY, anchor, workspace: workspaceFor(target.destination),
      // A right button is the mouse's; the context-menu key sends `button` 0
      // and wants the caret on the first entry (`menu-focus.ts`).
      opening: event.button === 2 ? "pointer" as const : "first" as const,
    }
    void PointMenu.preload().then(() => setOpen(at))
  }
  document.addEventListener("contextmenu", onContextMenu)
  onCleanup(() => document.removeEventListener("contextmenu", onContextMenu))

  return (
    <Show when={open()} keyed>{(at) =>
      <Loading><PointMenu x={at.x} y={at.y} label="Link menu" opening={at.opening} close={() => setOpen(null)} entries={[
        { label: "Open", run: () => at.anchor.isConnected ? at.anchor.click() : props.router.open(at.workspace) },
        { label: "Open in new tab", run: () => props.tabs.open(at.workspace, { behind: true }) },
      ]} /></Loading>
    }</Show>
  )
}
