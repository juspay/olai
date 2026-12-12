import { useShown } from "olai-plugin-navigation/routing"
/** Loaded on the first engine-choice press, with a portal owned by that menu.
 *
 * ONLY WHAT WORKS: an engine this machine cannot start is not a row here. Its
 * sentence (what to install, where) lives on the plugins panel under **Needs
 * you**, which is where a person goes to fix it. With nothing to start, the
 * menu is one quiet line and — while the inspector is up — its door.
 *
 * AN ENGINE THIS MACHINE CAN DOWNLOAD IS A ROW, because picking it works: the
 * first conversation with it waits while the agent downloads plugin fetches a
 * copy. It says so beside its name ({@link ../agents/choices.ts}'s
 * `FETCH_NOTE`) rather than being drawn as an absence. */
import { DropdownMenu, type DropdownMenuContentProps } from "@kobalte/core/dropdown-menu"
import { usePopperContext } from "@kobalte/core/popper"
import type { PolymorphicProps } from "@kobalte/core/polymorphic"
import { createEffect, createMemo, For, onCleanup, Show } from "solid-js"
import { MENU_ITEM, MENU_PANEL, menuMaxHeight } from "@olai/ui-primitives/menu.ts"
import { LAYER } from "@olai/web/client/layer.ts"
import { focusMenuAfterMount, type MenuOpening } from "@olai/web/client/menu-focus.ts"
import { topmostWhileOpen } from "@olai/web/client/topmost.ts"
import type { AgentChoice } from "../../wire.ts"
import { TESTID } from "../../testids.ts"
import { pluginsDoor } from "../plugins-door.ts"
import { noteOf, pickable } from "./choices.ts"

export default function EngineMenu(props: {
  /** A sidebar menu must clear its chrome; row menus keep their row layer. */
  readonly layer?: typeof LAYER.row | typeof LAYER.over
  readonly anchor: HTMLElement
  /** The press that opened it: the button with a mouse, or with a key, which
   *  wants the caret on the first entry (`@olai/web/client/menu-focus.ts`). */
  readonly opening: MenuOpening
  /** The standing table, in the caller's order. `here` and `to-fetch` rows
   *  are drawn; the first `not-here` one is the row the plugins door opens
   *  on. Fresh start puts the node's current engine first; other callers keep
   *  bundle order. */
  readonly engines: ReadonlyArray<AgentChoice>
  readonly pick: (engine: string) => void
  readonly close: () => void
}) {
  const shown = useShown()
  // Kobalte restores focus after the enclosing Show has withdrawn the menu.
  const layer = createMemo(() => props.layer ?? LAYER.row)
  const anchor = createMemo(() => props.anchor)
  const portal = document.createElement("div")
  createEffect(() => layer(), value => { portal.className = `fixed left-0 top-0 ${value}` })
  document.body.append(portal)
  onCleanup(() => portal.remove())
  const topmost = topmostWhileOpen(shown)
  const focusAfterMount = focusMenuAfterMount(shown)
  /** What can be picked: here now, or downloaded on first use. */
  const choices = () => props.engines.filter(pickable)
  /** Which row of the plugins panel explains the absence: the first engine
   *  this serve mounted and cannot start, or chat's own row when none is. */
  const explains = () => props.engines.find(engine => engine.standing === "not-here")?.id ?? "chat"
  return <DropdownMenu open={shown()} modal={false} placement="bottom-start" gutter={2}
    getAnchorRect={() => anchor().getBoundingClientRect()}
    onOpenChange={open => { if (!open && topmost()) props.close() }}>
    <DropdownMenu.Portal mount={portal}>
      <MenuContent class={`${MENU_PANEL} ${layer()}`} aria-label="Choose an agent"
        data-testid={TESTID.agentEngineMenu}
        ref={element => focusAfterMount(element, props.opening)}
        onCloseAutoFocus={event => { event.preventDefault(); shown() && anchor().isConnected && anchor().focus({ preventScroll: true }) }}>
        <Show when={choices().length > 0} fallback={<>
          <p class="m-0 px-3 py-1.5 text-muted" data-testid={TESTID.agentEngineNone}>No agent is set up</p>
          <Show when={pluginsDoor()}>{door =>
            <DropdownMenu.Item class={MENU_ITEM} data-action="open-plugins"
              onSelect={() => { const open = door().open; const id = explains(); props.close(); open(id) }}>Open plugins</DropdownMenu.Item>
          }</Show>
        </>}>
          <For each={choices()}>{engine =>
            <DropdownMenu.Item class={MENU_ITEM} data-engine={engine.id} data-standing={engine.standing}
              onSelect={() => props.pick(engine.id)}>{engine.name}
              <Show when={noteOf(engine)}>{note =>
                <span class="ml-2 text-label text-muted">{note()}</span>
              }</Show>
            </DropdownMenu.Item>
          }</For>
        </Show>
      </MenuContent>
    </DropdownMenu.Portal>
  </DropdownMenu>
}

/** THE LIST, CAPPED TO THE ROOM THE PRIMITIVE MEASURED. A menu that flips above
 *  its pill is placed from the window's top edge, and this app's header stands
 *  over that edge; without the cap its first row is painted behind the header
 *  and can be pressed by nothing (`@olai/ui-primitives/menu.ts`'s
 *  `menuMaxHeight` says why the reserve is the header's height). */
function MenuContent(props: PolymorphicProps<"div", DropdownMenuContentProps<"div">>) {
  const popper = usePopperContext()
  return <DropdownMenu.Content {...props} style={{ "max-height": menuMaxHeight(popper.currentPlacement()) }} />
}
